"""
Concurrency tests for atomic inventory reservation and volunteer task claiming.

These tests use moto to simulate DynamoDB locally.
They verify that:
  - Concurrent allocations never result in negative inventory
  - Concurrent volunteer claims only succeed once
  - Idempotency keys prevent duplicate allocations
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'src'))

import threading
import uuid
import pytest
import boto3

# Set env vars before importing app code
os.environ["DEMO_MODE"] = "true"
os.environ["DYNAMODB_ENDPOINT"] = ""  # Will be set by moto

try:
    from moto import mock_aws
    MOTO_AVAILABLE = True
except ImportError:
    MOTO_AVAILABLE = False


def setup_tables(dynamodb):
    """Create all required DynamoDB tables for testing."""
    for table_config in [
        {
            "TableName": "blanketrun-donations",
            "KeySchema": [{"AttributeName": "donationId", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "donationId", "AttributeType": "S"}],
        },
        {
            "TableName": "blanketrun-requests",
            "KeySchema": [{"AttributeName": "requestId", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "requestId", "AttributeType": "S"}],
        },
        {
            "TableName": "blanketrun-allocations",
            "KeySchema": [{"AttributeName": "allocationId", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "allocationId", "AttributeType": "S"}],
        },
        {
            "TableName": "blanketrun-deliveries",
            "KeySchema": [{"AttributeName": "deliveryId", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "deliveryId", "AttributeType": "S"}],
        },
        {
            "TableName": "blanketrun-organizations",
            "KeySchema": [{"AttributeName": "organizationId", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "organizationId", "AttributeType": "S"}],
        },
    ]:
        dynamodb.create_table(
            **table_config,
            BillingMode="PAY_PER_REQUEST",
        )


def seed_donation(dynamodb, donation_id: str, available: int):
    dynamodb.Table("blanketrun-donations").put_item(Item={
        "donationId": donation_id,
        "organizationId": "org-dc-001",
        "organizationName": "Test Org",
        "category": "Blankets",
        "totalQuantity": available,
        "availableQuantity": available,
        "reservedQuantity": 0,
        "deliveredQuantity": 0,
        "condition": "New",
        "city": "Warangal",
        "pickupAddress": "Test Address",
        "status": "ACTIVE",
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-01T00:00:00Z",
        "version": 1,
    })


def seed_request(dynamodb, request_id: str, quantity: int):
    dynamodb.Table("blanketrun-requests").put_item(Item={
        "requestId": request_id,
        "shelterId": "org-sh-001",
        "shelterName": "Test Shelter",
        "category": "Blankets",
        "requestedQuantity": quantity,
        "allocatedQuantity": 0,
        "deliveredQuantity": 0,
        "urgency": "High",
        "city": "Warangal",
        "deliveryAddress": "Test Address",
        "status": "OPEN",
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-01T00:00:00Z",
        "version": 1,
    })


def seed_delivery(dynamodb, delivery_id: str):
    dynamodb.Table("blanketrun-deliveries").put_item(Item={
        "deliveryId": delivery_id,
        "allocationId": "alloc-001",
        "donationId": "don-001",
        "requestId": "req-001",
        "volunteerId": "",
        "quantity": 20,
        "status": "AVAILABLE",
        "pickupAddress": "Test Pickup",
        "pickupCity": "Warangal",
        "deliveryAddress": "Test Delivery",
        "deliveryCity": "Warangal",
        "donationOrgName": "Test Org",
        "shelterName": "Test Shelter",
        "urgency": "High",
        "category": "Blankets",
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-01T00:00:00Z",
        "version": 1,
    })


@pytest.mark.skipif(not MOTO_AVAILABLE, reason="moto not installed")
class TestConcurrentAllocation:
    """
    Simulates two simultaneous allocation attempts against the same 100-item donation.
    Each attempt tries to allocate 80 items. Only one should succeed.
    """

    @mock_aws
    def test_only_one_concurrent_allocation_succeeds(self):
        from common.config import config
        config.DONATIONS_TABLE = "blanketrun-donations"
        config.REQUESTS_TABLE = "blanketrun-requests"
        config.ALLOCATIONS_TABLE = "blanketrun-allocations"
        config.DELIVERIES_TABLE = "blanketrun-deliveries"
        config.ORGANIZATIONS_TABLE = "blanketrun-organizations"
        config.AWS_REGION = "us-east-1"
        config.DYNAMODB_ENDPOINT = None

        from services.allocation_service import approve_allocation
        from common.exceptions import InsufficientInventoryError

        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        setup_tables(dynamodb)

        donation_id = "don-concurrent-001"
        request_id_1 = "req-concurrent-001"
        request_id_2 = "req-concurrent-002"

        seed_donation(dynamodb, donation_id, 100)
        seed_request(dynamodb, request_id_1, 80)
        seed_request(dynamodb, request_id_2, 80)

        results = {"success": 0, "conflict": 0}
        errors = []

        def attempt_allocation(request_id: str, idem_key: str):
            try:
                approve_allocation(
                    donation_id=donation_id,
                    request_id=request_id,
                    quantity=80,
                    actor_id="admin-001",
                    actor_name="Test Admin",
                    idempotency_key=idem_key,
                )
                results["success"] += 1
            except InsufficientInventoryError:
                results["conflict"] += 1
            except Exception as e:
                errors.append(str(e))

        t1 = threading.Thread(target=attempt_allocation, args=(request_id_1, str(uuid.uuid4())))
        t2 = threading.Thread(target=attempt_allocation, args=(request_id_2, str(uuid.uuid4())))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        assert not errors, f"Unexpected errors: {errors}"
        assert results["success"] == 1, "Exactly one allocation should succeed"
        assert results["conflict"] == 1, "Exactly one allocation should conflict"

        # Verify inventory never went negative
        donation = dynamodb.Table("blanketrun-donations").get_item(Key={"donationId": donation_id})["Item"]
        assert int(donation["availableQuantity"]) >= 0
        assert int(donation["reservedQuantity"]) >= 0
        total = int(donation["availableQuantity"]) + int(donation["reservedQuantity"]) + int(donation["deliveredQuantity"])
        assert total == 100, f"Quantity invariant violated: total={total}"

    @mock_aws
    def test_idempotency_key_prevents_duplicate_allocation(self):
        from common.config import config
        config.DONATIONS_TABLE = "blanketrun-donations"
        config.REQUESTS_TABLE = "blanketrun-requests"
        config.ALLOCATIONS_TABLE = "blanketrun-allocations"
        config.DELIVERIES_TABLE = "blanketrun-deliveries"
        config.ORGANIZATIONS_TABLE = "blanketrun-organizations"
        config.AWS_REGION = "us-east-1"
        config.DYNAMODB_ENDPOINT = None

        from services.allocation_service import approve_allocation
        from common.exceptions import ConflictError

        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        setup_tables(dynamodb)

        donation_id = "don-idem-001"
        request_id = "req-idem-001"
        idem_key = "fixed-idempotency-key"

        seed_donation(dynamodb, donation_id, 100)
        seed_request(dynamodb, request_id, 50)

        # First attempt: should succeed
        approve_allocation(donation_id, request_id, 30, "admin", "Admin", idem_key)

        # Second attempt with same idempotency key: should fail
        with pytest.raises((ConflictError, Exception)):
            approve_allocation(donation_id, request_id, 30, "admin", "Admin", idem_key)

        # Verify inventory only decreased once
        donation = dynamodb.Table("blanketrun-donations").get_item(Key={"donationId": donation_id})["Item"]
        assert int(donation["reservedQuantity"]) == 30


@pytest.mark.skipif(not MOTO_AVAILABLE, reason="moto not installed")
class TestConcurrentVolunteerClaim:
    """
    Two volunteers attempt to claim the same delivery task simultaneously.
    Only one should succeed.
    """

    @mock_aws
    def test_only_one_volunteer_can_claim(self):
        from common.config import config
        config.DELIVERIES_TABLE = "blanketrun-deliveries"
        config.AWS_REGION = "us-east-1"
        config.DYNAMODB_ENDPOINT = None

        from services.delivery_service import claim_delivery
        from common.exceptions import AlreadyClaimedError

        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        # Create just the deliveries table
        dynamodb.create_table(
            TableName="blanketrun-deliveries",
            KeySchema=[{"AttributeName": "deliveryId", "KeyType": "HASH"}],
            AttributeDefinitions=[{"AttributeName": "deliveryId", "AttributeType": "S"}],
            BillingMode="PAY_PER_REQUEST",
        )

        delivery_id = "del-claim-001"
        seed_delivery(dynamodb, delivery_id)

        results = {"success": 0, "conflict": 0}
        claimed_by = []
        errors = []

        def attempt_claim(vol_id: str, vol_name: str):
            try:
                claim_delivery(delivery_id, vol_id, vol_name)
                results["success"] += 1
                claimed_by.append(vol_id)
            except AlreadyClaimedError:
                results["conflict"] += 1
            except Exception as e:
                errors.append(str(e))

        t1 = threading.Thread(target=attempt_claim, args=("vol-001", "Volunteer One"))
        t2 = threading.Thread(target=attempt_claim, args=("vol-002", "Volunteer Two"))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        assert not errors, f"Unexpected errors: {errors}"
        assert results["success"] == 1, "Exactly one volunteer should claim the task"
        assert results["conflict"] == 1, "Exactly one claim should fail"
        assert len(claimed_by) == 1

        # Verify delivery record has exactly one volunteer assigned
        delivery = dynamodb.Table("blanketrun-deliveries").get_item(Key={"deliveryId": delivery_id})["Item"]
        assert delivery["status"] == "ASSIGNED"
        assert delivery["volunteerId"] in ("vol-001", "vol-002")
