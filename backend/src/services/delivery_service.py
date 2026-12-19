"""
Delivery workflow service.

Volunteer task claiming uses a conditional write on (status == AVAILABLE AND version == expected)
to prevent two volunteers from claiming the same task simultaneously.
"""
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Attr

from ..common.config import config
from ..common.exceptions import (
    AlreadyClaimedError,
    ForbiddenError,
    InvalidTransitionError,
    NotFoundError,
)
from ..common.logging import log_event

VALID_TRANSITIONS = {
    "AVAILABLE": "ASSIGNED",
    "ASSIGNED": "PICKED_UP",
    "PICKED_UP": "IN_TRANSIT",
    "IN_TRANSIT": "DELIVERED",
    "DELIVERED": "CONFIRMED",
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_table(name: str):
    kwargs = {"region_name": config.AWS_REGION}
    if config.DYNAMODB_ENDPOINT:
        kwargs["endpoint_url"] = config.DYNAMODB_ENDPOINT
    return boto3.resource("dynamodb", **kwargs).Table(name)


def claim_delivery(delivery_id: str, volunteer_id: str, volunteer_name: str) -> dict:
    """
    Atomically claim an available delivery task.
    Uses conditional write: status == AVAILABLE to prevent double-claim.
    """
    table = _get_table(config.DELIVERIES_TABLE)
    item = table.get_item(Key={"deliveryId": delivery_id}).get("Item")
    if not item:
        raise NotFoundError("Delivery", delivery_id)
    if item["status"] != "AVAILABLE":
        raise AlreadyClaimedError()

    try:
        result = table.update_item(
            Key={"deliveryId": delivery_id},
            UpdateExpression="SET #s = :assigned, volunteerId = :vid, volunteerName = :vname, updatedAt = :ts, #v = #v + :one",
            ConditionExpression=Attr("status").eq("AVAILABLE") & Attr("version").eq(item["version"]),
            ExpressionAttributeNames={"#s": "status", "#v": "version"},
            ExpressionAttributeValues={
                ":assigned": "ASSIGNED",
                ":vid": volunteer_id,
                ":vname": volunteer_name,
                ":ts": _now(),
                ":one": 1,
            },
            ReturnValues="ALL_NEW",
        )
        log_event("delivery_claimed", delivery_id=delivery_id, volunteer_id=volunteer_id)
        return result["Attributes"]
    except table.meta.client.exceptions.ConditionalCheckFailedException:
        raise AlreadyClaimedError()


def update_delivery_status(
    delivery_id: str,
    new_status: str,
    actor_id: str,
    actor_role: str,
) -> dict:
    """
    Advance a delivery through its status lifecycle.
    Enforces valid transitions and role-based permissions.
    """
    table = _get_table(config.DELIVERIES_TABLE)
    item = table.get_item(Key={"deliveryId": delivery_id}).get("Item")
    if not item:
        raise NotFoundError("Delivery", delivery_id)

    current_status = item["status"]
    expected_next = VALID_TRANSITIONS.get(current_status)
    if expected_next != new_status:
        raise InvalidTransitionError(current_status, new_status)

    # Role permission checks
    if new_status in ("PICKED_UP", "IN_TRANSIT", "DELIVERED"):
        if actor_role != "volunteer":
            raise ForbiddenError("Only volunteers can update pickup and transit status")
        if item.get("volunteerId") != actor_id:
            raise ForbiddenError("Only the assigned volunteer can update this delivery")
    elif new_status == "CONFIRMED":
        if actor_role not in ("shelter", "admin"):
            raise ForbiddenError("Only the destination shelter or an administrator can confirm receipt")

    try:
        result = table.update_item(
            Key={"deliveryId": delivery_id},
            UpdateExpression="SET #s = :status, updatedAt = :ts, #v = #v + :one",
            ConditionExpression=Attr("status").eq(current_status) & Attr("version").eq(item["version"]),
            ExpressionAttributeNames={"#s": "status", "#v": "version"},
            ExpressionAttributeValues={
                ":status": new_status,
                ":ts": _now(),
                ":one": 1,
            },
            ReturnValues="ALL_NEW",
        )
        log_event("delivery_status_updated", delivery_id=delivery_id, status=new_status, actor_id=actor_id)
        return result["Attributes"]
    except table.meta.client.exceptions.ConditionalCheckFailedException:
        raise AlreadyClaimedError()
