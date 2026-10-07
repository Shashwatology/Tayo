# TAYO — V15 REALITY AUDIT
**Directive:** Turn MVP_READY into a Controlled Real-World Beta System  
**Version:** V15.0  
**Priority:** P0 / P1  
**Audit Date:** 2026-10-07  
**Operational Status:** Grounded Fact-Checking & Reality Baseline  

---

## 1. Executive Summary

This reality audit reconciles the actual filesystem, database, endpoints, services, and containers against historical documentation (`TAYO_MASTER.md`, `TAYO_PENDING_TASKS.md`, `TAYO_V14_PRODUCTIZATION_REPORT.md`). 

Every observation below is verified against executing code—no assumed states or synthetic claims.

---

## 2. Component Health & Execution Matrix

| Component | Implemented | Configured | Reachable | Smoke Tested | Current Status | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **FastAPI Backend Core** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | 42 HTTP endpoints, 13 APIRouters, request tracing |
| **Authentication Subsystem** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | PBKDF2 hashing, JWT access tokens, tenant isolation |
| **Profile Intelligence & CV** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | PDF ingestion, Gemini 3.5 Flash Lite extraction |
| **Opportunity Engine** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | 22 live opportunities, sources, requirement models |
| **Matching & Evidence** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Multidimensional fit breakdown (skill, research, eligibility) |
| **Gap Analysis & Action Plans** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Grounded missing elements, roadmap step status toggles |
| **Outreach & Human Approval**| **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Evidence-anchored drafts, inline edit, `AUTO_SEND=false` |
| **Google Gemini AI** | **YES** | **YES** | **YES** | **PASS** | **LIVE / PRIMARY** | `gemini-3.5-flash-lite`, ~850ms latency |
| **Groq LPU AI** | **YES** | **YES** | **YES** | **PASS** | **LIVE / FAST-EXTRACT** | `qwen/qwen3.8-27b`, ~420ms latency |
| **OpenRouter AI** | **YES** | **YES** | **YES** | **PASS** | **LIVE / FALLBACK** | Free tier fallback gateway |
| **Local Ollama AI** | YES | NO | NO | N/A | **NOT_CONFIGURED** | Daemon not running; cleanly disabled |
| **AWS Bedrock AI** | YES | NO | NO | N/A | **BLOCKED** | Implementation preserved; optional future |
| **Tavily Search** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Real-time web research |
| **Exa Neural Search** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Semantic & embeddings query discovery |
| **Firecrawl Scraper** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Deep markdown scraping & structure extraction |
| **OpenAlex Bibliometrics** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Scholarly graph & author publication metadata |
| **Resend Transactional Email** | **YES** | **YES** | **YES** | **PASS** | **LIVE / HEALTHY** | Transactional notifications (`AUTO_SEND=false`) |
| **USAJOBS Integration** | YES | NO | N/A | N/A | **DEFERRED** | Preserved, `NOT_CONFIGURED` |
| **Brevo Email Fallback** | YES | NO | N/A | N/A | **DEFERRED** | Preserved, `NOT_CONFIGURED` |
| **PostHog Product Analytics** | YES | NO | N/A | N/A | **DEFERRED** | Preserved, `NOT_CONFIGURED` |
| **SQLite Database** | **YES** | **YES** | **YES** | **PASS** | **LIVE / OPERATIONAL**| 44 tables, 14 users, 25 matches, SQLite local |
| **PostgreSQL Staging** | YES | YES | NO | N/A | **DOCKER_BLOCKED** | Docker daemon stopped on Windows host |
| **n8n Workflow Engine** | YES | YES | NO | N/A | **DOCKER_BLOCKED** | Docker daemon stopped on Windows host |
| **Next.js Frontend (`tayo-web`)**| **YES** | **YES** | **YES** | **PASS** | **LIVE / COMPILED** | 8 compiled routes, `tsc --noEmit` clean |

---

## 3. Stale Documentation & Historical Gaps Discovered

During audit against `docs/TAYO_MASTER.md` and related docs:
1. **Frontend Isolation**: Earlier master docs claimed the Next.js frontend was completely disconnected from backend endpoints with no authentication. **Reality:** Fully connected via `src/lib/api.ts` and `src/lib/auth-context.tsx` with `/login`, `/signup`, `/onboarding`, `/dashboard`, `/opportunities`, `/opportunities/[id]`, and `/outreach`.
2. **Endpoint Inventory**: Earlier master docs cited 25 endpoints. **Reality:** 42 active HTTP operations across 13 routers.
3. **AI Models**: Older docs cited `gemini-2.0-flash` and `llama-3.1-8b-instant`. **Reality:** Google deprecated 2.0-flash (HTTP 404), Groq decommissioned 8b-instant. Code now uses `gemini-3.5-flash-lite` and `qwen/qwen3.8-27b`.
4. **Docker Status**: Older tasks described Docker as "ready to start". **Reality:** The Docker Desktop GUI/daemon is stopped on the host (`DOCKER_BLOCKED`). Local SQLite continues to serve as the active persistence layer.
5. **Deferred Services**: USAJOBS, Brevo, and PostHog are implemented in code but must remain `NOT_CONFIGURED` to prevent scope explosion.

---

## 4. Current Database State (Physical Counts)

The local SQLite database (`autocoldmailer/data/autocoldmailer.db`) contains:
- `users`: 14 rows (authentic user `user_shashwat_upadhyay` + test accounts)
- `organizations`: 14 rows
- `profiles`: 13 rows
- `profile_documents`: 24 rows
- `skills`: 53 rows
- `projects`: 13 rows
- `publications`: 16 rows
- `opportunities`: 22 rows
- `opportunity_sources`: 26 rows
- `opportunity_evidence`: 42 rows
- `matches`: 25 rows
- `gap_analyses`: 24 rows
- `action_plans`: 24 rows
- `outreach_drafts`: 13 rows
- `outreach_approvals`: 10 rows
- `integration_usage`: 38 rows
- `email_delivery_events`: 4 rows

---

## 5. V15 Execution Strategy

1. **Docker / Staging**: Provide complete compose file with backend, frontend, postgres, n8n, and record `DOCKER_BLOCKED` while daemon is down.
2. **Postgres Migration**: Verify Alembic scripts against SQLite and ensure clean Postgres DDL syntax.
3. **Backend Hardening**: Add request IDs, timeout policies, structured logging, safe error formats, and distinct `/api/v1/health`, `/api/v1/readiness`, `/api/v1/liveness` endpoints.
4. **Opportunity Discovery Reliability & Background Automation**: Add fallback resilience between Tavily/Exa/OpenAlex and background automated discovery passes for approved sources (Stanford AI Lab).
5. **AI Multi-Provider Benchmark**: Execute a live benchmark across Gemini 3.5 Flash Lite, Groq Qwen 3.8-27b, and OpenRouter using standardized candidate fixtures.
6. **Local Event Analytics & Beta Feedback**: Implement local product event logger and a lightweight feedback endpoint (`/api/v1/feedback`) for the 10-user cohort.
7. **Privacy, Governance & Security Regression**: Document data flows and verify cross-tenant boundaries, SSRF prevention, and `AUTO_SEND=false`.
