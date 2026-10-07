# TAYO n8n Workflow Integration Specification

**Document Version:** 1.0.0  
**Phase:** B1/B2 Architecture Preparation  

---

## 1. Architectural Boundary Principle

**n8n is the Scheduler and External Orchestrator, NOT the AI Brain.**

- **TAYO Backend owns:**
  - AI reasoning and prompt execution
  - Data modeling and multi-tenant security
  - Fact verification and truth grounding
  - Cost tracking, budgets, and kill switch
  - Audit logging and human approval gates
- **n8n owns:**
  - Scheduled cron triggers (e.g. nightly opportunity crawl)
  - Webhook delivery and external notifications
  - Long-running pipeline triggers
  - User notification dispatch upon approval events

---

## 2. Prepared Webhook & Event Contracts

The backend exposes internal endpoints and consumes discrete workflow triggers:

| Event / Webhook | Trigger Mechanism | Target Backend Action |
| :--- | :--- | :--- |
| `DAILY_DISCOVERY_TRIGGER` | n8n Cron (Daily 02:00 UTC) | Invokes `DiscoveryManagerAgent` to query active source adapters |
| `PROFILE_REFRESH_TRIGGER` | User Document Upload | Triggers `ProfileManagerAgent` pipeline |
| `RESEARCH_JOB_TRIGGER` | New Verified Opportunity | Queues `OpportunityResearchAgent` dossier creation |
| `VERIFICATION_AUDIT_TRIGGER` | Stale Opportunity (>14 days) | Queues `VerificationAgent` to re-check deadlines and links |
| `APPROVAL_REQUIRED_EVENT` | Outreach Draft Ready | Emits webhook to n8n to send notification to user dashboard |
| `APPROVAL_GRANTED_EVENT` | Human Operator Approves | Triggers downstream action execution |
