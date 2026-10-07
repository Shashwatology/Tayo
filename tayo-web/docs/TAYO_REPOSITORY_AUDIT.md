# TAYO Repository Audit

## Current Structure
The project is currently split into two main directories:
1. `autocoldmailer/` - The legacy backend foundation.
2. `tayo-web/` - The new TAYO Next.js frontend (Phase 0).

## Backend Foundation (`autocoldmailer/`)
*   **Framework:** FastAPI (Python)
*   **Database:** PostgreSQL / SQLite
*   **Orchestration:** n8n (via docker-compose)
*   **Deployment:** Docker, docker-compose, and shell scripts in `deploy/`.
*   **Modules Present:** `discovery`, `email`, `followups`, `personalization`, `replies`, `research`, `resumes`, `scheduler`, `verification`.

## Technical Debt & Migration Risks
*   **Legacy Branding:** The `autocoldmailer` directory name and internal references need to be abstracted or renamed to `tayo-core` or similar eventually. 
*   **Business Logic in n8n:** We must ensure n8n strictly acts as a routing/orchestration bus and not the brain. The brain (Agent logic) must live in FastAPI.
*   **Database Models:** Needs to be updated to support the TAYO tenant-isolation model and the 6-layer agent architecture.
*   **Auth Migration:** Currently lacks Firebase Auth integration. Backend will need a token verification middleware.

## Recommended Next Actions (Backend)
1. Rename/Refactor `autocoldmailer` to `tayo-backend`.
2. Implement Firebase Admin SDK for token verification.
3. Scaffold the SQLAlchemy models for TAYO entities (Users, Opportunities, AgentRuns).
