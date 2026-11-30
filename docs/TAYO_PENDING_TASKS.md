# TAYO PENDING TASKS & MASTER ROADMAP
**Canonical Engineering Task Manifest & Backlog**  
*Master Engineering Directive V12.0 — Free-First Multi-Provider AI Activation*  
*Last Updated: 2026-10-06*

---

## 1. Task Prioritization Structure

All engineering and product initiatives are rigorously grouped into 5 strict priority classes:
- **P0 — Blockers / Required**: Immediate requirements for live inference and core user configuration.
- **P1 — High Priority**: Mission-critical product components (Docker infrastructure, UI page integrations).
- **P2 — Important**: Crawler expansion, periodic benchmark execution, automated quality monitoring.
- **P3 — Future**: Multi-channel alerting, outcome learning, automated followups.
- **P4 — Optional / Exploratory**: Advanced visual graph constellations, experimental search adapters.

---

## 2. Priority P0: Blockers & Mandatory Actions

### TASK-P0-01: Free-First Multi-Provider AI Architecture Activation
- **TASK ID**: `TASK-P0-01`
- **TASK**: Remove Bedrock Dependency & Activate Multi-Provider AI Gateway
- **DESCRIPTION**: Activate Google Gemini, Local Ollama, OpenRouter Free, and Groq LPU providers while preserving Bedrock as an optional future provider. Implement dynamic model registry, provider health service, and capability router with strict prohibition against silent MockAI fallback.
- **WHY IT MATTERS**: Enables live, real AI inference today without depending on Amazon Bedrock.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - `GeminiProvider` implemented with official v1beta REST API and structured JSON schemas.
  - `OllamaProvider` implemented with dynamic model discovery and local zero-cost privacy guarantees.
  - `OpenRouterProvider` implemented with 50 req/day quota enforcement.
  - `GroqProvider` implemented with ultra-low latency LPU support and rate limit tracking.
  - `BedrockProvider` preserved without code deletion, marked `OPTIONAL / BLOCKED`.
  - `MockAIProvider` explicitly labeled `MOCK ONLY`, prohibited from masquerading as real AI.
  - `ProviderRegistry` & `ProviderHealthService` implemented.
  - API endpoints `/api/v1/ai/providers`, `/api/v1/ai/status`, `/api/v1/ai/models` mounted in FastAPI.
  - Full test suite passed (71 passed in pytest; ruff and mypy 100% clean).

---

### TASK-P0-02: Real User Resume Discovery & Ingestion
- **TASK ID**: `TASK-P0-02`
- **TASK**: Discover, Ingest, and Ground Authentic Applicant Curriculum Vitae
- **DESCRIPTION**: Perform targeted search on local filesystem for real user resume, verify ownership, ingest through `DocumentParser` -> `PortfolioIngestionAgent` -> `ProfileManager` -> `ProfileEvidence` -> `ProfileQualityAgent`, persist to SQLite, and execute controlled real-user matching test.
- **WHY IT MATTERS**: Grounds intelligence pipeline in authentic user capabilities and evidence rather than synthetic Alice Chen test profile.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - Located the developer's own research resume in `resumes/` (a folder ignored by git; file name and person's name removed).
  - Ingested into SQLite with 7 skills, 3 projects, 6 publications, 5 evidence claims, and 0.91 quality score.
  - Real-user matching, gap analysis, and action planning executed against 3 database opportunities with 0 errors.

---

### TASK-P0-03: Next.js Frontend to FastAPI Backend Typed API Client
- **TASK ID**: `TASK-P0-03`
- **TASK**: Implement Typed API Client in `tayo-web`
- **DESCRIPTION**: Build client library connecting `tayo-web` to FastAPI backend for Auth, Profile, Opportunities, Matches, Action Plans, and AI Status.
- **WHY IT MATTERS**: Enables frontend UI components to query backend models without ad-hoc fetch requests.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - Created `tayo-web/src/lib/api.ts` with typed methods for all core resources.
  - Verified compilation via `npm run build` (Next.js 16 / Turbopack succeeded with 0 errors).

