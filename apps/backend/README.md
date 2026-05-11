# personal_finance_app

## Prerequisites

1.  **Java 17+**
2.  **Docker & Docker Compose**
3.  **AI Receipt Service** (Required for Receipt Scan feature) — the Python service in `apps/receipts/` (Ollama-backed). Configure via `app.receipts.ai.*` in `application.properties`.

## Authentication & Authorization (Resource Server Mode)
- Authentication is handled by **Supabase Auth**.
- Backend validates JWTs using Supabase OIDC discovery.
- Environments and Categories are anchored to the authenticated user.

## System Workflow
- On first call to `/api/me`, a local `User` record is created (just-in-time) using the Supabase `sub` as `authId`.
- Workspaces and basic categories are auto-provisioned for new users.


## User Endpoint
- `GET /api/me` triggers JIT provisioning and returns the user profile and available environments.
