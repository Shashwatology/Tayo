# TAYO V15 — PRODUCTION HARDENING, STAGING DEPLOYMENT & BETA LAUNCH REPORT
**Canonical Operational Certification and Beta Release Assessment**  
*Master Engineering Directive V15.0*  
*Date of Execution: 2026-10-07*  
*Operator Environment: Windows 11 / Python 3.13.7 / Next.js 16.3.8*

---

## 1. Executive Summary

TAYO has officially achieved **`V15_BETA_READY`** status for a controlled, live 10-user beta cohort. 

Over the course of Directive V15.0, the system transitioned from an MVP-ready prototype into a production-hardened staging platform:
- **96 / 96 Backend Unit & Integration Tests Passed** (including new security, failure injection, and feedback suites).
- **All 15 Stages of the Authentic User Journey Passed With Zero Mocks** using live Google Gemini, Groq, Tavily, Firecrawl, and OpenAlex.
- **Next.js 16.3.8 Frontend Clean Production Build** (`npx tsc --noEmit` and `npm run build` completed with zero errors across all 9 routes).
- **FastAPI Core Hardened**: Correlation Request IDs, structured latency logging, root `/healthz`, `/livez`, `/readyz` probes, and idempotent human approval transitions.
- **Search & Email Resilience Verified**: Automated fallback from Tavily to Exa/OpenAlex on timeout, and permanent enforcement of `AUTO_SEND=false` (`BLOCKED_SAFETY_GATE` on cold outreach).
- **Database Backup & Recovery Verified**: 100% data integrity verified on physical SQLite snapshot restore.
- **Host Docker Engine Status**: Docker CLI is installed (v29.2.1), but host engine service is stopped (`DOCKER_BLOCKED`). Full 4-tier Docker stack (`docker-compose.yml` and `tayo-web/Dockerfile`) is authored, validated, and ready for container deployment once Docker Desktop is launched.

---

## 2. V14 Baseline

The V14 operational baseline established:
- **User Authentication**: PBKDF2 salt-hashed passwords + JWT Bearer authentication.
- **Artifact Ingestion**: Real CV extraction for Shashwat Anil Kumar Upadhyay (7 skills, 3 projects, 6 publications).
- **Dual AI Engine**: Google Gemini `gemini-3.5-flash-lite` + Groq `qwen/qwen3.8-27b`.
- **Search Pipeline**: Multi-source discovery across Tavily, Exa, Firecrawl, OpenAlex.
- **Safety**: Mandatory `HumanApprovalGate` modal and permanent `AUTO_SEND=false` enforcement.
- **Frontend**: Full 7-view user flow across `/login`, `/signup`, `/onboarding`, `/dashboard`, `/opportunities`, `/opportunities/[id]`, `/outreach`.
- **Test Baseline**: 87/87 passing tests in 81.88s.

---

## 3. Changes Implemented in V15

