"""Lambda handler for /api/v1/donations"""
import json
import uuid
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Attr, Key

from ..common import responses
from ..common.auth import get_caller, require_role, require_own_org
from ..common.config import config
from ..common.exceptions import ForbiddenError, NotFoundError, ValidationError
from ..common.logging import log_event, set_correlation_id


def _now():
    return datetime.now(timezone.utc).isoformat()


def _table():
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs).Table(config.DONATIONS_TABLE)


def handler(event: dict, context) -> dict:
    set_correlation_id(event)
    if event.get("httpMethod") == "OPTIONS":
        return responses.options_response()

    try:
        caller = get_caller(event)
        method = event.get("httpMethod", "GET")
        path_params = event.get("pathParameters") or {}
        donation_id = path_params.get("id")

        if donation_id:
            if method == "GET":
                return get_donation(caller, donation_id)
            if method == "PATCH":
                body = json.loads(event.get("body") or "{}")
                return update_donation(caller, donation_id, body)
        else:
            if method == "GET":
                qs = event.get("queryStringParameters") or {}
                return list_donations(caller, qs)
            if method == "POST":
                body = json.loads(event.get("body") or "{}")
                return create_donation(caller, body)

        return responses.not_found("Route not found")

    except ForbiddenError as e:
        return responses.forbidden(str(e))
    except ValidationError as e:
        return responses.bad_request(str(e))
    except NotFoundError as e:
        return responses.not_found(str(e))
    except Exception as e:
        log_event("unhandled_error", handler="donations", error=str(type(e).__name__))
        return responses.server_error()


def list_donations(caller: dict, qs: dict) -> dict:
    table = _table()
    items = []

    if caller["role"] == "donation_center":
        # Only own org's donations
        result = table.query(
            IndexName="orgDonationsIndex",
            KeyConditionExpression=Key("organizationId").eq(caller["organizationId"]),
        )
        items = result.get("Items", [])
    elif qs.get("orgId"):
        result = table.query(
            IndexName="orgDonationsIndex",
            KeyConditionExpression=Key("organizationId").eq(qs["orgId"]),
        )
        items = result.get("Items", [])
    else:
        # Scan for admin/other roles (paginated in production)
        result = table.scan(Limit=200)
        items = result.get("Items", [])

    # Apply filters
    if qs.get("category"):
        items = [i for i in items if i.get("category") == qs["category"]]
    if qs.get("status"):
        items = [i for i in items if i.get("status") == qs["status"]]
    if qs.get("city"):
        items = [i for i in items if i.get("city", "").lower() == qs["city"].lower()]

    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return responses.ok({"items": items, "total": len(items)})


def get_donation(caller: dict, donation_id: str) -> dict:
    item = _table().get_item(Key={"donationId": donation_id}).get("Item")
    if not item:
        return responses.not_found(f"Donation {donation_id} not found")
    if caller["role"] == "donation_center":
        require_own_org(caller, item["organizationId"])
    return responses.ok(item)


def create_donation(caller: dict, body: dict) -> dict:
    require_role(caller, "admin", "donation_center")

    required = ["itemName", "category", "totalQuantity", "organizationId", "pickupAddress", "city", "contactName", "contactPhone", "condition"]
    for field in required:
        if not body.get(field):
            raise ValidationError(f"Missing required field: {field}")

    if caller["role"] == "donation_center":
        body["organizationId"] = caller["organizationId"]

    qty = int(body["totalQuantity"])
    if qty <= 0:
        raise ValidationError("Quantity must be a positive integer")

    donation_id = f"don-{uuid.uuid4().hex[:12]}"
    ts = _now()
    item = {
        "donationId": donation_id,
        "organizationId": body["organizationId"],
        "itemName": body["itemName"],
        "category": body["category"],
        "totalQuantity": qty,
        "availableQuantity": qty,
        "reservedQuantity": 0,
        "deliveredQuantity": 0,
        "condition": body["condition"],
        "city": body["city"],
        "pickupAddress": body["pickupAddress"],
        "contactName": body["contactName"],
        "contactPhone": body.get("contactPhone", ""),
        "notes": body.get("notes", ""),
        "status": "ACTIVE",
        "createdAt": ts,
        "updatedAt": ts,
        "version": 1,
    }
    _table().put_item(Item=item)
    log_event("donation_created", donation_id=donation_id, qty=qty, actor_id=caller["userId"])
    return responses.created(item, "Donation created successfully")


def update_donation(caller: dict, donation_id: str, body: dict) -> dict:
    require_role(caller, "admin", "donation_center")
    item = _table().get_item(Key={"donationId": donation_id}).get("Item")
    if not item:
        return responses.not_found(f"Donation {donation_id} not found")
    if caller["role"] == "donation_center":
        require_own_org(caller, item["organizationId"])

    allowed_fields = ["itemName", "condition", "pickupAddress", "contactName", "notes"]
    updates = {k: v for k, v in body.items() if k in allowed_fields}
    if not updates:
        raise ValidationError("No updatable fields provided")

    updates["updatedAt"] = _now()
    expr = "SET " + ", ".join(f"#{k} = :{k}" for k in updates)
    names = {f"#{k}": k for k in updates}
    values = {f":{k}": v for k, v in updates.items()}

    _table().update_item(Key={"donationId": donation_id}, UpdateExpression=expr,
                          ExpressionAttributeNames=names, ExpressionAttributeValues=values)
    return responses.ok({"donationId": donation_id}, "Donation updated")
