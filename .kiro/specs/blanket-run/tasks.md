# Blanket Run — Tasks

## Phase 1: Project Foundation
- [x] Create Kiro spec files (requirements, design, tasks)
- [ ] Initialize frontend (Vite + React + TypeScript + Tailwind)
- [ ] Configure design tokens, global styles, fonts
- [ ] Create application shell (layout, sidebar, top nav)
- [ ] Set up React Router routes
- [ ] Create demo auth context and DemoBanner
- [ ] Initialize backend structure (Python, SAM template)
- [ ] Define DynamoDB table schemas and GSIs in SAM template
- [ ] Create common backend utilities (responses, exceptions, logging, auth)

## Phase 2: Core Data Layer
- [ ] DynamoDB repositories (donations, requests, deliveries, activity)
- [ ] Demo seed data (seed.py with 5 orgs, 6 shelters, 8 volunteers, 20 donations, 15 requests, 10 deliveries)
- [ ] Local demo adapter (serves seeded data via local JSON, same API contracts)

## Phase 3: Core Workflow — Backend
- [ ] Donations handler + service (CRUD, inventory validation)
- [ ] Requests handler + service (CRUD, cancellation guard)
- [ ] Matching service (scoring algorithm, eligibility filter, reasons)
- [ ] Allocation service (TransactWriteItems, idempotency, 409 handling)
- [ ] Deliveries handler + service (claim with conditional write, status transitions)
- [ ] Dashboard handler (aggregations, impact metrics)
- [ ] Activity repository + handler

## Phase 4: Core Workflow — Frontend
- [ ] Landing page (hero, impact stats, how it works, features, tech, footer)
- [ ] Login page (Cognito + demo role cards)
- [ ] Inventory page (table, filters, Add Donation modal, detail page)
- [ ] Requests page (cards/table, filters, Create Request modal, detail page)
- [ ] Smart Matching page (match cards with score + reasons, approve action)
- [ ] Deliveries board (list view, claim, status update actions, detail page)
- [ ] API client and TanStack Query hooks for all resources

## Phase 5: Role Dashboards
- [ ] Admin dashboard (KPIs, charts, urgent requests panel, activity feed, active deliveries)
- [ ] Volunteer dashboard (available tasks, my deliveries, stats)
- [ ] Donation center dashboard (inventory summary, allocations, pickups)
- [ ] Shelter dashboard (requests, incoming deliveries, fulfillment progress)
- [ ] Impact analytics page (charts, metrics, community impact)
- [ ] Activity log page

## Phase 6: AWS Integration
- [ ] SAM template.yaml (all Lambda functions, DynamoDB tables, API Gateway, IAM, CloudWatch)
- [ ] Cognito User Pool + App Client in SAM template
- [ ] API Gateway Cognito authorizer
- [ ] Frontend Amplify config (amplify.yml)
- [ ] Environment variable documentation (.env.example)

## Phase 7: Testing
- [ ] Backend unit tests (matching algorithm, inventory validation, status transitions, auth)
- [ ] Integration tests (donation CRUD, request CRUD, allocation, delivery workflow)
- [ ] Concurrency tests (concurrent allocation, concurrent volunteer claim)
- [ ] Frontend component tests (forms, role nav, loading/empty/error states)

## Phase 8: Polish and Documentation
- [ ] Guided demo feature (step-by-step demo overlay)
- [ ] Demo reset endpoint (demo environments only)
- [ ] README.md (full documentation per spec section 28)
- [ ] Architecture diagram (Mermaid)
- [ ] Deployment instructions
- [ ] Final consistency check (no dead links, no placeholder buttons, quantity invariants)