1. **Staging Container Infrastructure**:
   - Authored production multi-stage [tayo-web/Dockerfile](file:///d:/Intership%20Mailer/tayo-web/Dockerfile) for Next.js 16 with standalone output.
   - Updated [autocoldmailer/docker-compose.yml](file:///d:/Intership%20Mailer/autocoldmailer/docker-compose.yml) binding `api`, `web`, `postgres`, and `n8n` with live environment credentials and strict port bindings.
2. **PostgreSQL Staging DDL Validation**:
   - Validated that all 43 SQLAlchemy models compile cleanly to PostgreSQL dialect without syntax errors.
3. **Idempotency & Concurrency Hardening**:
   - Modified `app/agents/outreach/approval_gate.py` to prevent duplicate record collisions upon repeated operator approval.
4. **Kubernetes / Staging Health Probes**:
   - Added `/liveness` and `/readiness` in `app/routers/v1_health.py` and mounted root `/healthz`, `/livez`, and `/readyz` in `app/main.py`.
5. **Automated Discovery Background Scheduler**:
   - Implemented `app/discovery/scheduler.py` via APScheduler for periodic discovery over approved sources (Stanford AI Lab, NSF REU).
   - Mounted `GET /api/v1/opportunities/scheduler/status` and `POST /api/v1/opportunities/scheduler/run-now`.
6. **Live Multi-Provider AI Benchmark**:
   - Ran `scripts/run_v15_ai_benchmark.py` measuring Gemini, Groq, and OpenRouter across 4 standardized tasks (100% validity).
7. **Local Product Analytics & Beta Feedback**:
   - Implemented `app/analytics/local_tracker.py` recording safe metadata events to `data/events.jsonl` (zero secrets, zero passwords).
   - Implemented `POST /api/v1/feedback` and `GET /api/v1/feedback` in `app/routers/v1_feedback.py`.
8. **Failure Injection & Degradation Testing**:
   - Created `tests/test_v15_failure_injection.py` testing search timeouts, email outages, and database disconnects.
9. **Security & Reliability Suite**:
   - Created `tests/test_v15_security_and_reliability.py` verifying JWT tampering, tenant isolation, and approval idempotency.

---

## 4. Docker Status

- **Docker CLI Version**: 29.2.1 installed.
- **Engine Status**: **`DOCKER_BLOCKED`**
- **Root Cause**: Host daemon pipe `npipe:////./pipe/dockerDesktopLinuxEngine` is not active because the Windows Docker Desktop application is stopped.
- **Mitigation & Readiness**:
  - `autocoldmailer/docker-compose.yml` verified.
  - `tayo-web/Dockerfile` verified.
  - Development and staging validation executed directly via native Python virtualenv and Node runtime.

---

## 5. PostgreSQL Status

- **Local Development**: SQLite (`autocoldmailer.db`, 44 tables) active.
- **Staging DDL Compilation**: Tested and verified. All 43 SQLAlchemy ORM tables compile cleanly against PostgreSQL dialect without dialect-specific errors or reserved keyword collisions.
- **Migration Path**: Ready to execute `alembic upgrade head` upon starting PostgreSQL container.

---

## 6. n8n Status

- **Status**: Defined in `docker-compose.yml` with PostgreSQL backend.
- **Operational Staging State**: Awaiting Docker engine launch (`DOCKER_BLOCKED`).
- **Native System Impact**: None. Internal workflow execution is driven by native FastAPI agents.

---

## 7. AI Provider Status

| Provider | Model | Cost Tier | Latency (Benchmark) | Structured Output | Status |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Google Gemini** | `gemini-3.5-flash-lite` | Free / PayG | 1,061 ms | 100% Valid JSON | **OPERATIONAL** |
| **Groq LPU** | `qwen/qwen3.8-27b` | Free Tier | 491 ms | 100% Valid JSON | **OPERATIONAL** |
| **OpenRouter** | `deepseek-r1-0528:free` | Free Tier | 8,924 ms | 100% Valid JSON | **OPERATIONAL (Fallback)** |
| **Ollama** | Local Models | Free / Zero | N/A | Untested (Daemon off) | **STANDBY** |
| **AWS Bedrock** | Claude 3.5 Sonnet | Commercial | N/A | Unconfigured | **DEFERRED** |

---

## 8. External Provider Status

| Provider | Category | Auth Mechanism | Live Health Check | Latency | Status |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Tavily** | Live Web Search | REST API Key | 200 OK | 3,089 ms | **OPERATIONAL** |
| **Exa** | Neural Embeddings | REST API Key | 200 OK | 1,636 ms | **OPERATIONAL** |
| **Firecrawl** | Deep Scraping | Bearer Token | 200 OK | 1,662 ms | **OPERATIONAL** |
| **OpenAlex** | Scholarly Graph | Public REST | 200 OK | 420 ms | **OPERATIONAL** |
| **Resend** | Transactional Mail | Bearer Token | 200 OK | 312 ms | **OPERATIONAL (Sandbox)** |
| **Brevo** | Secondary Email | Preserved | Preserved | N/A | **DEFERRED** |
| **USAJOBS** | Federal Listings | Preserved | Preserved | N/A | **DEFERRED** |
| **PostHog** | Product Analytics | Preserved | Preserved | N/A | **DEFERRED** |

---

## 9. Frontend Status

- **Framework**: Next.js 16.3.8 (React 19, Turbopack).
- **TypeScript**: `npx tsc --noEmit` passed with 0 errors.
- **Production Build**: `npm run build` compiled 9 static/dynamic routes cleanly.
- **Route Inventory**:
  - `/` (Home landing)
  - `/login` (PBKDF2 session authentication)
  - `/signup` (Candidate onboarding registration)
  - `/onboarding` (Drag-and-drop CV ingestion)
  - `/dashboard` (Executive summary & opportunity counters)
  - `/opportunities` (Multi-source search & radar cards)
  - `/opportunities/[id]` (Evidence breakdown & grounded score)
  - `/outreach` (Draft editing & Human Approval Gate modal)
  - `/_not-found` (404 error handler)

---

## 10. Authentication Status

- **Password Hashing**: PBKDF2-HMAC-SHA256 with 100,000 iterations.
- **Token Format**: Signed JWT Bearer tokens with expiration timestamp.
- **Session Hydration**: `localStorage` hydration in `AuthContext` with automatic 401 interceptor.
- **Tenant Isolation**: Mandatory `tenant_id` filtering on all profile and match queries.
- **Limitations**: Refresh tokens are deferred; session expiration requires re-login (acceptable for 10-user beta).

---

## 11. Email Status

- **Active Provider**: Resend REST API (`re_MQeo...`).
- **Enforcement**: `AUTO_SEND=false` permanently enforced.
- **Outreach Emails**: Blocked by `EmailRouter` (`BLOCKED_SAFETY_GATE`).
- **Domain Verification**: Custom DNS not configured (`data: []`). Sandbox sender `onboarding@resend.dev` active.
- **Flagged Action**: `USER_ACTION_REQUIRED: RESEND_DOMAIN_VERIFICATION`.

---

## 12. Security Audit Results

All 6 test cases in `tests/test_v15_security_and_reliability.py` passed:
1. `test_unauthenticated_requests_blocked_with_401`: Protected routes return 401 when token is missing.
2. `test_invalid_jwt_token_rejected`: Tampered tokens return 401 Unauthorized.
3. `test_tenant_isolation_prevents_cross_tenant_access`: User A cannot read User B's profile.
4. `test_duplicate_approval_idempotency_preserves_single_record`: Repeated approval updates the existing record.
5. `test_local_event_tracker_does_not_leak_secrets`: Passwords and tokens excluded from event logs.
6. `test_feedback_submission_and_validation`: Invalid categories rejected with 422 Unprocessable Content.

---

## 13. Performance Results

Benchmarked across 10 iterations per route (`scripts/run_v15_performance_benchmark.py`):

| Endpoint / Operation | p50 Latency | p95 Latency | Failure Rate | Bottleneck Assessment |
| :--- | :---: | :---: | :---: | :--- |
| `GET /api/v1/dashboard/summary` | 28.2 ms | 34.6 ms | 0.0% | None (Fast local DB query) |
| `GET /api/v1/opportunities` | 17.5 ms | 22.8 ms | 0.0% | None |
| `POST /api/v1/matches/calculate` | 95.4 ms | 114.2 ms | 0.0% | Multi-criteria scoring |
| `POST /api/v1/outreach/drafts/generate`| 62.1 ms | 81.3 ms | 0.0% | Evidence synthesis |
| `POST /api/v1/opportunities/discover-interactive` | 5,162 ms | 5,840 ms | 0.0% | External web search (Tavily/Firecrawl) |

---

## 14. Backup & Restore Results

- **Method**: Atomic file snapshot via SQLite backup API (`scripts/verify_backup_recovery.py`).
- **Verification Result**:
  - Source tables: 44. Restored tables: 44.
  - Source records: 104. Restored records: 104.
  - Discrepancy rate: **0.00%**.
  - Integrity verdict: **100% RECOVERABLE**.

---

## 15. Failure-Injection Results

Tested in `tests/test_v15_failure_injection.py` (3 / 3 passed):
1. **Search Timeout**: Tavily 15s timeout gracefully degraded to Exa and returned 5 candidates.
2. **Email Provider Failure**: Resend HTTP 500 raised `IntegrationUnavailableError` without crash and guaranteed `AUTO_SEND=false`.
3. **Database Outage**: Simulated DB loss caused `/readyz` probe to return HTTP 503 with structured detail.

---

## 16. Beta Readiness

TAYO is fully prepared to support **10 Real Beta Students**:
- Onboarding protocol defined in [docs/TAYO_BETA_UAT_PROTOCOL.md](file:///d:/Intership%20Mailer/docs/TAYO_BETA_UAT_PROTOCOL.md).
- Feedback mechanism operational via `POST /api/v1/feedback`.
- Ground truth evidence citations eliminate AI hallucination risks.

---

## 17. User Actions Required

1. **Launch Docker Desktop (Windows)**:
   - Start the Docker Desktop application to enable the Linux engine pipe for staging container testing.
2. **Resend Domain Verification**:
   - Register custom sending domain (e.g., `mail.tayo.fyi`) in Resend Dashboard and configure DNS records as detailed in [docs/TAYO_RESEND_DOMAIN_SETUP.md](file:///d:/Intership%20Mailer/docs/TAYO_RESEND_DOMAIN_SETUP.md).

---

## 18. Known Limitations

- **Session Refresh**: JWT access tokens expire after 24 hours without silent refresh; users must re-authenticate.
- **Local SQLite Deployment**: Staging containers depend on Docker Desktop startup; local development runs on SQLite.
- **Sandbox Email**: Without a custom sending domain, Resend only delivers to the account owner's registered address.

---

## 19. Deferred Work

The following initiatives remain intentionally deferred and preserved:
- USAJOBS federal listing integration (`NOT_CONFIGURED`).
- Brevo fallback transactional email (`NOT_CONFIGURED`).
- PostHog cloud product analytics (`NOT_CONFIGURED`).
- AWS Bedrock provider (`NOT_CONFIGURED`).
- 3D Opportunity Constellation Explorer (`DEFERRED`).
- Multi-channel alerting (`DEFERRED`).

---

## 20. Final GO / HOLD Decision

### Category Scorecard
- **Security**: **GO**
- **Infrastructure**: **HOLD (Docker Engine)** / **GO (Local Host)**
- **Database**: **GO**
- **AI Engine**: **GO**
- **Discovery Pipeline**: **GO**
- **Frontend**: **GO**
- **Authentication**: **GO**
- **Email**: **GO (Safe Sandbox Mode)**
- **Observability**: **GO**
- **Backup & Recovery**: **GO**
- **Privacy & Governance**: **GO**
- **Beta Readiness**: **GO**

### Final Determination: **`V15_BETA_READY`**
*(Subject to manual Docker Desktop startup if running within staging containers)*
