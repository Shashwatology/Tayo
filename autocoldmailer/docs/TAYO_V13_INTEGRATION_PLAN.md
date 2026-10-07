# TAYO V13.0 Master External Intelligence & Product Services Integration Plan
**Directive: IMPLEMENT ALL — Architecture, Abstractions, Routing & Governance**  
**Version**: V13.0  
**Date**: 2026-10-06  
**Status**: APPROVED & IN EXECUTION  

---

## 1. Existing Integration Architecture & Inventory

### Current System Assets
1. **AI Subsystem (`app/ai/`)**:
   - `AIProvider` base contract, `ProviderRegistry`, `ProviderHealthService`, `AIRouter`, and `CostTracker`.
   - Multi-provider support active: Google Gemini, Groq LPU, OpenRouter, local Ollama, Bedrock (blocked/optional), MockAI (test-only).
2. **Sources & Crawling (`app/sources/`)**:
   - `SourceAdapter` base contract with strict SSRF validation (`validate_safe_url`, forbidden IP blocks, private DNS restrictions), exponential backoff, content size caps (5MB), and `SourceRegistry`.
   - Concrete adapters: `UniversityLabAdapter` (Stanford SAIL) and `FellowshipPortalAdapter` (NSF REU).
3. **Database Schema (`app/models.py`)**:
   - Multi-tenant model: `organizations`, `users`, `profiles`, `opportunities`, `opportunity_sources`, `opportunity_evidence`, `matches`, `action_plans`, `outreach_drafts`, `outreach_approvals`, `email_queue`, `ai_usage`.
4. **Agent Runtime (`app/agents/`)**:
   - `AgentBase`, `AgentRegistry`, `MatchingEngineAgent`, `GapAnalysisAgent`, `ActionPlannerAgent`, `ProfileManagerAgent`, etc.
5. **Frontend Client (`tayo-web/src/lib/api.ts`)**:
   - Next.js typed client querying FastAPI backend on `http://localhost:8000`.

---

## 2. Reuse Points

1. **SSRF Guard**: Reuse `validate_safe_url` from `app.sources.base` across Firecrawl and all URL ingestion adapters.
2. **Opportunity Candidate Schema**: Reuse `OpportunityCandidate` and `CandidateEvidence` from `app.agents.opportunity.schemas` for consistent database ingestion.
3. **Health Observability Model**: Align integration health models with `ProviderStatusInfo` and `SourceHealth` patterns.
4. **Cost & Usage Telemetry**: Extend telemetry tracking from `app.ai.cost_tracker` patterns to `IntegrationUsage` tracking.
5. **Human Approval Gate**: Maintain mandatory human approval gate; keep `AUTO_SEND=false`.

---

## 3. New Modules Specification (`app/integrations/`)

```
app/integrations/
├── __init__.py
├── base.py                   # IntegrationProvider base class, lifecycle, credentials, health contract
├── registry.py               # Central IntegrationRegistry managing all external services
├── health.py                 # Non-intrusive health checks and readiness monitoring
├── telemetry.py              # Usage, quota tracking, latency, error categorization
├── exceptions.py             # IntegrationError, ProviderAuthError, RateLimitError, ProviderUnavailableError
├── search/
│   ├── __init__.py
│   ├── base.py               # SearchProvider interface (search, people, company, research)
│   ├── tavily.py             # Tavily Search, Extract, and Crawl adapter
│   └── exa.py                # Exa neural search, people, company, scholarly adapter
├── scraping/
│   ├── __init__.py
│   ├── base.py               # ScrapingProvider interface (scrape, map, crawl, extract)
│   └── firecrawl.py          # Firecrawl clean markdown & structured extraction adapter (with SSRF guard)
├── academic/
│   ├── __init__.py
│   ├── base.py               # AcademicProvider interface (works, authors, institutions)
│   └── openalex.py           # OpenAlex bibliometric & research trajectory adapter
├── jobs/
│   ├── __init__.py
│   ├── base.py               # JobProvider interface (search, filter, normalize)
│   └── usajobs.py            # USAJOBS official REST API adapter
├── email/
│   ├── __init__.py
│   ├── base.py               # EmailProvider interface (send_transactional, templates)
│   ├── resend.py             # Resend primary transactional email adapter
│   ├── brevo.py              # Brevo secondary failover email adapter
│   └── router.py             # EmailRouter with failover, idempotency & AUTO_SEND=false gate
└── analytics/
    ├── __init__.py
    ├── base.py               # AnalyticsProvider interface (capture, identify, safe properties)
    └── posthog.py            # PostHog product analytics adapter (server-side, zero secret leaks)
```