---

### TASK-P0-04: Configure One Free AI Key or Launch Local Ollama
- **TASK ID**: `TASK-P0-04`
- **TASK**: User Credential Provisioning for Live AI Execution
- **DESCRIPTION**: User provided credentials in `.env` for Gemini, Groq, OpenRouter, Tavily, Exa, Firecrawl, OpenAlex, Resend.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**: Keys configured in `autocoldmailer/.env`. Real inference and live search active.

---

### TASK-P0-05: Master External Intelligence & Product Services Integration (V13.0)
- **TASK ID**: `TASK-P0-05`
- **TASK**: Integrate Tavily, Exa, Firecrawl, OpenAlex, USAJOBS, Resend, Brevo, PostHog
- **DESCRIPTION**: Create provider-agnostic external service abstraction (`app/integrations/`), research orchestrator, transactional email router with failover, telemetry tracking, and frontend Integration Hub.
- **WHY IT MATTERS**: Expands TAYO discovery across real-time web, neural embeddings, scholarly graphs, deep markdown scraping, and reliable transactional notifications.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - `app/integrations/` architecture implemented with typed interfaces, health probes, SSRF security, telemetry, and registry.
  - Tavily, Exa, Firecrawl, OpenAlex, Resend smoke-tested and live verified.
  - USAJOBS, Brevo, PostHog implemented with unit tests and graceful fallback when unconfigured.
  - ResearchOrchestrator implemented with deterministic intent routing and candidate deduplication.
  - HumanApprovalGate and EmailRouter enforced (`AUTO_SEND=false`).
  - Next.js Integration Hub section created in `tayo-web` and verified with `npm run build`.
  - Backend test suite passing 87/87 tests; mypy 91 files clean; ruff 100% clean.
  - Master E2E pipeline verified end-to-end with authentic profile and live external APIs.

### TASK-P0-06: V14 Real MVP Productization & Live User Journey
- **TASK ID**: `TASK-P0-06`
- **TASK**: Complete End-to-End User Journey Productization (Zero Mocks, Real AI, Live Data)
- **DESCRIPTION**: Productize existing services into a real, coherent, user-usable MVP. Support signup, login, CV upload, Gemini AI profile synthesis, multi-source opportunity discovery (Tavily/Exa/Firecrawl/OpenAlex), match fit & evidence breakdown, grounded gap analysis, action plans with completion toggle, evidence-anchored outreach drafts, inline editing, and mandatory Human Approval Gate (`AUTO_SEND=false`).
- **WHY IT MATTERS**: Transforms TAYO from a backend/framework prototype into a live, functioning student software product.
- **CURRENT STATUS**: **DONE (VERIFIED — MVP_READY)**
- **COMPLETION DETAILS**:
  - Implemented backend REST routers for matches (`/api/v1/matches`), outreach (`/api/v1/outreach`), interactive discovery (`/api/v1/opportunities/discover-interactive`), and command center (`/api/v1/dashboard`).
  - Implemented frontend pages in `tayo-web`: `/login`, `/signup`, `/onboarding`, `/dashboard`, `/opportunities`, `/opportunities/[id]`, `/outreach`.
  - Implemented typed API client (`src/lib/api.ts`) and persistent session provider (`src/lib/auth-context.tsx`).
  - Audited live AI: configured active Google Gemini `gemini-3.5-flash-lite` and Groq `qwen/qwen3.8-27b`.
  - All 15 stages of the real user journey passed end-to-end with 0 mocks (`scripts/verify_v14_e2e_journey.py`).
  - Pytest passing 87/87 tests; Next.js 16 / Turbopack build passing with 0 errors.

