# TAYO V16 — SYSTEM BASELINE AUDIT
**Canonical Architectural and Runtime State Verification**  
*Master Engineering Directive V16.0 — Real Beta Validation, PMF Instrumentation & Product Learning*  
*Execution Date: 2026-10-07*  
*Source of Truth: Physical Repository Filesystem, Live SQLite Database, and Tested REST Routers*

---

## 1. Executive Baseline

TAYO entered V16 from the certified **`V15_BETA_READY`** milestone.
All 15 stages of the authentic student user journey were verified with zero mocks against live external APIs (Gemini 3.5 Flash Lite, Groq Qwen 3.8-27b, Tavily, Firecrawl, and OpenAlex).

This document establishes the verified operational baseline at the start of V16.

---

## 2. Infrastructure State

| Infrastructure Component | Verified Configuration | Runtime Health | Operational State |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | Python 3.13.7 virtualenv (`autocoldmailer/.venv`) | 100% Passing (96 tests) | **ACTIVE** |
| **API Framework** | FastAPI 0.141.1, Uvicorn | 51 active HTTP endpoints | **ACTIVE** |
| **Frontend Framework** | Next.js 16.3.8 (React 19, Turbopack) | Clean build (`npm run build`) | **ACTIVE** |
| **Database (Dev/Local)** | SQLite 3 (`data/autocoldmailer.db`) | 44 tables, 100% integrity | **ACTIVE** |
| **Docker Desktop Host** | Windows Client CLI v29.2.1 | Engine daemon stopped | **DOCKER_BLOCKED** |
| **PostgreSQL Staging** | Container defined in `docker-compose.yml` | Staging DDL validated | **AWAITING DOCKER** |
| **n8n Automation Engine** | Container defined in `docker-compose.yml` | Container offline | **AWAITING DOCKER** |

> [!IMPORTANT]
> Because the host Docker Desktop engine is currently stopped, the system continues to run and test reliably in native local virtualenv mode with SQLite. Docker container bring-up is documented as `DOCKER_BLOCKED` and is not a blocker for beta validation.

---

## 3. External Intelligence & Service Providers

| Provider | Category | Auth Method | Configuration | Live Health | Operational Role |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **Google Gemini** | LLM Synthesis | `GEMINI_API_KEY` | `gemini-3.5-flash-lite` | 200 OK | Primary Reasoning & Synthesis |
| **Groq LPU** | Fast LLM | `GROQ_API_KEY` | `qwen/qwen3.8-27b` | 200 OK | Fast Extraction & Screening |
| **OpenRouter** | Gateway Fallback | `OPENROUTER_API_KEY` | `deepseek-r1-0528:free` | 200 OK | Quota-Limited Fallback (50/day) |
| **Tavily** | Live Web Search | `TAVILY_API_KEY` | Direct REST API | 200 OK | Real-time Web Search |
| **Exa** | Neural Embeddings | `EXA_API_KEY` | Direct REST API | 200 OK | Semantic Match Discovery |
| **Firecrawl** | Deep Scraping | `FIRECRAWL_API_KEY` | Direct REST API | 200 OK | Lab & Opportunity Scrape |
| **OpenAlex** | Scholarly Graph | Public REST API | Direct REST API | 200 OK | Academic Paper & Citation Verification |
| **Resend** | Transactional Mail | `RESEND_API_KEY` | Direct REST API | 200 OK | System Alerts (`AUTO_SEND=false`) |
| **Brevo** | Secondary Email | Code Preserved | `NOT_CONFIGURED` | N/A | Deferred |
| **USAJOBS** | Federal Positions | Code Preserved | `NOT_CONFIGURED` | N/A | Deferred |
| **PostHog** | Product Analytics | Code Preserved | `NOT_CONFIGURED` | N/A | Deferred (Local tracker active) |

---

## 4. Database State (`data/autocoldmailer.db`)

Physical inspection of the local SQLite database verifies:
- **Total Relational Tables**: 44
- **Users**: 27 (1 authentic developer account `shashwatology.s@gmail.com`, 1 seed test fixture `alice.chen@stanford.edu`, 25 automated E2E test runs)
- **Profiles**: 14
- **Opportunities**: 22 authentic opportunities discovered and persisted
- **Matches**: 31 calculated match fit records
- **Action Plans**: 30 concrete action plans with milestone steps
- **Outreach Drafts**: 25 generated drafts with provenance anchors
- **Audit Logs**: 8 security and approval logs
- **Feedback Logs**: 4 local feedback entries in `data/events.jsonl`

---

## 5. Verified Route Inventory (51 HTTP Operations)

- **Authentication**: `POST /api/v1/auth/signup`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Health & Probes**: `GET /healthz`, `GET /livez`, `GET /readyz`, `GET /api/v1/health`, `GET /api/v1/health/liveness`, `GET /api/v1/health/readiness`
- **Profile**: `GET /api/v1/profile/me`, `POST /api/v1/profile/documents/upload`, `POST /api/v1/profile/projects`, etc.
- **Opportunities**: `GET /api/v1/opportunities`, `GET /api/v1/opportunities/{id}`, `POST /api/v1/opportunities/discover-interactive`, `GET /api/v1/opportunities/scheduler/status`, `POST /api/v1/opportunities/scheduler/run-now`
- **Matches**: `POST /api/v1/matches/calculate`, `GET /api/v1/matches/{id}/gaps`, `GET /api/v1/matches/{id}/action-plan`, `PATCH /api/v1/action-plans/{id}`
- **Outreach**: `POST /api/v1/outreach/drafts/generate`, `PATCH /api/v1/outreach/drafts/{id}`, `POST /api/v1/outreach/drafts/{id}/approve` (`AUTO_SEND=false` enforced)
- **Dashboard**: `GET /api/v1/dashboard/summary`
- **Feedback**: `POST /api/v1/feedback`, `GET /api/v1/feedback`

---

## 6. Frontend Route Inventory (`tayo-web`)

- `/` (Landing page)
- `/login` (PBKDF2 session authentication)
- `/signup` (Student registration)
- `/onboarding` (Drag-and-drop CV upload and ingestion)
- `/dashboard` (Command Center with opportunity counters and actions)
- `/opportunities` (Multi-source discovery radar)
- `/opportunities/[id]` (Evidence breakdown and fit score)
- `/outreach` (Outreach workspace, inline editor, human approval modal)
- `/_not-found` (404 handler)

---

## 7. Current Known Blockers & Limitations

1. **Docker Host Daemon**: Stopped on host Windows environment (`DOCKER_BLOCKED`).
2. **Resend Custom Sending Domain**: Unregistered in DNS; sandbox mode delivers only to account email (`RESEND_DOMAIN_PENDING`).
3. **External Beta Cohort Size**: Exactly `0` external beta students onboarded (`REAL_BETA_USERS = 0`). Only 1 authentic developer account exists.
4. **Session Expiry**: Access tokens expire after 24 hours without silent rotation (addressed in Phase 2).

---

## 8. Current Beta Capabilities

TAYO currently allows a real student to:
1. Create a secure account with PBKDF2 password hashing.
2. Upload their authentic CV/resume (PDF).
3. Experience automated profile extraction grounded in evidence claims.
4. Discover real, fresh academic and research laboratory opportunities across 4 search sources.
5. Inspect exact cited evidence backing match scores.
6. Review grounded gaps and execute prioritized action plans.
7. Draft personalized faculty outreach anchored to lab publications.
8. Retain full human authority: cold outreach is never auto-sent.
9. Submit structured feedback on confusing, inaccurate, or useful recommendations.
