# personal_finance_app

## Prerequisites

1.  **Java 17+**
2.  **Docker & Docker Compose**
3.  **AI Receipt Service** (Required for Receipt Scan feature) — the Python service in `apps/receipts/` (Ollama-backed). Configure via `app.receipts.ai.*` in `application.properties`.

## Authentication & Authorization
- Email and password sign-in is handled by the Spring app.
- The backend issues and validates its own JWTs.
- Environments and Categories are anchored to the authenticated user.

## System Workflow
- On first call to `/api/me`, a local `User` record is created (just-in-time) using the token subject as `authId`.
- Workspaces and basic categories are auto-provisioned for new users.


## User Endpoint
- `GET /api/me` triggers JIT provisioning and returns the user profile and available environments.
