# TAYO — V15 CANONICAL SYSTEM BASELINE
**Directive:** Master System Architecture & Operational Truth Snapshot  
**Version:** V15.0  
**Date:** 2026-10-07  

---

## 1. System Taxonomy & Current Architecture

```
                  +----------------------------------------------+
                  |         TAYO NEXT.JS 16 FRONTEND (tayo-web)   |
                  | /login /signup /onboarding /dashboard        |
                  | /opportunities /opportunities/[id] /outreach |
                  +-----------------------+----------------------+
                                          |
                         REST API (JWT Authenticated)
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                        TAYO FASTAPI CORE (autocoldmailer)                         |
|                                                                                   |
|  [Auth & Security]         [Profile Engine]          [Opportunity Radar]          |
|  - PBKDF2 Password Hash    - PDF Document Parser     - ResearchOrchestrator       |
|  - JWT Bearer Tokens       - Gemini 3.5 Synthesis    - Tavily + Exa + OpenAlex    |
|  - Tenant Isolation        - Skill/Publication Graph - Firecrawl Deep Extraction  |
|                                                                                   |
|  [Decision Engine]         [Outreach Workspace]      [Infrastructure & Health]    |
|  - Multidimensional Match  - Tone-Guided Generator   - Request Tracing (UUIDv4)   |
|  - Grounded Gap Analysis   - Inline Draft Editing    - Latency Recording          |
|  - Action Plan Milestones  - HumanApprovalGate       - Rate Limit Telemetry       |
|                            - AUTO_SEND=false Lock    - 42 HTTP Operations         |
+-----------------------------------------------------------------------------------+
                                          |
                    +---------------------+---------------------+
                    |                                           |
                    v                                           v
     +------------------------------+            +------------------------------+
     |     PERSISTENCE LAYER        |            |   AI & INTEGRATION ROUTERS   |
     | - SQLite Local (44 tables)   |            | - Gemini 3.5 Flash Lite      |
     | - Staging Postgres (Ready)   |            | - Groq Qwen 3.8-27b          |
     | - Alembic Schema Migrations  |            | - OpenRouter Free Gateway    |
     |                              |            | - Resend Transactional Email |
     +------------------------------+            +------------------------------+
```

---

## 2. Status Classification: Clear Segmentation

### CURRENT (LIVE & OPERATIONAL)
- **FastAPI Application**: 42 endpoints, 13 routers, CORS, request tracing middleware.
- **SQLite Database**: Local file `data/autocoldmailer.db`, 44 physical tables, 14 users.
- **Frontend Web App**: Next.js 16.3.8 (Turbopack), typed `api.ts`, 8 compiled routes.
- **Live AI Subsystem**: Google Gemini (`gemini-3.5-flash-lite`), Groq (`qwen/qwen3.8-27b`), OpenRouter.
- **Live External Search/Scrape**: Tavily Search, Exa Neural Search, Firecrawl Scraper, OpenAlex Bibliometrics.
- **Transactional Email**: Resend client for product alerts (`AUTO_SEND=false` permanently enforced).
- **Safety Gate**: `HumanApprovalGate` requiring candidate explicit sign-off; no automatic emails.

### DEFERRED (IMPLEMENTED BUT SAFELY NOT_CONFIGURED)
- **USAJOBS Integration**: Implemented in `app/integrations/jobs/usajobs.py`, marked `NOT_CONFIGURED`.
- **Brevo Email Provider**: Implemented in `app/integrations/email/brevo.py`, marked `NOT_CONFIGURED`.
- **PostHog Analytics**: Implemented in `app/integrations/analytics/posthog.py`, marked `NOT_CONFIGURED`.
- **AWS Bedrock Provider**: Implemented in `app/ai/bedrock.py`, marked `BLOCKED`.
- **Local Ollama Provider**: Implemented in `app/ai/ollama.py`, marked `NOT_CONFIGURED` (daemon stopped).

### BLOCKED (AWAITING ENVIRONMENT / USER)
- **Docker Host Daemon**: Windows host Docker Desktop daemon is currently stopped (`DOCKER_BLOCKED`).
- **PostgreSQL / n8n Containers**: Dependent on Docker daemon startup. Local SQLite handles all database workloads seamlessly.
- **Custom Domain DNS**: Custom domain for Resend awaiting user DNS configuration (`USER_ACTION_REQUIRED`).

### PLANNED (V15 BETA ROADMAP)
- Background automated discovery passes for Stanford AI Lab & NSF.
- AI benchmark suite comparing Gemini vs Groq vs OpenRouter on standard fixtures.
- Local product event recording engine (`docs/TAYO_PRODUCT_EVENT_SPEC.md`).
- Lightweight beta feedback capture (`/api/v1/feedback`).
- 10-user real student UAT protocol.
