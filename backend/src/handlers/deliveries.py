"""Lambda handler for /api/v1/deliveries"""
import json

import boto3
from boto3.dynamodb.conditions import Key, Attr

from ..common import responses
from ..common.auth import get_caller, require_role
from ..common.config import config
from ..common.exceptions import (
    AlreadyClaimedError,
    ConflictError,
    ForbiddenError,
    InvalidTransitionError,
    NotFoundError,
    ValidationError,
)
from ..common.logging import log_event, set_correlation_id
from ..services.delivery_service import claim_delivery, update_delivery_status


def _table():
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs).Table(config.DELIVERIES_TABLE)


def handler(event: dict, context) -> dict:
    set_correlation_id(event)
    if event.get("httpMethod") == "OPTIONS":
        return responses.options_response()

    try:
        caller = get_caller(event)
        method = event.get("httpMethod", "GET")
        path = event.get("path", "")
        path_params = event.get("pathParameters") or {}
        delivery_id = path_params.get("id")

        if delivery_id:
            if method == "GET":
                return get_delivery(caller, delivery_id)
            if method == "POST":
                if path.endswith("/claim"):
                    return handle_claim(caller, delivery_id)
                if path.endswith("/pickup"):
                    return handle_status(caller, delivery_id, "PICKED_UP")
                if path.endswith("/transit"):
                    return handle_status(caller, delivery_id, "IN_TRANSIT")
                if path.endswith("/deliver"):
                    return handle_status(caller, delivery_id, "DELIVERED")
                if path.endswith("/confirm"):
                    return handle_status(caller, delivery_id, "CONFIRMED")
        else:
            if method == "GET":
                qs = event.get("queryStringParameters") or {}
                return list_deliveries(caller, qs)

        return responses.not_found("Route not found")

    except ForbiddenError as e:
        return responses.forbidden(str(e))
    except (AlreadyClaimedError, ConflictError) as e:
        return responses.conflict(str(e), getattr(e, "code", "CONFLICT"))
    except InvalidTransitionError as e:
        return responses.bad_request(str(e), )
    except ValidationError as e:
        return responses.bad_request(str(e))
    except NotFoundError as e:
        return responses.not_found(str(e))
    except Exception as e:
        log_event("unhandled_error", handler="deliveries", error=type(e).__name__)
        return responses.server_error()


def list_deliveries(caller: dict, qs: dict) -> dict:
    table = _table()

    if caller["role"] == "volunteer" and not qs.get("all"):
        # Return available tasks + this volunteer's own tasks
        available = table.query(
            IndexName="statusDeliveriesIndex",
            KeyConditionExpression=Key("status").eq("AVAILABLE"),
        ).get("Items", [])
        mine = table.query(
            IndexName="volunteerDeliveriesIndex",
            KeyConditionExpression=Key("volunteerId").eq(caller["userId"]),
        ).get("Items", [])
        seen = {d["deliveryId"] for d in mine}
        items = mine + [d for d in available if d["deliveryId"] not in seen]
    elif qs.get("status"):
        items = table.query(
            IndexName="statusDeliveriesIndex",
            KeyConditionExpression=Key("status").eq(qs["status"]),
        ).get("Items", [])
    elif qs.get("volunteerId"):
        items = table.query(
            IndexName="volunteerDeliveriesIndex",
            KeyConditionExpression=Key("volunteerId").eq(qs["volunteerId"]),
        ).get("Items", [])
    else:
        items = table.scan(Limit=200).get("Items", [])

    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return responses.ok({"items": items, "total": len(items)})


def get_delivery(caller: dict, delivery_id: str) -> dict:
    item = _table().get_item(Key={"deliveryId": delivery_id}).get("Item")
    if not item:
        return responses.not_found(f"Delivery {delivery_id} not found")
    return responses.ok(item)


def handle_claim(caller: dict, delivery_id: str) -> dict:
    require_role(caller, "volunteer")
    updated = claim_delivery(delivery_id, caller["userId"], caller.get("name", "Volunteer"))
    return responses.ok(updated, "Delivery task claimed successfully")


def handle_status(caller: dict, delivery_id: str, new_status: str) -> dict:
    updated = update_delivery_status(delivery_id, new_status, caller["userId"], caller["role"])
    return responses.ok(updated, f"Delivery status updated to {new_status}")
