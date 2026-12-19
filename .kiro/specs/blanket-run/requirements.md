# Blanket Run — Requirements

## Overview
Blanket Run is a serverless, AWS-powered winter relief logistics platform connecting donation centers, shelters, and volunteers to coordinate collection and delivery of winter essentials in real time.

## Functional Requirements

### FR-1: User Roles and Authentication
- FR-1.1: The system MUST support four roles: Donation Center, Shelter, Volunteer, Administrator.
- FR-1.2: The system MUST support demo mode with pre-seeded accounts for each role, requiring no sign-up.
- FR-1.3: Demo mode MUST be visibly indicated and MUST NOT bypass production authorization logic.
- FR-1.4: Production authentication MUST use Amazon Cognito User Pools.
- FR-1.5: Role assignment MUST be enforced server-side; frontend-supplied roles MUST be ignored.

### FR-2: Donation Management
- FR-2.1: Donation centers MUST be able to create donation listings with item name, category, quantity, condition, pickup address, and contact details.
- FR-2.2: Item categories MUST include: Blankets, Jackets, Sweaters, Winter Clothing, Socks, Sleeping Bags, Other.
- FR-2.3: Donation centers MUST be able to view and update their own inventory.
- FR-2.4: Available + Reserved + Delivered quantities MUST always equal Total quantity.
- FR-2.5: Inventory MUST never go below zero or below already-reserved quantities.

### FR-3: Shelter Requests
- FR-3.1: Shelters MUST be able to create supply requests specifying category, quantity, urgency, required-by date, and delivery address.
- FR-3.2: Urgency levels MUST be: Critical, High, Medium, Low.
- FR-3.3: Shelters MUST be able to cancel requests that have no active deliveries.
- FR-3.4: Request fulfillment progress MUST be tracked as allocated and delivered quantities.

### FR-4: Smart Matching Engine
- FR-4.1: The system MUST match donations to requests based on category compatibility, urgency, geographic proximity (city match, Haversine if coordinates available), available quantity, and request age.
- FR-4.2: Every match suggestion MUST include an explainable score with documented reasons.
- FR-4.3: The matching algorithm MUST be deterministic.
- FR-4.4: Matching MUST support partial fulfillment (one request fulfilled by multiple donations; one donation split across requests).
- FR-4.5: Only administrators MUST be able to approve allocations.

### FR-5: Atomic Inventory Reservation
- FR-5.1: Allocation approval MUST use DynamoDB TransactWriteItems.
- FR-5.2: Conditional expressions MUST prevent over-allocation.
- FR-5.3: Concurrent allocation attempts against the same inventory MUST result in at most one succeeding.
- FR-5.4: Failed concurrent allocations MUST return HTTP 409 with a user-friendly message.
- FR-5.5: Allocation requests MUST be idempotent via idempotency keys.

### FR-6: Volunteer Delivery Workflow
- FR-6.1: Volunteers MUST be able to browse and filter available delivery tasks.
- FR-6.2: Task claiming MUST be atomic; two volunteers MUST NOT claim the same task.
- FR-6.3: Delivery status MUST follow: AVAILABLE → ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED → CONFIRMED.
- FR-6.4: Only the assigned volunteer MAY update pickup and in-transit status.
- FR-6.5: Only the destination shelter or an administrator MAY confirm receipt.
- FR-6.6: Invalid status transitions MUST be rejected by the backend.

### FR-7: Dashboards
- FR-7.1: Each role MUST have a role-specific dashboard showing relevant KPIs.
- FR-7.2: The administrator dashboard MUST show system-wide metrics, urgent requests, active deliveries, and recent activity.
- FR-7.3: All dashboard metrics MUST be derived from actual backend data.

### FR-8: Impact Analytics
- FR-8.1: The system MUST track and display: total items delivered, shelters supported, donation centers, active volunteers, completed deliveries, fulfillment rate.
- FR-8.2: Charts MUST show items by category, deliveries over time, requests by urgency, fulfillment by shelter.
- FR-8.3: Estimated beneficiary counts MUST be explicitly labeled as estimates with documented formulas.

### FR-9: Activity Log
- FR-9.1: The system MUST record all key business events with actor, timestamp, event type, and related entity.
- FR-9.2: Administrators MUST see the full activity log; other roles see relevant events only.

### FR-10: Demo Data and Reset
- FR-10.1: Seed data MUST include at least 5 donation centers, 6 shelters, 8 volunteers, 20 donations, 15 requests, 10 delivery tasks.
- FR-10.2: Seeded data MUST be internally consistent (quantity invariants, valid allocations, valid statuses).
- FR-10.3: Demo reset MUST only be available in explicitly configured demo environments.

## Non-Functional Requirements

### NFR-1: Concurrency
- NFR-1.1: The system MUST handle concurrent inventory reservations without data corruption.
- NFR-1.2: The system MUST handle concurrent volunteer task claims without duplicate assignment.

### NFR-2: Security
- NFR-2.1: All API endpoints MUST enforce authorization.
- NFR-2.2: AWS credentials MUST NOT appear in frontend code or committed files.
- NFR-2.3: CORS MUST be configured for known frontend origins only.
- NFR-2.4: IAM roles MUST follow least-privilege.

### NFR-3: Observability
- NFR-3.1: All Lambda functions MUST emit structured CloudWatch logs.
- NFR-3.2: Request correlation IDs MUST be propagated through the system.
- NFR-3.3: Business events MUST be logged (not PII).

### NFR-4: Reliability
- NFR-4.1: Critical operations MUST be idempotent.
- NFR-4.2: DynamoDB operations MUST use on-demand billing.
- NFR-4.3: Lambda timeouts MUST be explicitly configured.

### NFR-5: Usability
- NFR-5.1: The application MUST be responsive on desktop, tablet, and mobile.
- NFR-5.2: Every page MUST have loading, empty, and error states.
- NFR-5.3: No dead buttons or placeholder navigation links.

### NFR-6: Deployability
- NFR-6.1: Backend MUST be deployable via AWS SAM.
- NFR-6.2: Frontend MUST be deployable to AWS Amplify Hosting.
- NFR-6.3: Local development MUST work without cloud credentials using seeded demo data.
