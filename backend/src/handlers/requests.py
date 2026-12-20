"""Lambda handler for /api/v1/requests"""
import json
import uuid
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Key, Attr

from ..common import responses
from ..common.auth import get_caller, require_role, require_own_org
from ..common.config import config
from ..common.exceptions import ForbiddenError, NotFoundError, ValidationError
from ..common.logging import log_event, set_correlation_id


def _now():
    return datetime.now(timezone.utc).isoformat()


def _table(name=None):
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs).Table(name or config.REQUESTS_TABLE)


def handler(event: dict, context) -> dict:
    set_correlation_id(event)
    if event.get("httpMethod") == "OPTIONS":
        return responses.options_response()

    try:
        caller = get_caller(event)
        method = event.get("httpMethod", "GET")
        path = event.get("path", "")
        path_params = event.get("pathParameters") or {}
        request_id = path_params.get("id")

        if request_id:
            if path.endswith("/cancel") and method == "POST":
                return cancel_request(caller, request_id)
            if method == "GET":
                return get_request(caller, request_id)
            if method == "PATCH":
                body = json.loads(event.get("body") or "{}")
                return update_request(caller, request_id, body)
        else:
            if method == "GET":
                qs = event.get("queryStringParameters") or {}
                return list_requests(caller, qs)
            if method == "POST":
                body = json.loads(event.get("body") or "{}")
                return create_request(caller, body)

        return responses.not_found("Route not found")

    except ForbiddenError as e:
        return responses.forbidden(str(e))
    except ValidationError as e:
        return responses.bad_request(str(e))
    except NotFoundError as e:
        return responses.not_found(str(e))
    except Exception as e:
        log_event("unhandled_error", handler="requests", error=type(e).__name__)
        return responses.server_error()


def list_requests(caller: dict, qs: dict) -> dict:
    table = _table()

    if caller["role"] == "shelter":
        result = table.query(
            IndexName="shelterRequestsIndex",
            KeyConditionExpression=Key("shelterId").eq(caller["organizationId"]),
        )
        items = result.get("Items", [])
    elif qs.get("shelterId"):
        result = table.query(
            IndexName="shelterRequestsIndex",
            KeyConditionExpression=Key("shelterId").eq(qs["shelterId"]),
        )
        items = result.get("Items", [])
    elif qs.get("urgency"):
        result = table.query(
            IndexName="urgencyIndex",
            KeyConditionExpression=Key("urgency").eq(qs["urgency"]),
        )
        items = result.get("Items", [])
    else:
        result = table.scan(Limit=200)
        items = result.get("Items", [])

    if qs.get("status"):
        items = [i for i in items if i.get("status") == qs["status"]]
    if qs.get("category"):
        items = [i for i in items if i.get("category") == qs["category"]]

    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return responses.ok({"items": items, "total": len(items)})


def get_request(caller: dict, request_id: str) -> dict:
    item = _table().get_item(Key={"requestId": request_id}).get("Item")
    if not item:
        return responses.not_found(f"Request {request_id} not found")
    if caller["role"] == "shelter":
        require_own_org(caller, item["shelterId"])
    return responses.ok(item)


def create_request(caller: dict, body: dict) -> dict:
    require_role(caller, "admin", "shelter")

    required = ["category", "requestedQuantity", "urgency", "requiredBy", "city", "deliveryAddress", "contactName", "contactPhone"]
    for field in required:
        if not body.get(field):
            raise ValidationError(f"Missing required field: {field}")

    if caller["role"] == "shelter":
        body["shelterId"] = caller["organizationId"]
    elif not body.get("shelterId"):
        raise ValidationError("shelterId is required")

    qty = int(body["requestedQuantity"])
    if qty <= 0:
        raise ValidationError("Quantity must be a positive integer")

    if body["urgency"] not in ("Critical", "High", "Medium", "Low"):
        raise ValidationError("urgency must be Critical, High, Medium, or Low")

    request_id = f"req-{uuid.uuid4().hex[:12]}"
    ts = _now()
    item = {
        "requestId": request_id,
        "shelterId": body["shelterId"],
        "shelterName": body.get("shelterName", ""),
        "category": body["category"],
        "requestedQuantity": qty,
        "allocatedQuantity": 0,
        "deliveredQuantity": 0,
        "urgency": body["urgency"],
        "requiredBy": body["requiredBy"],
        "city": body["city"],
        "deliveryAddress": body["deliveryAddress"],
        "contactName": body["contactName"],
        "contactPhone": body.get("contactPhone", ""),
        "notes": body.get("notes", ""),
        "status": "OPEN",
        "createdAt": ts,
        "updatedAt": ts,
        "version": 1,
    }
    _table().put_item(Item=item)
    log_event("request_created", request_id=request_id, qty=qty, urgency=body["urgency"], actor_id=caller["userId"])
    return responses.created(item, "Request created successfully")


def update_request(caller: dict, request_id: str, body: dict) -> dict:
    require_role(caller, "admin", "shelter")
    item = _table().get_item(Key={"requestId": request_id}).get("Item")
    if not item:
        return responses.not_found(f"Request {request_id} not found")
    if caller["role"] == "shelter":
        require_own_org(caller, item["shelterId"])

    allowed = ["notes", "contactName", "requiredBy"]
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise ValidationError("No updatable fields provided")

    updates["updatedAt"] = _now()
    expr = "SET " + ", ".join(f"#{k} = :{k}" for k in updates)
    names = {f"#{k}": k for k in updates}
    values = {f":{k}": v for k, v in updates.items()}
    _table().update_item(Key={"requestId": request_id}, UpdateExpression=expr,
                         ExpressionAttributeNames=names, ExpressionAttributeValues=values)
    return responses.ok({"requestId": request_id}, "Request updated")


def cancel_request(caller: dict, request_id: str) -> dict:
    require_role(caller, "admin", "shelter")
    item = _table().get_item(Key={"requestId": request_id}).get("Item")
    if not item:
        return responses.not_found(f"Request {request_id} not found")
    if caller["role"] == "shelter":
        require_own_org(caller, item["shelterId"])
    if item["status"] not in ("OPEN", "PARTIAL"):
        raise ValidationError(f"Cannot cancel a request with status '{item['status']}'")

    # Guard: check no active deliveries exist for this request
    deliveries_table = _table(config.DELIVERIES_TABLE)
    active = deliveries_table.scan(
        FilterExpression=Attr("requestId").eq(request_id) & Attr("status").is_in(["ASSIGNED", "PICKED_UP", "IN_TRANSIT"])
    ).get("Items", [])
    if active:
        raise ValidationError("Cannot cancel: there are active deliveries in progress for this request")

    _table().update_item(
        Key={"requestId": request_id},
        UpdateExpression="SET #s = :cancelled, updatedAt = :ts",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":cancelled": "CANCELLED", ":ts": _now()},
    )
    log_event("request_cancelled", request_id=request_id, actor_id=caller["userId"])
    return responses.ok({"requestId": request_id}, "Request cancelled")
