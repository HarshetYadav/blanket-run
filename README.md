# Blanket Run 🧣

> **From surplus warmth to the people who need it.**

A serverless, AWS-powered winter relief logistics platform connecting donation centers, shelters, and volunteers to coordinate the collection and delivery of winter essentials in real time.

Built for the **Amazon Web Services × WeMakeDevs Winter Hacks 2026** hackathon.

---

## Problem Statement

During winter, shelters face shortages of blankets, jackets, and warm clothing. Donation centers have surplus. The gap isn't availability — it's coordination. Current workflows rely on WhatsApp groups, phone calls, and manual spreadsheets, causing missed matches, over-allocation, and untracked deliveries.

Blanket Run solves this with a centralized, role-based, serverless logistics platform.

---

## Architecture

```mermaid
flowchart LR
    User --> Frontend[React + TypeScript\nAWS Amplify Hosting]
    Frontend --> APIGW[Amazon API Gateway\nREST API + Cognito Auth]
    APIGW --> Lambda[AWS Lambda\nPython 3.12]
    Lambda --> DynamoDB[(Amazon DynamoDB\nOn-demand, 7 tables)]
    Cognito[Amazon Cognito\nUser Pools] --> APIGW
    Lambda --> CloudWatch[Amazon CloudWatch\nStructured Logs]
```

---

## AWS Services — Why Each One

| Service | Why it's here |
|---------|---------------|
| **AWS Lambda** | Scales to zero between uses; no idle cost; each function is single-responsibility |
| **Amazon API Gateway** | REST API with built-in throttling, Cognito JWT authorizer, CORS management |
| **Amazon DynamoDB** | `TransactWriteItems` enables atomic inventory reservation — the core race-condition prevention mechanism |
| **Amazon Cognito** | Role-based JWT authentication without managing an auth server |
| **AWS Amplify Hosting** | Frontend deployment with CI/CD from git, HTTPS by default |
| **Amazon CloudWatch** | Structured logs and metric-based alerting per Lambda function |

---

## Key Engineering Features

### 1. Atomic Inventory Allocation (DynamoDB Transactions)

When an admin approves a match, a single `TransactWriteItems` call:
1. Decrements `availableQuantity` on the donation — conditioned on `availableQuantity >= qty`
2. Increments `allocatedQuantity` on the request — conditioned on `allocatedQuantity + qty <= requestedQuantity`
3. Creates the allocation record — conditioned on `attribute_not_exists(allocationId)` (idempotency)
4. Creates the delivery task

If two admins attempt simultaneous allocation against the same 100-item donation, only one succeeds. The other receives HTTP 409: *"Inventory has changed. Please refresh and try again."*

### 2. Explainable Smart Matching

Scoring formula: `(Urgency × 40) + (Category × 30) + (Location × 20) + (Quantity × 10)`

Every match shows:
- Urgency score (Critical=40, High=30, Medium=20, Low=10)
- Category compatibility (exact match only)
- Location score (same city=20, Haversine <10 km=18, <50 km=14, different region=4)
- Quantity coverage score (fully covers need=10, partial coverage proportional)

The algorithm is deterministic — the same inputs always produce the same score.

### 3. Concurrency-Safe Volunteer Claiming

Task claiming uses a conditional write:
```
ConditionExpression: status = 'AVAILABLE' AND version = :expected_version
```
If two volunteers click "Claim" simultaneously, only one succeeds. The other sees: *"This task was already claimed by another volunteer."*

### 4. Role-Based Access Control

Roles: `admin`, `donation_center`, `shelter`, `volunteer`

- Role is embedded in the Cognito JWT claim `custom:role` — never trusted from the frontend
- Each Lambda handler calls `require_role()` before any write operation
- Donation centers can only see their own organization's inventory
- Volunteers can only update status on deliveries they own

---

## Database Design

