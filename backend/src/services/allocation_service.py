"""
Atomic inventory allocation using DynamoDB TransactWriteItems.

This is the core concurrency-safety feature of Blanket Run.

Transaction steps:
  1. Decrement donation availableQuantity, increment reservedQuantity
     Condition: availableQuantity >= :qty AND #status = 'ACTIVE'
  2. Increment request allocatedQuantity
     Condition: (allocatedQuantity + :qty) <= requestedQuantity
  3. Put allocation record
     Condition: attribute_not_exists(allocationId)   ← idempotency guard
  4. Put delivery task
"""
import uuid
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Attr

from ..common.config import config
from ..common.exceptions import (
    ConflictError,
    InsufficientInventoryError,
    NotFoundError,
    ValidationError,
)
from ..common.logging import log_event


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _ulid_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def approve_allocation(
    donation_id: str,
    request_id: str,
    quantity: int,
    actor_id: str,
    actor_name: str,
    idempotency_key: str,
) -> dict:
    """
    Atomically reserve inventory and create a delivery task.
    Returns {"allocationId": str, "deliveryId": str}
    """
    dynamodb = boto3.resource("dynamodb", region_name=config.AWS_REGION)
    if config.DYNAMODB_ENDPOINT:
        dynamodb = boto3.resource("dynamodb", endpoint_url=config.DYNAMODB_ENDPOINT)

    client = dynamodb.meta.client

    donations_table = config.DONATIONS_TABLE
    requests_table = config.REQUESTS_TABLE
    allocations_table = config.ALLOCATIONS_TABLE
    deliveries_table = config.DELIVERIES_TABLE

    # Fetch donation and request for denormalized fields
    donation_item = dynamodb.Table(donations_table).get_item(Key={"donationId": donation_id}).get("Item")
    if not donation_item:
        raise NotFoundError("Donation", donation_id)

    request_item = dynamodb.Table(requests_table).get_item(Key={"requestId": request_id}).get("Item")
    if not request_item:
        raise NotFoundError("Request", request_id)

    if quantity <= 0:
        raise ValidationError("Allocation quantity must be positive")

    allocation_id = _ulid_id("alloc")
    delivery_id = _ulid_id("del")
    ts = _now()

    # Determine donation status after allocation
    new_available = int(donation_item.get("availableQuantity", 0)) - quantity
    new_reserved = int(donation_item.get("reservedQuantity", 0)) + quantity
    new_donation_status = "DEPLETED" if new_available <= 0 else "ACTIVE"

    # Determine request status after allocation
    new_allocated = int(request_item.get("allocatedQuantity", 0)) + quantity
    requested = int(request_item.get("requestedQuantity", 0))
    if new_allocated >= requested:
        new_request_status = "FULFILLED"
    elif new_allocated > 0:
        new_request_status = "PARTIAL"
    else:
        new_request_status = "OPEN"

    try:
        client.transact_write_items(
            TransactItems=[
                # 1. Decrement donation availability
                {
                    "Update": {
                        "TableName": donations_table,
                        "Key": {"donationId": {"S": donation_id}},
                        "UpdateExpression": "SET availableQuantity = availableQuantity - :qty, reservedQuantity = reservedQuantity + :qty, #s = :status, updatedAt = :ts, #v = #v + :one",
                        "ConditionExpression": "availableQuantity >= :qty AND #s = :active",
                        "ExpressionAttributeNames": {"#s": "status", "#v": "version"},
                        "ExpressionAttributeValues": {
                            ":qty": {"N": str(quantity)},
                            ":status": {"S": new_donation_status},
                            ":active": {"S": "ACTIVE"},
                            ":ts": {"S": ts},
                            ":one": {"N": "1"},
                        },
                    }
                },
                # 2. Increment request allocation counter
                {
                    "Update": {
                        "TableName": requests_table,
                        "Key": {"requestId": {"S": request_id}},
                        "UpdateExpression": "SET allocatedQuantity = allocatedQuantity + :qty, #s = :status, updatedAt = :ts, #v = #v + :one",
                        "ConditionExpression": "allocatedQuantity + :qty <= requestedQuantity AND #s IN (:open, :partial)",
                        "ExpressionAttributeNames": {"#s": "status", "#v": "version"},
                        "ExpressionAttributeValues": {
                            ":qty": {"N": str(quantity)},
                            ":status": {"S": new_request_status},
                            ":open": {"S": "OPEN"},
                            ":partial": {"S": "PARTIAL"},
                            ":ts": {"S": ts},
                            ":one": {"N": "1"},
                        },
                    }
                },
                # 3. Create allocation record (idempotent via condition)
                {
                    "Put": {
                        "TableName": allocations_table,
                        "Item": {
                            "allocationId": {"S": allocation_id},
                            "donationId": {"S": donation_id},
                            "requestId": {"S": request_id},
                            "quantity": {"N": str(quantity)},
                            "status": {"S": "RESERVED"},
                            "idempotencyKey": {"S": idempotency_key},
                            "actorId": {"S": actor_id},
                            "createdAt": {"S": ts},
                            "updatedAt": {"S": ts},
                        },
                        "ConditionExpression": "attribute_not_exists(allocationId)",
                    }
                },
                # 4. Create delivery task
                {
                    "Put": {
                        "TableName": deliveries_table,
                        "Item": {
                            "deliveryId": {"S": delivery_id},
                            "allocationId": {"S": allocation_id},
                            "donationId": {"S": donation_id},
                            "requestId": {"S": request_id},
                            "volunteerId": {"S": ""},
                            "volunteerName": {"S": ""},
                            "quantity": {"N": str(quantity)},
                            "status": {"S": "AVAILABLE"},
                            "pickupAddress": {"S": donation_item.get("pickupAddress", "")},
                            "pickupCity": {"S": donation_item.get("city", "")},
                            "deliveryAddress": {"S": request_item.get("deliveryAddress", "")},
                            "deliveryCity": {"S": request_item.get("city", "")},
                            "donationOrgName": {"S": donation_item.get("organizationName", "")},
                            "shelterName": {"S": request_item.get("shelterName", "")},
                            "urgency": {"S": request_item.get("urgency", "Medium")},
                            "category": {"S": donation_item.get("category", "")},
                            "createdAt": {"S": ts},
                            "updatedAt": {"S": ts},
                            "version": {"N": "1"},
                        },
                        "ConditionExpression": "attribute_not_exists(deliveryId)",
                    }
                },
            ]
        )
    except client.exceptions.TransactionCanceledException as e:
        reasons = e.response.get("CancellationReasons", [])
        log_event("allocation_transaction_failed", donation_id=donation_id, request_id=request_id, reasons=str(reasons))
        # Check which condition failed
        if len(reasons) > 0 and reasons[0].get("Code") == "ConditionalCheckFailed":
            raise InsufficientInventoryError()
        if len(reasons) > 1 and reasons[1].get("Code") == "ConditionalCheckFailed":
            raise ConflictError("Request allocation limit exceeded", "EXCEEDS_REMAINING")
        if len(reasons) > 2 and reasons[2].get("Code") == "ConditionalCheckFailed":
            raise ConflictError("Duplicate allocation detected (idempotency key already used)", "DUPLICATE_ALLOCATION")
        raise InsufficientInventoryError()

    log_event("allocation_approved", allocation_id=allocation_id, delivery_id=delivery_id,
              donation_id=donation_id, request_id=request_id, quantity=quantity, actor_id=actor_id)

    return {"allocationId": allocation_id, "deliveryId": delivery_id}