---

## 4. API Dependencies

No heavy unneeded third-party SDKs required; all services will leverage standard, robust, async `httpx` with:
- Connection pooling and keep-alive
- Strict timeout configuration (10.0s – 30.0s)
- Exponential backoff retry logic on 429/5xx status codes
- Canonical JSON and Pydantic serialization
- Masking of authentication tokens in all loggers and diagnostics

---

## 5. Database Changes

Add tables for integration telemetry and email failover events in `app/models.py`:
1. `integration_usage`: Tracks provider name, service category, endpoint, units/credits consumed, latency, HTTP status code, and cost estimate.
2. `email_delivery_events`: Tracks transactional email execution IDs, primary/fallback attempts, provider message IDs, status, and audit timestamps.

Alembic migration will be created and validated for local SQLite (`autocoldmailer.db`).

---

## 6. Frontend Changes (`tayo-web`)

1. Update `src/lib/api.ts` with integration management methods:
   - `getIntegrationsHealth()`
   - `listIntegrationProviders()`
   - `getIntegrationUsage()`
2. Add an **Integrations & Intelligence Hub** component in the UI:
   - Real-time provider health badges (Tavily, Exa, Firecrawl, OpenAlex, USAJobs, Resend, Brevo, PostHog)
   - Cost modes and quota indicators
   - Latency monitor
   - Opportunity source badges in Opportunity Radar
3. Ensure zero credentials or API keys exist in frontend code or bundle.

---

## 7. Security Implications & Guardrails

1. **Secret Storage**: All keys strictly stored in `.env` (gitignored). Never logged or exposed via API.
2. **SSRF Hardening**: All candidate URLs discovered by Tavily, Exa, or user input undergo DNS resolution and RFC 1918 / cloud metadata verification before Firecrawl or local scraping.
3. **Outreach Safety**: `AUTO_SEND=false` is enforced at the router layer. Transactional emails are restricted to system alerts; external cold outreach requires human signoff.
4. **Data Privacy**: PostHog telemetry enforces a strict sanitize filter: no resumes, passwords, private email text, or PII.

---

## 8. Test Plan

1. **Unit Tests**:
   - Each adapter tested with mock responses for: Success, 401 Auth Error, 429 Rate Limit, 500 Server Error, and Malformed Payload.
2. **Routing & Failover Tests**:
   - Search routing (Intent -> Tavily/Exa/OpenAlex/USAJobs).
   - Email routing (Resend Primary -> Brevo Secondary -> Controlled Failure).
3. **Live Smoke Tests**:
   - Dedicated scripts under `scripts/smoke_test_*.py` for each real provider with live key verification and latency reporting.
4. **End-to-End Acceptance**:
   - Full pipeline from real user profile -> external discovery -> Firecrawl enrichment -> normalization -> matching.

---

## 9. Acceptance Criteria

- [x] Phase 0 architectural plan documented.
- [ ] Phase 1–10: All 8 provider adapters implemented with typed contracts and error isolation.
- [ ] Phase 11: Unified SourceRegistry extended to support all 5 discovery/scraping providers.
- [ ] Phase 12–13: Deterministic research intent routing and deduplication in place.
- [ ] Phase 14: Database telemetry tables migrated.
- [ ] Phase 15: Safe `/api/v1/integrations/*` FastAPI endpoints mounted and tested.
- [ ] Phase 16: `tayo-web` typed client and UI integration status updated.
- [ ] Phase 17: `.env.example` updated with clean documentation.
- [ ] Phase 18–19: Pytest suite and live smoke test scripts executed with real output logged.
- [ ] Phase 20–24: Security audit passed, final documentation and master manifests updated.
