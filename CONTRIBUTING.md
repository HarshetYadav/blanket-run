# Contributing to Blanket Run

## Local Setup

### Frontend
```bash
cd frontend
cp .env.example .env.local   # VITE_DEMO_MODE=true is the default
npm install
npm run dev                  # http://localhost:5173
```

### Backend tests
```bash
cd backend
uv run python -m pytest tests/unit/ -v
```

No AWS credentials or running services are needed for local development. The frontend runs entirely against the in-memory demo API.

## Branch Naming

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feat/<short-description>` | `feat/delivery-detail-page` |
| Bug fix | `fix/<short-description>` | `fix/inventory-quantity-invariant` |
| Docs | `docs/<short-description>` | `docs/api-endpoints` |
| Chore | `chore/<short-description>` | `chore/update-dependencies` |

## Commit Style

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add shelter request detail page
fix: prevent negative inventory on concurrent allocation
docs: update README deployment instructions
chore: add samconfig.toml defaults
test: add concurrency tests for volunteer claiming
```

## Pull Requests

1. Branch off `main`.
2. Keep PRs focused — one feature or fix per PR.
3. Run `npm run build` (frontend) and `pytest tests/unit/` (backend) before opening a PR.
4. Describe what the PR changes and why.

## Project Structure

```
Winter Hackthon/
├── frontend/          React + TypeScript + Vite + Tailwind
├── backend/           Python 3.12 + AWS SAM
│   ├── src/
│   │   ├── handlers/  Lambda entry points (one per resource)
│   │   ├── services/  Business logic (matching, allocation, delivery)
│   │   ├── common/    Auth, responses, exceptions, logging, config
│   │   └── models/    Data classes
│   └── tests/
└── README.md
```

## Code Style

**Frontend:** TypeScript strict mode. No `any` types. Use TanStack Query for all API calls. All new pages must have loading, empty, and error states.

**Backend:** Type hints on all functions. Business logic goes in `services/`, not in `handlers/`. Never log phone numbers or email addresses. Use `responses.py` helpers for all Lambda returns.