| Table | Partition Key | Key GSIs |
|-------|---------------|----------|
| Donations | `donationId` | `orgDonationsIndex` (org + date), `categoryCityIndex` |
| Requests | `requestId` | `shelterRequestsIndex`, `urgencyIndex` |
| Allocations | `allocationId` | `donationAllocationsIndex`, `requestAllocationsIndex` |
| Deliveries | `deliveryId` | `volunteerDeliveriesIndex`, `statusDeliveriesIndex` |
| Organizations | `organizationId` | `typeIndex` |
| Users | `userId` | — |
| Activity | `activityId` | `entityActivityIndex` |

**Quantity invariant:** `availableQuantity + reservedQuantity + deliveredQuantity = totalQuantity` always.

---

## Local Setup

### Frontend

```bash
cd frontend
cp .env.example .env.local
# Edit .env.local: set VITE_DEMO_MODE=true
npm install
npm run dev
# Open http://localhost:5173
```

### Backend tests

```bash
cd backend
uv run python -m pytest tests/unit/ -v
```

No AWS credentials needed for unit tests — the matching engine tests run without any AWS dependency, and concurrency tests use `moto` (mocked DynamoDB).

---

## AWS Deployment

### Prerequisites
- AWS CLI configured (`aws configure` or `aws login --profile default`)
- AWS SAM CLI installed
- Python 3.12

### Deploy backend

```bash
cd backend
sam build
sam deploy --guided
# Follow prompts, note the ApiUrl output
```

### Deploy frontend

```bash
cd frontend
# Set VITE_API_URL to the ApiUrl from sam deploy
# Set VITE_DEMO_MODE=false
npm run build
# Deploy dist/ to AWS Amplify Hosting via the console or:
aws amplify create-app --name blanket-run
```

### Environment variables for Lambda

Set via SAM parameters or AWS console:
- `DEMO_MODE=false` (production)
- `CORS_ORIGIN=https://your-amplify-url.amplifyapp.com`

---

## Demo Instructions

1. Open `http://localhost:5173`
2. Click **Explore Demo** → Select **Administrator**
3. View the dashboard — see KPIs, urgent requests, and active deliveries
4. Navigate to **Smart Matching** — view scored donation-request pairs with reasons
5. Click **Approve Allocation** on any match — watch inventory update and a delivery task appear
6. Switch role to **Volunteer** — claim the new delivery task
7. Advance through Pickup → In Transit → Delivered
8. Switch role to **Shelter** — confirm receipt
9. Return to dashboard — see updated metrics

The **Reset Demo Data** button in the demo banner restores all seed data for a fresh run.

---

## Testing

```bash
# Unit tests (no AWS needed)
cd backend && uv run python -m pytest tests/unit/test_matching.py -v

# Concurrency tests (requires moto)
uv run python -m pytest tests/unit/test_concurrency.py -v

# Frontend build check
cd frontend && npm run build
```

**18 unit tests** covering:
- Matching eligibility (6 tests)
- Score calculation (7 tests)
- Urgency prioritization (2 tests)
- Haversine distance (3 tests)
- Concurrent allocation safety
- Idempotency key deduplication
- Concurrent volunteer claim

---

## Cost Considerations

This project uses:
- **Lambda**: ~$0 for hackathon traffic (1M free invocations/month)
- **API Gateway**: ~$3.50/million requests
- **DynamoDB**: On-demand billing — $0 for hackathon traffic (25 GB free storage)
- **Amplify Hosting**: Free tier covers basic hosting

Estimated monthly cost for demo/low traffic: **under $1**. Avoid leaving the stack running indefinitely.

### Cleanup

```bash
cd backend
sam delete --stack-name blanket-run
```

---

## Limitations

- Demo mode uses an in-memory JavaScript store, not real DynamoDB. All data resets on page reload unless explicitly persisted.
- Production Cognito flow is defined in SAM but not fully wired to the demo frontend (intentional — demo shouldn't require an AWS account to judge).
- Matching preview endpoint returns top 20 matches; pagination not implemented for the hackathon scope.
- No file upload for delivery proof images (S3 integration planned but not implemented).

---

## Future Improvements

- EventBridge events for async shelter notification on new allocations
- SNS push notifications for volunteer task claims
- S3 delivery proof photo upload
- Route optimization using real road distance APIs
- Mobile-first PWA with offline support
- Bulk donation CSV import for large organizations
