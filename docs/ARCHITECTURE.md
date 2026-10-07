# TAYO System Architecture Specification

**System Version:** 3.0.0  
**Phase:** B1/B2 — Backend Architecture & Intelligence Foundation  
**Classification:** Enterprise Multi-Tenant AI Platform  

---

## 1. Master System Architecture Diagram

```mermaid
flowchart TD
    User([User / Applicant / Operator])
    Frontend([TAYO Web Frontend - Next.js])
    APIGateway[FastAPI Gateway / Reverse Proxy]
    Tracing[Request Tracing & Auth Middleware]

    subgraph CoreBackend [TAYO Intelligence Backend]
        Orchestrator[Agent 0: TAYO Master Orchestrator]

        subgraph Managers [Hierarchical Agent Managers]
            ProfileMgr[Profile Manager]
            DiscoveryMgr[Discovery Manager]
            ResearchMgr[Research & Verification Manager]
            MatchingMgr[Matching & Decision Manager]
            ActionMgr[Action & Outreach Manager]
        end

        subgraph Specialists [Specialist Agents]
            IngestAgent[Portfolio & Resume Ingestion]
            SkillsAgent[Skills & Evidence Normalizer]
            ScraperAgent[Source Adapters & Normalizers]
            LabResearchAgent[Laboratory & PI Dossier Agent]
            VerifyAgent[Fact Verification Agent]
            FitEngine[Explainable Matching Engine]
            GapAgent[Gap Analysis Agent]
            PlanAgent[Tactical Action Planner]
            DraftAgent[Outreach Draft Agent - Human Gated]
        end

        subgraph Subsystems [Core Execution Subsystems]
            AIRouter[AI Router & Fallback Selector]
            ModelRegistry[(Model Registry)]
            CostGuard[Cost Tracker & AI Kill Switch]
            PromptMgr[Prompt Template Manager]
            EventBus[Internal Event Bus]
        end
    end

    subgraph ExternalInfra [External Infrastructure & Services]
        BedrockRuntime[Amazon Bedrock Runtime eu-north-1]
        PostgreSQL[(PostgreSQL 15 Multi-Tenant DB)]
        OfficialSources[Official University / Lab Portals]
        N8NScheduler[n8n Workflow Scheduler]
    end

    %% Flow connections
    User -->|Interacts| Frontend
    Frontend -->|REST APIs| APIGateway
    APIGateway --> Tracing
    Tracing --> Orchestrator
    N8NScheduler -.->|Cron Webhooks| APIGateway

    Orchestrator --> ProfileMgr
    Orchestrator --> DiscoveryMgr
    Orchestrator --> ResearchMgr
    Orchestrator --> MatchingMgr
    Orchestrator --> ActionMgr

    ProfileMgr --> IngestAgent & SkillsAgent
    DiscoveryMgr --> ScraperAgent
    ResearchMgr --> LabResearchAgent & VerifyAgent
    MatchingMgr --> FitEngine & GapAgent
    ActionMgr --> PlanAgent & DraftAgent

    Specialists --> AIRouter
    AIRouter --> CostGuard
    CostGuard --> ModelRegistry
    CostGuard --> BedrockRuntime
    AIRouter -.->|Zero-Cost Testing| MockProvider[Mock AI Provider]

    ScraperAgent & LabResearchAgent & VerifyAgent -->|HTTP Grounding| OfficialSources
    Specialists -->|Read/Write Evidence| PostgreSQL
    Orchestrator -->|Audit Trail & Events| PostgreSQL
    CostGuard -->|Record Token Usages| PostgreSQL
    DraftAgent -->|Stores Draft| PostgreSQL

    %% Human in the loop gate
    PostgreSQL -->|Draft Pending Review| Frontend
    User -->|Manual Approval / Modification| Frontend
    Frontend -->|Approve Outreach| APIGateway
```

---

## 2. Platform Paradigm

TAYO operates on a strict, auditable intelligence pipeline:
$$\text{PROFILE} \to \text{UNDERSTAND} \to \text{DISCOVER} \to \text{RESEARCH} \to \text{VERIFY} \to \text{MATCH} \to \text{PLAN} \to \text{ACT}$$

### Principles:
1. **Fact Grounding:** No claim exists without a citation (`source_url`, `retrieved_at`, `domain`, `confidence`, `raw_excerpt`).
2. **Explainable Matching:** Every score is decomposed into 7 distinct dimensions (research, skill, eligibility, location, funding, timing, experience) with explicit "Why this matched" and "Why this did not match".
3. **Mandatory Human Approval:** Automatic emailing is strictly disabled in this phase. Outreach drafts require manual review.
4. **Limited Capital AI Management:** Amazon Bedrock credits are managed as limited capital. The system incorporates hard daily/monthly budgets and an immediate circuit-breaker `AI_KILL_SWITCH`.
5. **Provider Agnostic:** All agents interface with `AIRouter` and `AIProvider` abstractions. Underlying model implementations (Bedrock, Anthropic, OpenAI, Local, Mock) can be swapped without modifying agent business logic.

---

## 3. Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **API Framework** | FastAPI 0.141+ | Async REST APIs, dependency injection, OpenAPI documentation |
| **Runtime Language** | Python 3.11+ / 3.13 | High-performance async runtime |
| **Relational Database** | PostgreSQL 15 | System of Record, multi-tenant persistence |
| **ORM & Migrations** | SQLAlchemy 2.0 & Alembic | Data modeling, transactional isolation, safe schema evolution |
| **Validation** | Pydantic v2 | Strict schema validation for API and AI inputs/outputs |
| **AI Gateway** | Amazon Bedrock (`eu-north-1`) | Claude 3.5 Sonnet, Claude 3 Haiku, Amazon Nova, Titan Embeddings |
| **Containerization** | Docker & Docker Compose | Multi-container topology (postgres, api, n8n) |
| **External Scheduler** | n8n Orchestrator | Webhook triggers and cron schedules (not business logic) |
| **Testing & Quality** | pytest, pytest-asyncio, ruff, mypy | Static analysis, strict typing, and zero-cost mock test coverage |