### TASK-P0-07: V15 Production Hardening, Staging Deployment & Beta Readiness
- **TASK ID**: `TASK-P0-07`
- **TASK**: Production Hardening, Staging Verification, Failure Injection, and 10-User Beta Readiness
- **DESCRIPTION**: Hardened backend error handling, correlation request IDs, health/liveness/readiness probes, idempotent human approvals, local product event analytics, beta feedback mechanism, failure injection test suite, security test suite, and atomic backup/restore verification.
- **WHY IT MATTERS**: Transforms MVP into a controlled, hardened, observable platform ready for 10 authentic beta users.
- **CURRENT STATUS**: **DONE (VERIFIED — V15_BETA_READY)**
- **COMPLETION DETAILS**:
  - Implemented `app/discovery/scheduler.py`, `app/analytics/local_tracker.py`, and `app/routers/v1_feedback.py`.
  - Mounted `/healthz`, `/livez`, `/readyz` in FastAPI.
  - Multi-provider AI benchmark suite executed with 100% validity (`docs/TAYO_V15_AI_BENCHMARK_REPORT.md`).
  - Failure injection and security suites passed (`tests/test_v15_failure_injection.py`, `tests/test_v15_security_and_reliability.py`).
  - Staging Docker container files prepared (`autocoldmailer/docker-compose.yml`, `tayo-web/Dockerfile`).

---

### TASK-P0-08: V16 JWT Session Hardening & Refresh Token Rotation
- **TASK ID**: `TASK-P0-08`
- **TASK**: Implement Short-Lived Access Tokens, Secure Refresh Tokens, Token Rotation, and Replay Revocation
- **DESCRIPTION**: Add `RefreshToken` entity with SHA-256 hash storage, unique `family_id` lineage tracking, expiration, revocation, and automated 401 client refresh interceptor in Next.js frontend.
- **WHY IT MATTERS**: Guarantees secure, persistent user sessions without forcing students to log in again repeatedly while strictly preventing token reuse / replay attacks.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - Implemented `RefreshToken` table in `app/models.py`.
  - Implemented token rotation and family replay attack mitigation in `app/security.py` and `app/routers/v1_auth.py`.
  - Created automatic 401 session retry interceptor in `tayo-web/src/lib/api.ts`.
  - Added dedicated test suite `tests/test_v16_jwt_refresh.py` (6/6 passed).

---

### TASK-P0-09: V16 Real Outcome Tracking & Local Analytics
- **TASK ID**: `TASK-P0-09`
- **TASK**: Implement Structured, Non-Inferred Outcome Tracking (`APPLIED`, `INTERVIEW`, `OFFER`, `REJECTED`, `NO_REPLY`)
- **DESCRIPTION**: Add `ApplicationOutcome` model and REST endpoints (`POST /api/v1/outcomes`, `GET /api/v1/outcomes`) without AI inference or fabricated progress.
- **WHY IT MATTERS**: Captures authentic real-world impact and student application progress without synthesizing fake conversion metrics.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - Added `ApplicationOutcome` model to `app/models.py`.
  - Created `app/routers/v1_outcomes.py` and mounted in FastAPI.
  - Linked to local event tracker `outcome_recorded`.

---

### TASK-P0-10: V16 Zero-PII Beta Admin Observability
- **TASK ID**: `TASK-P0-10`
- **TASK**: Internal Aggregate Observability Endpoint for Beta Health
- **DESCRIPTION**: Build `GET /api/v1/dashboard/admin/beta-summary` returning aggregate funnel and feedback counts with strictly 0 PII, 0 secrets, and 0 resume excerpts.
- **WHY IT MATTERS**: Allows system operators to monitor beta health and funnel progression without violating user confidentiality.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**:
  - Implemented `get_admin_beta_summary()` in `app/routers/v1_dashboard.py`.
  - Verified zero PII exposure and tenant boundary preservation.

---

