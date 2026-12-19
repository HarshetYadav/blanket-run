"""Lambda handler for /api/v1/matches and /api/v1/allocations"""
import json
import uuid

import boto3
from boto3.dynamodb.conditions import Attr

from ..common import responses
from ..common.auth import get_caller, require_role
from ..common.config import config
from ..common.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationError
from ..common.logging import log_event, set_correlation_id
from ..services.matching_service import compute_match_score, rank_matches
from ..services.allocation_service import approve_allocation


def _table(name: str):
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs).Table(name)


def handler(event: dict, context) -> dict:
    set_correlation_id(event)
    if event.get("httpMethod") == "OPTIONS":
        return responses.options_response()

    try:
        caller = get_caller(event)
        method = event.get("httpMethod", "GET")
        path = event.get("path", "")

        if "/allocations" in path and method == "POST":
            body = json.loads(event.get("body") or "{}")
            return create_allocation(caller, body)

        if "/matches/preview" in path and method == "POST":
            body = json.loads(event.get("body") or "{}")
            return preview_match(caller, body)

        if method == "GET":
            return list_matches(caller)

        return responses.not_found("Route not found")

    except ForbiddenError as e:
        return responses.forbidden(str(e))
    except ValidationError as e:
        return responses.bad_request(str(e))
    except ConflictError as e:
        return responses.conflict(str(e), e.code)
    except NotFoundError as e:
        return responses.not_found(str(e))
    except Exception as e:
        log_event("unhandled_error", handler="matches", error=str(type(e).__name__))
        return responses.server_error()


def list_matches(caller: dict) -> dict:
    require_role(caller, "admin")

    # Get all active donations
    donations = _table(config.DONATIONS_TABLE).scan(
        FilterExpression=Attr("status").eq("ACTIVE") & Attr("availableQuantity").gt(0)
    ).get("Items", [])

    # Get all open/partial requests
    requests = _table(config.REQUESTS_TABLE).scan(
        FilterExpression=Attr("status").is_in(["OPEN", "PARTIAL"])
    ).get("Items", [])

    # Get organizations for location scoring
    orgs = {o["organizationId"]: o for o in _table(config.ORGANIZATIONS_TABLE).scan().get("Items", [])}

    matches = []
    for donation in donations:
        for request in requests:
            match = compute_match_score(
                donation, request,
                donation_org=orgs.get(donation.get("organizationId", "")),
                shelter_org=orgs.get(request.get("shelterId", "")),
            )
            if match:
                match["requestUrgency"] = request.get("urgency", "Low")
                matches.append(match)

    ranked = rank_matches(matches)[:20]  # Return top 20 matches
    return responses.ok({"matches": ranked, "total": len(ranked)})


def preview_match(caller: dict, body: dict) -> dict:
    require_role(caller, "admin")
    donation_id = body.get("donationId")
    request_id = body.get("requestId")
    if not donation_id or not request_id:
        raise ValidationError("donationId and requestId are required")

    donation = _table(config.DONATIONS_TABLE).get_item(Key={"donationId": donation_id}).get("Item")
    request = _table(config.REQUESTS_TABLE).get_item(Key={"requestId": request_id}).get("Item")

    if not donation:
        raise NotFoundError("Donation", donation_id)
    if not request:
        raise NotFoundError("Request", request_id)

    match = compute_match_score(donation, request)
    if not match:
        return responses.ok({"eligible": False, "reason": "Category mismatch or no available inventory"})

    return responses.ok({"eligible": True, "match": match})


def create_allocation(caller: dict, body: dict) -> dict:
    require_role(caller, "admin")

    donation_id = body.get("donationId")
    request_id = body.get("requestId")
    quantity = body.get("quantity")
    idempotency_key = body.get("idempotencyKey") or str(uuid.uuid4())

    if not all([donation_id, request_id, quantity]):
        raise ValidationError("donationId, requestId, and quantity are required")

    result = approve_allocation(
        donation_id=donation_id,
        request_id=request_id,
        quantity=int(quantity),
        actor_id=caller["userId"],
        actor_name=caller.get("name", ""),
        idempotency_key=idempotency_key,
    )

    return responses.created(result, "Allocation approved and delivery task created")
