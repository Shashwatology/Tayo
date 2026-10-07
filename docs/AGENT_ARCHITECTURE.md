# TAYO Agent Architecture Specification

**Document Version:** 1.0.0  
**Phase:** B1/B2 Intelligence Runtime  

---

## 1. The Hierarchical Agent Organization

TAYO rejects flat, disconnected "chat agents" in favor of an organized, supervised hierarchy:

```
                 AGENT 0 — TAYO ORCHESTRATOR
                              │
          ┌───────────────────┼───────────────────┐
          │                   │                   │
   PROFILE MANAGER    DISCOVERY MANAGER     ACTION MANAGER
          │                   │                   │
   ┌──────┴──────┐     ┌──────┴──────┐     ┌──────┴──────┐
Ingestion     Skills  Adapters  Research  Matching    Outreach
 Agent        Agent    Agent     Agent     & Gap       (Human
                                           Planner     Gated)
```

### 1.1 Agent 0 — TAYO Master Orchestrator
- **Role:** Master Planner, Delegator, Supervisor.
- **Responsibilities:** Evaluates workflow goals, constructs execution plans, allocates model resources based on task complexity, monitors step transitions, halts failed/unsafe workflows, and aggregates final deliverables.
- **Execution States:** `QUEUED` $\to$ `PLANNING` $\to$ `RUNNING` $\to$ `WAITING` $\to$ `NEEDS_REVIEW` $\to$ `COMPLETED` / `FAILED` / `CANCELLED`.

### 1.2 Core Agent Groups
1. **Profile Intelligence (Group A):**
   - *Portfolio Ingestion Agent:* Ingests PDFs, DOCX, CVs, GitHub repositories, and personal portfolios.
   - *Skills Extraction Agent:* Extracts demonstrated competencies and grounds each skill in exact document quotes.
   - *Evidence Normalization Agent:* Standardizes terminology (e.g. PyTorch, PyTorch Lightning $\to$ `pytorch`).
2. **Opportunity Intelligence (Group B):**
   - *Discovery Manager:* Coordinates source adapters across official university portals, research lab announcements, and government grant registries.
   - *Deduplication & Classification Agent:* Normalizes messy web pages into structured `Opportunity` attributes and removes duplicate announcements.
3. **Research & Verification (Group C):**
   - *Opportunity Research Agent:* Deep-dives into lab publications, PI profiles, ongoing grant initiatives, and team compositions.
   - *Fact Verification Agent:* Cross-references critical attributes (deadline, eligibility, citizenship requirements, funding) against official documentation. Assigns statuses: `VERIFIED`, `PARTIALLY_VERIFIED`, `UNVERIFIED`, `CONTRADICTED`, `EXPIRED`.
4. **Matching & Decision Engine (Group D):**
   - *Matching Engine Agent:* Calculates multi-dimensional alignment across Research Fit, Skill Fit, Eligibility, Location, Funding, Timing, and Experience.
   - *Gap Analysis Agent:* Identifies user deficiencies against prerequisites and formulates actionable recommendations.
5. **Action & Outreach (Group E):**
   - *Tactical Action Planner:* Formulates prioritized next actions (`APPLY`, `CONTACT_PI`, `PREPARE_PROJECT`, `WAIT`, `IGNORE`).
   - *Outreach Draft Agent:* Synthesizes personalized correspondence. **Strict Human Gate:** Email dispatch without explicit human approval is impossible.

---

## 2. Reusable BaseAgent Lifecycle Contract

Every agent in TAYO inherits from `BaseAgent` (`app/agents/base.py`) and satisfies the execution lifecycle:

```mermaid
sequenceDiagram
    participant O as Orchestrator
    participant A as Specialist Agent
    participant AI as AI Router & Provider
    participant DB as System DB

    O->>A: run(input_data, workflow_id)
    A->>A: validate_input(input_schema)
    A->>DB: Record AgentRun (status="RUNNING")
    loop Max Retries (Default: 2)
        A->>A: execute(context)
        A->>AI: generate_structured(prompt, output_schema)
        AI-->>A: Structured Validated Output
        A->>A: validate_output(output_schema)
    end
    alt Success
        A->>DB: Update AgentRun (status="COMPLETED", output, latency)
        A-->>O: Validated AgentResult
    else Failure
        A->>DB: Record AgentError & Update AgentRun (status="FAILED")
        A-->>O: Raise Structured Error
    end
```
