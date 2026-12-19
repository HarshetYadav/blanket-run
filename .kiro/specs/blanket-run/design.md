# Blanket Run — Design

## Architecture Overview

```
React + TypeScript (Vite)
        │
AWS Amplify Hosting
        │
Amazon API Gateway (REST, /api/v1)
        │
AWS Lambda (Python 3.12, modular handlers)
        │
Amazon DynamoDB (on-demand, 7 tables)
        │
Amazon Cognito (User Pools, JWT authorizer)
        │
Amazon CloudWatch (structured logs, metrics)
```

## Frontend Architecture

- **Framework:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS with custom design tokens
- **Routing:** React Router v6
- **State:** TanStack Query for server state, React Context for auth/role
- **Forms:** React Hook Form + Zod validation
- **Charts:** Recharts
- **Icons:** Lucide React

### Demo Mode
- A `DemoAuthProvider` wraps the app when `VITE_DEMO_MODE=true`.
- Demo users are stored in `src/data/demoUsers.ts` — never sent to production Cognito.
- Demo tokens are signed locally and carry a `demo:true` claim; the backend rejects them in production mode.
- A persistent `DemoBanner` shows the current role and a role-switcher.

### API Client
- Centralized `src/api/client.ts` using `fetch` with interceptors for auth headers, correlation IDs, and error normalization.
- TanStack Query hooks in `src/api/*.ts` provide per-resource typed hooks.

## Backend Architecture

### Lambda Handler Structure
Each resource has a single Lambda function that dispatches by HTTP method and path segments. This reduces cold starts and simplifies IAM.

```
donations_handler   → GET/POST /donations, GET/PATCH /donations/{id}
requests_handler    → GET/POST /requests, GET/PATCH /requests/{id}, POST /requests/{id}/cancel
matches_handler     → GET /matches, POST /matches/preview, POST /allocations
deliveries_handler  → GET/POST /deliveries, GET /deliveries/{id}, POST /deliveries/{id}/*
dashboard_handler   → GET /dashboard, GET /impact, GET /activity
organizations_handler → GET/POST /organizations, GET /organizations/{id}
auth_handler        → GET /me
seed_handler        → POST /seed/reset (demo environments only)
```

### Service Layer
Business logic lives in `services/`; handlers only parse requests and call services.

### Repository Layer
All DynamoDB access is in `repositories/`; services never call boto3 directly.

## Database Design

### Tables and Access Patterns

#### Users
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `userId` | S | Cognito sub or demo UUID |
| `name`, `email`, `role`, `organizationId`, `createdAt` | S | |

GSI: `emailIndex` (email → userId) for login lookup.

#### Organizations
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `organizationId` | S | |
| `name`, `type`, `city`, `address`, `contactName`, `contactPhone` | S | |
| `latitude`, `longitude` | N | Optional, for Haversine |
| `createdAt` | S | ISO-8601 |

GSI: `typeIndex` (type → organizationId) for listing by role type.

#### Donations
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `donationId` | S | |
| `organizationId` | S | FK |
| `itemName`, `category`, `condition`, `city`, `pickupAddress` | S | |
| `totalQuantity`, `availableQuantity`, `reservedQuantity`, `deliveredQuantity` | N | Invariant: sum = total |
| `status` | S | ACTIVE, DEPLETED, CANCELLED |
| `createdAt`, `updatedAt` | S | |
| `version` | N | Optimistic lock |

GSI: `orgDonationsIndex` (organizationId + createdAt) for org's donations.
GSI: `categoryCityIndex` (category + city) for matching queries.

#### Requests
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `requestId` | S | |
| `shelterId` | S | FK to Organizations |
| `category`, `urgency`, `city`, `deliveryAddress` | S | |
| `requestedQuantity`, `allocatedQuantity`, `deliveredQuantity` | N | |
| `requiredBy` | S | ISO-8601 date |
| `status` | S | OPEN, PARTIAL, FULFILLED, CANCELLED |
| `createdAt`, `updatedAt` | S | |
| `version` | N | |

GSI: `shelterRequestsIndex` (shelterId + createdAt).
GSI: `urgencyCategoryIndex` (urgency + category) for matching.
GSI: `statusIndex` (status + createdAt) for open requests list.

#### Allocations
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `allocationId` | S | |
| `donationId`, `requestId` | S | FK |
| `quantity` | N | |
| `status` | S | RESERVED, IN_TRANSIT, DELIVERED, CANCELLED |
| `idempotencyKey` | S | Prevents duplicate allocations |
| `createdAt`, `updatedAt` | S | |

