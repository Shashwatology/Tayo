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

---

## 3. Priority P1: High Priority (Infrastructure & UI Pages)

### TASK-P1-01: Docker Desktop Startup for PostgreSQL & n8n
- **TASK ID**: `TASK-P1-01`
- **TASK**: Launch Docker Desktop Daemon and Start PostgreSQL / n8n Containers
- **DESCRIPTION**: Docker CLI is installed (v29.2.1), but the background Docker Desktop engine daemon is stopped. Once started, run `docker-compose up -d postgres n8n`.
- **CURRENT STATUS**: BLOCKED (Awaiting user starting Docker Desktop app).
- **FALLBACK**: Local SQLite (`autocoldmailer.db`) currently active and handling all database operations.

### TASK-P1-02: Connect Next.js UI Pages to Typed API Client
- **TASK ID**: `TASK-P1-02`
- **TASK**: Integrate `api.ts` into Onboarding, Opportunities, and AI Status Pages
- **CURRENT STATUS**: READY FOR IMPLEMENTATION (API client library in place).

---

## 4. Priority P2: Important (Crawlers & Automated Quality)

### TASK-P2-01: Live Opportunity Crawler Automation
- **TASK ID**: `TASK-P2-01`
- **TASK**: Schedule automated discovery passes across Stanford, NSF, and target university portals via APScheduler.
- **CURRENT STATUS**: READY.

### TASK-P2-02: Multi-Provider Quality Benchmark Suite
- **TASK ID**: `TASK-P2-02`
- **TASK**: Benchmark Gemini vs Groq vs OpenRouter vs Ollama on standard profile extraction fixtures.
- **CURRENT STATUS**: READY.

---

## 5. Priority P3 & P4: Future & Exploratory

### TASK-P3-01: Multi-Channel Outreach Approval Alerts
- **TASK ID**: `TASK-P3-01`
- **TASK**: Slack / Webhook notification dispatch when new high-fit matches require human signoff.

### TASK-P4-01: Visual Opportunity Constellation Explorer
- **TASK ID**: `TASK-P4-01`
- **TASK**: 3D interactive force-directed graph connecting candidate skills to lab clusters.
