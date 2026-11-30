# TAYO Backend API Reference

**Document Version:** 1.0.0  
**Base URL:** `http://localhost:8000`  
**OpenAPI Interactive Docs:** `http://localhost:8000/docs` (development only; off on a hosted service unless `TAYO_ENABLE_API_DOCS=true`)  

---

## 0. Access

- Every route needs `Authorization: Bearer <access token>`, except the health probes below and `POST /api/v1/auth/signup`, `/login`, `/refresh`, `/logout`. Without a valid token the answer is `401`.
- The user is always the one named by the token. A `user_id` or `organization_id` in the query or the body is not read.
- A row that belongs to another user (a match, an action plan step, an outreach draft, a private opportunity) answers `404`.
- Operator routes need an account with the role `ADMIN`; other accounts get `403`.
- Routes that start paid work answer `429` once the caller's limit is reached.

The full rules and the route lists are in `SECURITY.md`, section 3, and `COST_CONTROL.md`, section 4.

---

## 1. System & Health Endpoints

### `GET /api/v1/health`
Public. Probes API runtime, PostgreSQL database reachability, and AI Gateway readiness. Reports states only: no error text and no spend figures.
- **Response `200 OK`:**
```json
{
  "status": "healthy",
  "timestamp": "2026-10-04T16:21:26.255611",
  "version": "3.0.0",
  "services": {
    "api": { "status": "operational" },
    "database": { "status": "connected" },
    "ai_gateway": {
      "active_provider": "bedrock",
      "status": "healthy",
      "kill_switch_active": false,
      "is_throttled": false
    },
    "cost_controls": {
      "status": "within_budget"
    }
  }
}
```

### `GET /health` (Legacy)
Public. Lightweight database probe for Docker Compose healthcheck.
- **Response `200 OK`:**
```json
{
  "status": "healthy",
  "database": "connected"
}
```

---

## 2. Agent Management Endpoints

### `GET /api/v1/agents/status`
Needs a session token. Returns the status, capabilities, and hierarchical configuration of all 9 agents in the TAYO organization.
- **Response `200 OK`:**
```json
{
  "orchestrator_status": "OPERATIONAL",
  "active_runs_count": 0,
  "registered_agents": [
    {
      "name": "TAYOOrchestrator",
      "role": "Master Workflow Supervisor & Resource Allocator",
      "status": "READY",
      "capabilities": ["execution_planning", "agent_delegation", "budget_enforcement"],
      "model_requirement": "REASONING"
    },
    {
      "name": "ProfileManagerAgent",
      "role": "Candidate Profile & Evidence Ingestion",
      "status": "READY",
      "capabilities": ["resume_parsing", "skills_extraction", "evidence_normalization"],
      "model_requirement": "EXTRACTION"
    },
    {
      "name": "DiscoveryManagerAgent",
      "role": "Multi-Source Opportunity Discovery & Deduplication",
      "status": "READY",
      "capabilities": ["source_adaptation", "normalization", "deduplication"],
      "model_requirement": "FAST"
    },
    {
      "name": "OpportunityResearchAgent",
      "role": "Laboratory & PI Deep Fact Synthesis",
      "status": "READY",
      "capabilities": ["lab_synthesis", "publication_indexing", "conflict_detection"],
      "model_requirement": "RESEARCH"
    },
    {
      "name": "VerificationAgent",
      "role": "Fact-checking & Official Source Verification",
      "status": "READY",
      "capabilities": ["deadline_verification", "eligibility_audit", "funding_verification"],
      "model_requirement": "FAST"
    },
    {
      "name": "MatchingEngineAgent",
      "role": "Multi-Dimensional Explainable Fit Calculator",
      "status": "READY",
      "capabilities": ["research_fit", "skill_fit", "eligibility_scoring"],
      "model_requirement": "REASONING"
    },
    {
      "name": "GapAnalysisAgent",
      "role": "Candidate Deficiencies & Actionable Bridging Planner",
      "status": "READY",
      "capabilities": ["missing_skills_audit", "prerequisite_mapping"],
      "model_requirement": "REASONING"
    },
    {
      "name": "ActionPlannerAgent",
      "role": "Tactical Next-Steps Recommender",
      "status": "READY",
      "capabilities": ["action_prioritization", "reasoning_generation"],
      "model_requirement": "FAST"
    },
    {
      "name": "OutreachDraftAgent",
      "role": "Evidence-Grounded Correspondence Generator (Human-Gated)",
      "status": "READY",
      "capabilities": ["professor_outreach", "personalization_scoring", "factuality_checking"],
      "model_requirement": "REASONING"
    }
  ],
  "system_time": "2026-10-04T16:21:26.273000"
}
```

---

## 3. Cost & Telemetry Endpoints

### `GET /api/v1/usage/status`
Operator accounts only. Returns real-time token metrics, daily spend, and budget limits.
- **Response `200 OK`:**
```json
{
  "daily_spend_usd": 0.0,
  "monthly_spend_usd": 0.0,
  "max_daily_cost_usd": 10.0,
  "max_monthly_cost_usd": 100.0,
  "is_throttled": false,
  "kill_switch_active": false,
  "total_tokens_consumed_today": 0,
  "total_inference_requests_today": 0,
  "active_provider": "bedrock"
}
```

---

## 4. Operational Dashboard & Legacy Endpoints

### `GET /`
Operator accounts only. Renders operational Jinja2 status dashboard (`dashboard.html`).

### `GET /api/dashboard/stats`
Operator accounts only. Legacy counts endpoint for backward compatibility.
- **Response `200 OK`:**
```json
{
  "contacts_count": 0,
  "opportunities_count": 0,
  "queue_count": 0
}
```
