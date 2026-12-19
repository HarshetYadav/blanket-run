"""
Unit tests for the smart matching engine.
Tests eligibility, scoring, urgency prioritization, and partial fulfillment.
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'src'))

import pytest
from services.matching_service import compute_match_score, haversine_km, rank_matches


# ─── Sample fixtures ──────────────────────────────────────────────────────────

def make_donation(**kwargs) -> dict:
    base = {
        "donationId": "don-test-001",
        "organizationId": "org-dc-001",
        "category": "Blankets",
        "availableQuantity": 100,
        "city": "Warangal",
        "status": "ACTIVE",
    }
    base.update(kwargs)
    return base


def make_request(**kwargs) -> dict:
    base = {
        "requestId": "req-test-001",
        "shelterId": "org-sh-001",
        "category": "Blankets",
        "requestedQuantity": 50,
        "allocatedQuantity": 0,
        "urgency": "High",
        "city": "Warangal",
        "status": "OPEN",
    }
    base.update(kwargs)
    return base


# ─── Eligibility tests ────────────────────────────────────────────────────────

class TestEligibility:
    def test_matching_category_required(self):
        donation = make_donation(category="Blankets")
        request = make_request(category="Jackets")
        result = compute_match_score(donation, request)
        assert result is None, "Category mismatch should return None"

    def test_donation_must_be_active(self):
        donation = make_donation(status="DEPLETED")
        request = make_request()
        result = compute_match_score(donation, request)
        assert result is None

    def test_request_must_be_open_or_partial(self):
        donation = make_donation()
        for bad_status in ("FULFILLED", "CANCELLED"):
            request = make_request(status=bad_status)
            result = compute_match_score(donation, request)
            assert result is None, f"Status {bad_status} should not be eligible"

    def test_zero_available_quantity_not_eligible(self):
        donation = make_donation(availableQuantity=0)
        request = make_request()
        result = compute_match_score(donation, request)
        assert result is None

    def test_fully_allocated_request_not_eligible(self):
        donation = make_donation()
        request = make_request(requestedQuantity=50, allocatedQuantity=50)
        result = compute_match_score(donation, request)
        assert result is None

    def test_partial_request_is_eligible(self):
        donation = make_donation()
        request = make_request(requestedQuantity=100, allocatedQuantity=50, status="PARTIAL")
        result = compute_match_score(donation, request)
        assert result is not None


# ─── Scoring tests ────────────────────────────────────────────────────────────

class TestScoring:
    def test_critical_scores_higher_than_low(self):
        donation = make_donation()
        critical_req = make_request(urgency="Critical")
        low_req = make_request(requestId="req-002", urgency="Low")

        critical_match = compute_match_score(donation, critical_req)
        low_match = compute_match_score(donation, low_req)

        assert critical_match["score"] > low_match["score"]

    def test_same_city_scores_higher_than_different_city(self):
        donation_local = make_donation(city="Warangal")
        donation_remote = make_donation(donationId="don-002", city="Mumbai")
        request = make_request(city="Warangal")

        local_match = compute_match_score(donation_local, request)
        remote_match = compute_match_score(donation_remote, request)

        assert local_match["score"] > remote_match["score"]

    def test_full_coverage_scores_higher_than_partial(self):
        donation_full = make_donation(availableQuantity=100)
        donation_half = make_donation(donationId="don-002", availableQuantity=25)
        request = make_request(requestedQuantity=50)

        full_match = compute_match_score(donation_full, request)
        half_match = compute_match_score(donation_half, request)

        assert full_match["score"] > half_match["score"]

    def test_score_has_all_reason_factors(self):
        donation = make_donation()
        request = make_request()
        result = compute_match_score(donation, request)

        factors = {r["factor"] for r in result["reasons"]}
        assert "Urgency" in factors
        assert "Category" in factors
        assert "Location" in factors
        assert "Quantity" in factors

    def test_score_is_deterministic(self):
        donation = make_donation()
        request = make_request()
        score1 = compute_match_score(donation, request)["score"]
        score2 = compute_match_score(donation, request)["score"]
        assert score1 == score2

    def test_suggested_quantity_does_not_exceed_available(self):
        donation = make_donation(availableQuantity=30)
        request = make_request(requestedQuantity=100)
        result = compute_match_score(donation, request)
        assert result["suggestedQuantity"] <= 30

    def test_suggested_quantity_does_not_exceed_remaining(self):
        donation = make_donation(availableQuantity=200)
        request = make_request(requestedQuantity=50, allocatedQuantity=0)
        result = compute_match_score(donation, request)
        assert result["suggestedQuantity"] <= 50


# ─── Urgency prioritization ───────────────────────────────────────────────────

class TestUrgencyPrioritization:
    def test_rank_puts_critical_first(self):
        donation = make_donation()
        matches = []
        for urgency in ["Low", "Medium", "Critical", "High"]:
            req = make_request(requestId=f"req-{urgency}", urgency=urgency)
            m = compute_match_score(donation, req)
            m["requestUrgency"] = urgency
            matches.append(m)

        ranked = rank_matches(matches)
        assert ranked[0]["requestUrgency"] == "Critical"

    def test_rank_puts_low_last(self):
        donation = make_donation()
        matches = []
        for urgency in ["Low", "Medium", "Critical", "High"]:
            req = make_request(requestId=f"req-{urgency}", urgency=urgency)
            m = compute_match_score(donation, req)
            m["requestUrgency"] = urgency
            matches.append(m)

        ranked = rank_matches(matches)
        assert ranked[-1]["requestUrgency"] == "Low"


# ─── Haversine distance ───────────────────────────────────────────────────────

class TestHaversine:
    def test_same_point_is_zero(self):
        km = haversine_km(17.978, 79.594, 17.978, 79.594)
        assert km < 0.01

    def test_warangal_to_hyderabad_approx_145km(self):
        km = haversine_km(17.978, 79.594, 17.413, 78.407)
        assert 130 < km < 160, f"Expected ~145 km, got {km:.1f}"

    def test_distance_is_symmetric(self):
        km1 = haversine_km(17.978, 79.594, 18.001, 79.564)
        km2 = haversine_km(18.001, 79.564, 17.978, 79.594)
        assert abs(km1 - km2) < 0.001
