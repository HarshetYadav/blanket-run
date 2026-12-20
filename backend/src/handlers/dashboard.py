"""Lambda handler for /api/v1/dashboard, /api/v1/impact, /api/v1/activity"""
from collections import defaultdict

import boto3
from boto3.dynamodb.conditions import Attr

from ..common import responses
from ..common.auth import get_caller
from ..common.config import config
from ..common.exceptions import ForbiddenError
from ..common.logging import log_event, set_correlation_id


def _resource():
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs)


def handler(event: dict, context) -> dict:
    set_correlation_id(event)
    if event.get("httpMethod") == "OPTIONS":
        return responses.options_response()

    try:
        caller = get_caller(event)
        path = event.get("path", "")

        if path.endswith("/dashboard"):
            return get_dashboard(caller)
        if path.endswith("/impact"):
            return get_impact(caller)
        if path.endswith("/activity"):
            qs = event.get("queryStringParameters") or {}
            return get_activity(caller, int(qs.get("limit", 20)))

        return responses.not_found("Route not found")

    except ForbiddenError as e:
        return responses.forbidden(str(e))
    except Exception as e:
        log_event("unhandled_error", handler="dashboard", error=type(e).__name__)
        return responses.server_error()


def get_dashboard(caller: dict) -> dict:
    db = _resource()

    donations = db.Table(config.DONATIONS_TABLE).scan(
        ProjectionExpression="availableQuantity, reservedQuantity, #s",
        ExpressionAttributeNames={"#s": "status"},
    ).get("Items", [])

    requests = db.Table(config.REQUESTS_TABLE).scan(
        ProjectionExpression="requestId, #s, urgency",
        ExpressionAttributeNames={"#s": "status"},
    ).get("Items", [])

    deliveries = db.Table(config.DELIVERIES_TABLE).scan(
        ProjectionExpression="deliveryId, #s, quantity",
        ExpressionAttributeNames={"#s": "status"},
    ).get("Items", [])

    available_inventory = sum(int(d.get("availableQuantity", 0)) for d in donations)
    open_requests = sum(1 for r in requests if r.get("status") in ("OPEN", "PARTIAL"))
    urgent_requests = sum(1 for r in requests if r.get("status") in ("OPEN", "PARTIAL") and r.get("urgency") in ("Critical", "High"))
    active_deliveries = sum(1 for d in deliveries if d.get("status") in ("ASSIGNED", "PICKED_UP", "IN_TRANSIT"))
    completed_deliveries = sum(1 for d in deliveries if d.get("status") in ("DELIVERED", "CONFIRMED"))
    total_items_delivered = sum(int(d.get("quantity", 0)) for d in deliveries if d.get("status") == "CONFIRMED")

    return responses.ok({
        "availableInventory": available_inventory,
        "openRequests": open_requests,
        "urgentRequests": urgent_requests,
        "activeDeliveries": active_deliveries,
        "completedDeliveries": completed_deliveries,
        "totalItemsDelivered": total_items_delivered,
    })


def get_impact(caller: dict) -> dict:
    db = _resource()

    deliveries = db.Table(config.DELIVERIES_TABLE).scan().get("Items", [])
    requests = db.Table(config.REQUESTS_TABLE).scan().get("Items", [])
    orgs = db.Table(config.ORGANIZATIONS_TABLE).scan().get("Items", [])
    users = db.Table(config.USERS_TABLE).scan(
        FilterExpression=Attr("role").eq("volunteer")
    ).get("Items", [])

    confirmed = [d for d in deliveries if d.get("status") == "CONFIRMED"]
    total_delivered = sum(int(d.get("quantity", 0)) for d in confirmed)
    shelters_supported = len({d.get("requestId") for d in confirmed})
    donation_centers = len([o for o in orgs if o.get("type") == "donation_center"])
    active_volunteers = len(users)
    completed_deliveries = len(confirmed)

    fulfilled = sum(1 for r in requests if r.get("status") == "FULFILLED")
    total_req = len(requests)
    fulfillment_rate = round((fulfilled / total_req * 100) if total_req else 0)

    # Items by category
    by_cat: dict = defaultdict(int)
    for d in confirmed:
        by_cat[d.get("category", "Other")] += int(d.get("quantity", 0))
    items_by_category = [{"category": k, "count": v} for k, v in sorted(by_cat.items())]

    # Requests by urgency
    by_urgency: dict = defaultdict(int)
    for r in requests:
        by_urgency[r.get("urgency", "Low")] += 1
    requests_by_urgency = [{"urgency": k, "count": v} for k, v in by_urgency.items()]

    return responses.ok({
        "totalItemsDelivered": total_delivered,
        "sheltersSupported": shelters_supported,
        "donationCenters": donation_centers,
        "activeVolunteers": active_volunteers,
        "completedDeliveries": completed_deliveries,
        "fulfillmentRate": fulfillment_rate,
        "itemsByCategory": items_by_category,
        "requestsByUrgency": requests_by_urgency,
    })


def get_activity(caller: dict, limit: int = 20) -> dict:
    db = _resource()

    items = db.Table(config.ACTIVITY_TABLE).scan(Limit=min(limit, 100)).get("Items", [])
    items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    return responses.ok({"items": items[:limit], "total": len(items)})