### TASK-P0-11: V16 Real Beta Cohort Recruitment & Onboarding
- **TASK ID**: `TASK-P0-11`
- **TASK**: Onboard First 10 Authentic Student Beta Users
- **DESCRIPTION**: Recruit 10 real undergraduate/graduate students in CS/AI, distribute onboarding protocol, guide through CV ingestion, opportunity discovery, evidence inspection, and gather survey feedback.
- **WHY IT MATTERS**: Core objective of Directive V16 — proving whether real students understand, trust, and return to TAYO.
- **CURRENT STATUS**: **IN_PROGRESS (Operator Guide Ready; REAL_BETA_USERS = 0)**
- **COMPLETION DETAILS**:
  - Authored comprehensive protocol `docs/TAYO_BETA_OPERATOR_GUIDE.md`.
  - Authored 10-question evaluation instrument `docs/TAYO_BETA_SURVEY.md`.
  - Awaiting operator recruiting and distributing sign-up invitations to students.

---

## 3. Priority P1: High Priority (Infrastructure & UI Pages)

### TASK-P1-01: Docker Desktop Startup for PostgreSQL & n8n
- **TASK ID**: `TASK-P1-01`
- **TASK**: Launch Docker Desktop Daemon and Start PostgreSQL / n8n Containers
- **DESCRIPTION**: Docker CLI is installed (v29.2.1), but the background Docker Desktop engine daemon is stopped. Once started by the user, run `docker-compose up -d postgres n8n api web`.
- **CURRENT STATUS**: BLOCKED (`DOCKER_BLOCKED` — Awaiting user launching Docker Desktop application).
- **FALLBACK**: Local SQLite (`autocoldmailer.db`) fully operational with 44 verified tables and zero data corruption.

### TASK-P1-02: Connect Next.js UI Pages to Typed API Client
- **TASK ID**: `TASK-P1-02`
- **TASK**: Integrate `api.ts` into Onboarding, Opportunities, and AI Status Pages
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**: Integrated `api.ts` across `/onboarding`, `/opportunities`, `/opportunities/[id]`, `/dashboard`, and `/outreach` with persistent authentication and error handling.

---

## 4. Priority P2: Important (Crawlers & Automated Quality)

### TASK-P2-01: Live Opportunity Crawler Automation
- **TASK ID**: `TASK-P2-01`
- **TASK**: Schedule automated discovery passes across Stanford, NSF, and target university portals via APScheduler.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**: Implemented `app/discovery/scheduler.py` with APScheduler; mounted `/api/v1/opportunities/scheduler/status` and `/api/v1/opportunities/scheduler/run-now` endpoints in FastAPI.

### TASK-P2-02: Multi-Provider Quality Benchmark Suite
- **TASK ID**: `TASK-P2-02`
- **TASK**: Benchmark Gemini vs Groq vs OpenRouter vs Ollama on standard profile extraction fixtures.
- **CURRENT STATUS**: **DONE (VERIFIED)**
- **COMPLETION DETAILS**: Executed `scripts/run_v15_ai_benchmark.py` against live APIs. Produced `docs/TAYO_V15_AI_BENCHMARK_REPORT.md` (100% JSON schema conformance).

---

## 5. Priority P3 & P4: Future & Exploratory (DEFERRED)

### TASK-P3-01: Multi-Channel Outreach Approval Alerts
- **TASK ID**: `TASK-P3-01`
- **TASK**: Slack / Webhook notification dispatch when new high-fit matches require human signoff.
- **CURRENT STATUS**: DEFERRED (Preserved for future phase).

### TASK-P3-02: Resend Custom Domain DNS Configuration
- **TASK ID**: `TASK-P3-02`
- **TASK**: Configure and verify custom DNS records in Resend dashboard.
- **CURRENT STATUS**: USER_ACTION_REQUIRED (`docs/TAYO_RESEND_DOMAIN_SETUP.md`).

### TASK-P4-01: Visual Opportunity Constellation Explorer
- **TASK ID**: `TASK-P4-01`
- **TASK**: 3D interactive force-directed graph connecting candidate skills to lab clusters.
- **CURRENT STATUS**: DEFERRED (Preserved for future phase).