GSI: `donationAllocationsIndex` (donationId + createdAt).
GSI: `requestAllocationsIndex` (requestId + createdAt).
GSI: `idempotencyIndex` (idempotencyKey) for dedup checks.

#### Deliveries
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `deliveryId` | S | |
| `allocationId`, `donationId`, `requestId` | S | FK |
| `volunteerId` | S | Null until claimed |
| `quantity` | N | |
| `status` | S | AVAILABLE, ASSIGNED, PICKED_UP, IN_TRANSIT, DELIVERED, CONFIRMED, CANCELLED |
| `pickupAddress`, `pickupCity`, `deliveryAddress`, `deliveryCity` | S | |
| `donationOrgName`, `shelterName` | S | Denormalized for display |
| `urgency`, `category` | S | Denormalized for filtering |
| `createdAt`, `updatedAt` | S | |
| `version` | N | |

GSI: `volunteerDeliveriesIndex` (volunteerId + createdAt).
GSI: `statusDeliveriesIndex` (status + createdAt) for available tasks board.
GSI: `requestDeliveriesIndex` (requestId + createdAt).

#### Activity
| Attribute | Type | Notes |
|-----------|------|-------|
| PK: `activityId` | S | ULID for time-ordered sort |
| `actorId`, `actorRole` | S | |
| `eventType` | S | DONATION_CREATED, etc. |
| `entityType`, `entityId` | S | |
| `description` | S | Human-readable |
| `timestamp` | S | ISO-8601 |

GSI: `entityActivityIndex` (entityId + timestamp) for per-entity timeline.
GSI: `recentActivityIndex` (constant partition "ALL" + timestamp) for global feed, with scan limit.

## Smart Matching Algorithm

### Scoring Formula
```
score = (urgency_score × 40) + (category_score × 30) + (location_score × 20) + (quantity_score × 10)
```

- **urgency_score:** Critical=1.0, High=0.75, Medium=0.5, Low=0.25
- **category_score:** Exact match=1.0, else 0 (category must match for eligibility)
- **location_score:** Same city=1.0; Haversine < 10 km=0.8; < 50 km=0.5; else 0.2
- **quantity_score:** min(available / remaining_needed, 1.0) — rewards donations that can fully satisfy the request

### Reasons Generation
Each match produces an array of human-readable reason strings explaining each contributing factor.

### Eligibility Filter (applied before scoring)
1. Category must match exactly.
2. `availableQuantity > 0`
3. Request `status` in (OPEN, PARTIAL)
4. Donation `status == ACTIVE`
5. Request `remainingQuantity > 0`

## Concurrency Design

### Inventory Reservation (TransactWriteItems)
```python
TransactItems=[
  # 1. Decrement donation availableQuantity, increment reservedQuantity
  {Update: donations, ConditionExpression: "availableQuantity >= :qty AND #status = :active"},
  # 2. Increment request allocatedQuantity
  {Update: requests, ConditionExpression: "allocatedQuantity + :qty <= requestedQuantity"},
  # 3. Create allocation record (conditional: idempotencyKey not exists)
  {Put: allocations, ConditionExpression: "attribute_not_exists(allocationId)"},
  # 4. Create delivery task
  {Put: deliveries},
]
```
If any condition fails → `TransactionCanceledException` → HTTP 409.

### Volunteer Task Claiming (Conditional Update)
```python
UpdateItem(
  Key={"deliveryId": delivery_id},
  UpdateExpression="SET #status=:assigned, volunteerId=:vid, updatedAt=:now, version=:newv",
  ConditionExpression="#status = :available AND version = :expectedv"
)
```
Failure → HTTP 409 "Task already claimed."

## API Design

Base: `POST /api/v1`

All responses:
```json
{"success": true, "data": {}, "message": "..."}
{"success": false, "error": {"code": "ERROR_CODE", "message": "Human message"}}
```

HTTP codes: 200, 201, 400, 401, 403, 404, 409, 500.

Stack traces and boto3 errors are never exposed to clients.

## Infrastructure (AWS SAM)

- API Gateway: REST API with Cognito authorizer (or demo token validator)
- Lambda: Python 3.12, 128–512 MB memory, 30s timeout, structured logging
- DynamoDB: on-demand billing, point-in-time recovery enabled
- IAM: each Lambda has a dedicated role with least-privilege DynamoDB actions
- CloudWatch: log groups per function, metric filters for errors

## Frontend Color System

```css
--navy:   #142B45
--slate:  #426585
--orange: #F59E42
--bg:     #F5F7FA
--surface:#FFFFFF
--success:#16A34A
--warning:#D97706
--danger: #DC2626
--text:   #172B4D
--muted:  #64748B
```
