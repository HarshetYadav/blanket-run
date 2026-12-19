"""
Smart Matching Engine — deterministic, explainable donation-to-request matching.

Scoring formula:
  score = (urgency_score × 40) + (category_score × 30) + (location_score × 20) + (quantity_score × 10)

All scores are in [0, 100].
"""
import math
from typing import List, Optional


URGENCY_SCORES = {"Critical": 1.0, "High": 0.75, "Medium": 0.5, "Low": 0.25}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in km between two points."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def location_score(
    donation_city: str,
    request_city: str,
    donation_lat: Optional[float] = None,
    donation_lon: Optional[float] = None,
    request_lat: Optional[float] = None,
    request_lon: Optional[float] = None,
) -> tuple[float, str]:
    """Return (score 0-1, reason string)."""
    if donation_city.lower() == request_city.lower():
        return 1.0, f"Same city: {donation_city}"

    if all(v is not None for v in [donation_lat, donation_lon, request_lat, request_lon]):
        km = haversine_km(donation_lat, donation_lon, request_lat, request_lon)
        if km < 10:
            return 0.9, f"Very close ({km:.0f} km apart)"
        if km < 50:
            return 0.7, f"Nearby ({km:.0f} km apart)"
        if km < 150:
            return 0.5, f"Same region ({km:.0f} km apart)"
        return 0.2, f"Different region ({km:.0f} km apart)"

    return 0.3, f"Different city ({donation_city} → {request_city})"


def quantity_score(available: int, remaining_needed: int) -> tuple[float, str]:
    """Score based on how well the donation covers the remaining need."""
    if remaining_needed <= 0:
        return 0.0, "Request is already fully allocated"
    ratio = min(available / remaining_needed, 1.0)
    if ratio >= 1.0:
        return 1.0, "Donation fully covers remaining need"
    if ratio >= 0.5:
        return 0.7, f"Donation covers {ratio * 100:.0f}% of remaining need"
    return ratio * 0.5, f"Partial coverage: {available} of {remaining_needed} needed"


def compute_match_score(
    donation: dict,
    request: dict,
    donation_org: Optional[dict] = None,
    shelter_org: Optional[dict] = None,
) -> Optional[dict]:
    """
    Compute match score and reasons for a donation-request pair.
    Returns None if the pair is not eligible.
    """
    # ── Eligibility ────────────────────────────────────────────────────────────
    if donation.get("status") != "ACTIVE":
        return None
    if request.get("status") not in ("OPEN", "PARTIAL"):
        return None
    if donation.get("category") != request.get("category"):
        return None
    if donation.get("availableQuantity", 0) <= 0:
        return None
    remaining = request.get("requestedQuantity", 0) - request.get("allocatedQuantity", 0)
    if remaining <= 0:
        return None

    # ── Scoring ────────────────────────────────────────────────────────────────
    reasons = []

    # Urgency
    urgency = request.get("urgency", "Low")
    u_score = URGENCY_SCORES.get(urgency, 0.25)
    reasons.append({"factor": "Urgency", "description": f"{urgency} priority request", "score": round(u_score * 40)})

    # Category
    reasons.append({"factor": "Category", "description": f"Exact category match: {donation['category']}", "score": 30})

    # Location
    d_lat = donation_org.get("latitude") if donation_org else None
    d_lon = donation_org.get("longitude") if donation_org else None
    r_lat = shelter_org.get("latitude") if shelter_org else None
    r_lon = shelter_org.get("longitude") if shelter_org else None
    loc_s, loc_reason = location_score(
        donation.get("city", ""), request.get("city", ""), d_lat, d_lon, r_lat, r_lon
    )
    reasons.append({"factor": "Location", "description": loc_reason, "score": round(loc_s * 20)})

    # Quantity
    q_s, q_reason = quantity_score(donation.get("availableQuantity", 0), remaining)
    reasons.append({"factor": "Quantity", "description": q_reason, "score": round(q_s * 10)})

    total_score = sum(r["score"] for r in reasons)

    suggested_qty = min(donation.get("availableQuantity", 0), remaining)

    return {
        "matchId": f"match-{donation['donationId']}-{request['requestId']}",
        "donationId": donation["donationId"],
        "requestId": request["requestId"],
        "suggestedQuantity": suggested_qty,
        "score": total_score,
        "reasons": reasons,
    }


def rank_matches(matches: List[dict]) -> List[dict]:
    """Sort matches by score descending, then by urgency."""
    urgency_order = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    return sorted(
        matches,
        key=lambda m: (-m["score"], urgency_order.get(m.get("requestUrgency", "Low"), 3)),
    )
