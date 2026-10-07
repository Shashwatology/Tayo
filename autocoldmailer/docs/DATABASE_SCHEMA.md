# TAYO Multi-Tenant PostgreSQL Database Schema Specification

**Document Version:** 1.0.0  
**Phase:** B2 — Enterprise Multi-Tenant Data Foundation  
**System Target:** PostgreSQL 15+ (Production) / SQLite 3 (Test & Offline Verification)  
**ORM:** SQLAlchemy 2.0  
**Migrations:** Alembic  

---

## 1. Architectural Principles

1. **Multi-Tenancy by Design:** Every tenant-bound record contains an `organization_id` or `user_id` foreign key. Indexes are compound on `(organization_id, id)` or `(user_id, id)` to optimize tenant partition lookups and future Row-Level Security (RLS) enforcement.
2. **Fact Grounding & Non-Repudiation:** Opportunities, skills, claims, and requirements are never ungrounded. Each record references an evidence row containing the raw retrieved excerpt, source URL, domain, timestamp, and confidence rating.
3. **Auditability & Observability:** All agent decisions, prompt executions, token expenditures, and human-in-the-loop approvals are immutably logged with correlation IDs (`workflow_id`, `execution_id`, `request_id`).
4. **Zero Silent Degradation:** Incomplete verifications or conflicting data points result in explicit states (`CONFLICT_DETECTED`, `PARTIALLY_VERIFIED`, `CONTRADICTED`), never fabricated truth.
5. **Backwards Compatibility:** Legacy tables (`contacts`, `opportunities`, `email_queue`) are retained, unified, and enriched with optional tenant identifiers.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : contains
    USERS ||--o{ MEMBERSHIPS : holds
    ORGANIZATIONS ||--o{ MEMBERSHIPS : defines
    USERS ||--o{ PROFILES : owns
    PROFILES ||--o{ PROFILE_DOCUMENTS : includes
    PROFILES ||--o{ PROFILE_EVIDENCE : justifies
    PROFILES ||--o{ SKILLS : possesses
    PROFILES ||--o{ PROJECTS : showcases
    PROFILES ||--o{ RESEARCH_INTERESTS : explores
    PROFILES ||--o{ PUBLICATIONS : authored
    PROFILES ||--o{ ACHIEVEMENTS : earned
    PROFILES ||--o{ EDUCATION : attended
    PROFILES ||--o{ EXPERIENCE : worked
    PROFILES ||--o{ PREFERENCES : sets

    ORGANIZATIONS ||--o{ OPPORTUNITIES : tracks
    OPPORTUNITIES ||--o{ OPPORTUNITY_SOURCES : discovered_via
    OPPORTUNITIES ||--o{ OPPORTUNITY_EVIDENCE : substantiated_by
    OPPORTUNITIES ||--o{ CONTACTS : associates
    OPPORTUNITIES ||--o{ REQUIREMENTS : demands
    OPPORTUNITIES ||--o{ FUNDING_INFORMATION : provides
    OPPORTUNITIES ||--o{ RESEARCH_TASKS : investigated_by
    OPPORTUNITIES ||--o{ VERIFICATION_TASKS : verified_by

    PROFILES ||--o{ MATCHES : calculated_for
    OPPORTUNITIES ||--o{ MATCHES : targets
    MATCHES ||--o{ MATCH_EVIDENCE : explains
    MATCHES ||--o{ GAP_ANALYSES : identifies
    MATCHES ||--o{ ACTION_PLANS : suggests

    MATCHES ||--o{ OUTREACH_DRAFTS : prepares
    OUTREACH_DRAFTS ||--o{ OUTREACH_APPROVALS : gates
    OUTREACH_DRAFTS ||--o{ OUTREACH_EVENTS : records
    OUTREACH_DRAFTS ||--o{ FOLLOWUPS : schedules

    USERS ||--o{ AGENT_RUNS : invokes
    AGENT_RUNS ||--o{ AGENT_STEPS : contains
    AGENT_RUNS ||--o{ AGENT_EVENTS : logs
    AGENT_RUNS ||--o{ AGENT_OUTPUTS : produces
    AGENT_RUNS ||--o{ AGENT_ERRORS : traps

    ORGANIZATIONS ||--o{ AI_USAGE : meters
    ORGANIZATIONS ||--o{ BUDGETS : limits
```

---

## 3. Data Dictionary by Subsystem

### 3.1 Tenancy & Identity Subsystem

#### `organizations`
Represents customer organizations, academic research labs, or individual tenancy roots.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Unique organization identifier |
| `name` | String(255) | NOT NULL | Organization name |
| `slug` | String(100) | UNIQUE, INDEX | URL-safe slug |
| `billing_tier` | String(50) | DEFAULT 'FREE' | Tier (FREE, PRO, ENTERPRISE) |
| `created_at` | DateTime | DEFAULT UTC NOW | Record creation timestamp |
| `updated_at` | DateTime | DEFAULT UTC NOW | Record update timestamp |

#### `users`
Authenticated operators and students.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Unique user identifier |
| `email` | String(255) | UNIQUE, INDEX, NOT NULL | Account email |
| `hashed_password` | String(255) | NULLABLE | Argon2/Bcrypt hash (nullable for OAuth) |
| `full_name` | String(255) | NOT NULL | User's full display name |
| `is_active` | Boolean | DEFAULT TRUE | Account state |
| `is_verified` | Boolean | DEFAULT FALSE | Email verification status |
| `created_at` | DateTime | DEFAULT UTC NOW | Registration timestamp |
| `updated_at` | DateTime | DEFAULT UTC NOW | Modification timestamp |

#### `memberships`
Many-to-many relationship connecting users to organizations.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Membership identifier |
| `user_id` | String(36) | FK -> users.id, INDEX | Owning user |
| `organization_id` | String(36) | FK -> organizations.id, INDEX | Owning tenant organization |
| `role` | String(50) | DEFAULT 'MEMBER' | Role: OWNER, ADMIN, MEMBER, VIEWER |
| `created_at` | DateTime | DEFAULT UTC NOW | Creation timestamp |

#### `audit_logs`
Immutable compliance and security activity record.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Audit log entry identifier |
| `organization_id` | String(36) | FK -> organizations.id, INDEX, NULLABLE | Scoped organization |
| `user_id` | String(36) | FK -> users.id, INDEX, NULLABLE | Actor user |
| `action` | String(100) | INDEX, NOT NULL | Action (e.g. USER_LOGIN, RUN_AGENT) |
| `entity_type` | String(100) | INDEX, NOT NULL | Target entity type |
| `entity_id` | String(36) | NULLABLE | Target entity identifier |
| `payload_json` | JSON/Text | NULLABLE | Serialized event payload |
| `ip_address` | String(45) | NULLABLE | Client IP address |
| `created_at` | DateTime | DEFAULT UTC NOW, INDEX | Action timestamp |

---

### 3.2 Profile Intelligence Subsystem

#### `profiles`
The canonical profile hub for each candidate.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Profile identifier |
| `user_id` | String(36) | FK -> users.id, UNIQUE, INDEX | Owning user |
| `organization_id` | String(36) | FK -> organizations.id, INDEX | Owning organization |
| `headline` | String(255) | NULLABLE | Professional summary headline |
| `summary` | Text | NULLABLE | Comprehensive career/research statement |
| `canonical_version` | Integer | DEFAULT 1 | Version counter for profile state |
| `is_complete` | Boolean | DEFAULT FALSE | Readiness for automated matching |
| `created_at` | DateTime | DEFAULT UTC NOW | Creation timestamp |
| `updated_at` | DateTime | DEFAULT UTC NOW | Modification timestamp |

#### `profile_documents`
Ingested raw documents (resumes, CVs, portfolio dumps).
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Document identifier |
| `profile_id` | String(36) | FK -> profiles.id, INDEX | Parent profile |
| `document_type` | String(50) | NOT NULL | RESUME, CV, PORTFOLIO, TRANSCRIPT |
| `file_name` | String(255) | NOT NULL | Source file name |
| `file_url` | String(512) | NULLABLE | Storage pointer / S3 path |
| `raw_text` | Text | NULLABLE | Extracted plain text content |
| `parsed_json` | JSON/Text | NULLABLE | Structured AST generated by parser agent |
| `created_at` | DateTime | DEFAULT UTC NOW | Ingestion timestamp |

#### `profile_evidence`
Ground truth evidence establishing candidate claims.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Evidence identifier |
| `profile_id` | String(36) | FK -> profiles.id, INDEX | Owning profile |
| `claim_type` | String(50) | INDEX, NOT NULL | SKILL, PROJECT, EDUCATION, PUBLICATION |
| `claim_text` | Text | NOT NULL | The validated statement |
| `source_document_id` | String(36) | FK -> profile_documents.id, NULLABLE | Source document |
| `source_excerpt` | Text | NULLABLE | Exact verbatim quote from document |
| `confidence` | Float | DEFAULT 1.0 | Extraction confidence (0.0 - 1.0) |
| `verified` | Boolean | DEFAULT TRUE | Verification status |
| `created_at` | DateTime | DEFAULT UTC NOW | Evidence registration timestamp |

#### `skills`
Validated competencies grounded in evidence.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Skill record identifier |
| `profile_id` | String(36) | FK -> profiles.id, INDEX | Owning profile |
| `name` | String(100) | INDEX, NOT NULL | Raw skill name |
| `normalized_name` | String(100) | INDEX, NOT NULL | Canonical normalized name (e.g. pytorch) |
| `category` | String(100) | NULLABLE | Category (LANG, FRAMEWORK, DOMAIN) |
| `competency_level` | String(50) | DEFAULT 'INTERMEDIATE'| NOVICE, INTERMEDIATE, ADVANCED, EXPERT |
| `years_experience` | Float | NULLABLE | Estimated years of experience |
| `evidence_summary` | Text | NULLABLE | Human-readable grounding summary |

#### `projects`, `research_interests`, `publications`, `education`, `experience`, `preferences`
Follow similar normalized structures, all with `profile_id` foreign keys, indexing on canonical terms, and validation flags.

---

### 3.3 Opportunity Intelligence Subsystem

#### `opportunities`
Core repository of discovered opportunities (research attachments, internships, fellowships).
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Opportunity identifier |
| `organization_id` | String(36) | FK -> organizations.id, INDEX, NULLABLE | Owning tenant/scoper |
| `title` | String(255) | INDEX, NOT NULL | Opportunity title |
| `institution_name` | String(255) | INDEX, NOT NULL | Host institution or university |
| `department` | String(255) | NULLABLE | Academic department / laboratory |
| `description` | Text | NULLABLE | Detailed description |
| `url` | String(512) | INDEX, NOT NULL | Official application URL |
| `deadline` | DateTime | NULLABLE, INDEX | Application deadline |
| `eligibility_criteria_json` | JSON/Text | NULLABLE | Structured criteria (degree, year, region) |
| `funding_info_json` | JSON/Text | NULLABLE | Structured funding details |
| `research_area` | String(255) | INDEX, NULLABLE | Primary domain |
| `opportunity_type` | String(100) | INDEX, DEFAULT 'INTERNSHIP' | INTERNSHIP, RESEARCH_ASSISTANT, FELLOWSHIP |
| `status` | String(50) | DEFAULT 'DISCOVERED' | DISCOVERED, VERIFIED, EXPIRED, ARCHIVED |
| `discovered_at` | DateTime | DEFAULT UTC NOW | Discovery timestamp |
| `updated_at` | DateTime | DEFAULT UTC NOW | Last update timestamp |

#### `opportunity_sources`
Tracks originating provenance of each opportunity.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Provenance identifier |
| `opportunity_id` | String(36) | FK -> opportunities.id, INDEX | Related opportunity |
| `source_url` | String(512) | NOT NULL | Exact URL scraped or queried |
| `source_title` | String(255) | NULLABLE | Web page title |
| `domain` | String(255) | INDEX, NOT NULL | Root domain (e.g. iitm.ac.in) |
| `retrieved_at` | DateTime | DEFAULT UTC NOW, NOT NULL | Retrieval timestamp |
| `source_type` | String(100) | NOT NULL | FACULTY_PAGE, LAB_PORTAL, CAREER_SITE |
| `confidence` | Float | DEFAULT 1.0 | Extraction confidence score |
| `raw_excerpt` | Text | NULLABLE | Verbatim text snippet |

#### `opportunity_evidence`
Attribute-level verification facts.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Evidence identifier |
| `opportunity_id` | String(36) | FK -> opportunities.id, INDEX | Associated opportunity |
| `source_id` | String(36) | FK -> opportunity_sources.id | Supporting source |
| `attribute_name` | String(100) | NOT NULL | Verified attribute (e.g. deadline, funding) |
| `raw_excerpt` | Text | NOT NULL | Snippet proving attribute |
| `confidence` | Float | DEFAULT 1.0 | Confidence rating |
| `retrieved_at` | DateTime | DEFAULT UTC NOW | Extraction timestamp |

#### `contacts` (Unified Legacy & Modern)
Publicly listed faculty, recruiters, and PIs.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | Integer / String | PK, INDEX | Contact identifier |
| `organization_id` | String(36) | NULLABLE, INDEX | Tenant owner |
| `opportunity_id` | String(36) | NULLABLE, INDEX | Associated opportunity |
| `name` | String(255) | INDEX, NOT NULL | Contact name |
| `designation` | String(255) | NULLABLE | Title / Role (e.g. Associate Professor) |
| `institution` | String(255) | NULLABLE | Affiliated institution |
| `department` | String(255) | NULLABLE | Academic department |
| `email` | String(255) | INDEX, NOT NULL | Contact email |
| `email_source_url` | String(512) | NULLABLE | Provenance URL |
| `contact_type` | String(100) | DEFAULT 'PROFESSOR' | PROFESSOR, RECRUITER, PI |
| `research_area` | String(255) | NULLABLE | Research expertise |
| `verified` | Boolean | DEFAULT FALSE | Independent verification flag |
| `verification_timestamp` | DateTime | NULLABLE | Timestamp of verification |

---

### 3.4 Verification & Research Subsystem

#### `research_tasks`
Detailed background reports synthesized by Research Agents.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Research report identifier |
| `opportunity_id` | String(36) | FK -> opportunities.id, INDEX | Opportunity under research |
| `agent_execution_id` | String(36) | INDEX, NOT NULL | Associated agent run |
| `status` | String(50) | DEFAULT 'IN_PROGRESS' | IN_PROGRESS, COMPLETED, FAILED |
| `findings_json` | JSON/Text | NULLABLE | Structured findings (lab, PI, publications) |
| `uncertainties_json`| JSON/Text | NULLABLE | Ambiguities flagged for human review |
| `contradictions_json`| JSON/Text | NULLABLE | Conflicting claims across sources |
| `completed_at` | DateTime | NULLABLE | Completion timestamp |
| `created_at` | DateTime | DEFAULT UTC NOW | Task creation timestamp |

#### `verification_tasks`
Fact-checking audits on critical opportunity assertions.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Task identifier |
| `opportunity_id` | String(36) | FK -> opportunities.id, INDEX | Target opportunity |
| `target_attribute` | String(100) | NOT NULL | deadline, eligibility, funding, status |
| `verification_status`| String(50) | INDEX, NOT NULL | VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, CONTRADICTED, EXPIRED |
| `evidence_url` | String(512) | NULLABLE | Direct validation URL |
| `verification_notes` | Text | NULLABLE | Auditor rationale |
| `verified_at` | DateTime | DEFAULT UTC NOW | Verification completion timestamp |

---

### 3.5 Matching & Decision Subsystem

#### `matches`
Multi-dimensional, explainable fit determinations.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Match identifier |
| `user_id` | String(36) | FK -> users.id, INDEX | Candidate |
| `opportunity_id` | String(36) | FK -> opportunities.id, INDEX | Opportunity |
| `overall_score` | Float | INDEX, NOT NULL | Weighted total score (0.00 - 1.00) |
| `research_fit` | Float | NOT NULL | Alignment of research themes |
| `skill_fit` | Float | NOT NULL | Skill overlap ratio |
| `eligibility_fit` | Float | NOT NULL | Strict binary/proportional eligibility score |
| `location_fit` | Float | NOT NULL | Remote / geographic compatibility |
| `funding_fit` | Float | NOT NULL | Stipend / tuition match |
| `timing_fit` | Float | NOT NULL | Start date & deadline feasibility |
| `experience_fit` | Float | NOT NULL | Academic/industry seniority match |
| `why_matched` | Text | NOT NULL | Explicit reasoning component |
| `why_not_matched` | Text | NOT NULL | Explicit counter-factors & gaps |
| `created_at` | DateTime | DEFAULT UTC NOW | Computation timestamp |
| `updated_at` | DateTime | DEFAULT UTC NOW | Recalculation timestamp |

#### `gap_analyses`
Decomposition of required vs. available candidate attributes.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Analysis identifier |
| `match_id` | String(36) | FK -> matches.id, UNIQUE, INDEX | Parent match |
| `user_has_json` | JSON/Text | NOT NULL | Confirmed user competencies |
| `user_missing_json` | JSON/Text | NOT NULL | Deficiencies relative to requirements |
| `required_json` | JSON/Text | NOT NULL | Mandatory requirements |
| `optional_json` | JSON/Text | NOT NULL | Bonus requirements |
| `actionable_recommendations_json` | JSON/Text | NOT NULL | Suggested bridges (e.g. read paper X) |
| `created_at` | DateTime | DEFAULT UTC NOW | Generation timestamp |

#### `action_plans`
Structured tactical guidance derived from matching intelligence.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Plan identifier |
| `match_id` | String(36) | FK -> matches.id, INDEX | Parent match |
| `user_id` | String(36) | FK -> users.id, INDEX | Candidate owner |
| `recommended_action`| String(100) | NOT NULL | APPLY, CONTACT_PI, PREPARE_PROJECT, WAIT |
| `priority` | String(50) | DEFAULT 'MEDIUM' | HIGH, MEDIUM, LOW |
| `reason` | Text | NOT NULL | Strategic justification |
| `status` | String(50) | DEFAULT 'PENDING' | PENDING, IN_PROGRESS, COMPLETED, DISMISSED |
| `created_at` | DateTime | DEFAULT UTC NOW | Generation timestamp |

---

### 3.6 Outreach & Human-In-The-Loop Subsystem

#### `outreach_drafts`
AI-generated correspondence prepared strictly for manual operator review.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Draft identifier |
| `user_id` | String(36) | FK -> users.id, INDEX | Candidate author |
| `match_id` | String(36) | FK -> matches.id, INDEX | Underpinning match |
| `contact_id` | Integer / String | INDEX, NULLABLE | Targeted recipient contact |
| `recipient_email` | String(255) | NOT NULL | Recipient email address |
| `recipient_name` | String(255) | NOT NULL | Recipient formal name |
| `subject` | String(255) | NOT NULL | Email subject line |
| `body` | Text | NOT NULL | Email drafted content |
| `outreach_type` | String(100) | NOT NULL | PROFESSOR, RECRUITER, PI, FOUNDER |
| `personalization_score` | Float | NOT NULL | Depth of contextual alignment |
| `factuality_score` | Float | NOT NULL | Verifiable assertion ratio |
| `spam_risk_score` | Float | NOT NULL | Spam filter risk index |
| `evidence_score` | Float | NOT NULL | Density of cited evidence |
| `evidence_citations_json` | JSON/Text | NOT NULL | Specific citations grounding claims |
| `status` | String(50) | DEFAULT 'DRAFTED' | DRAFTED, READY_FOR_REVIEW, APPROVED, REJECTED |
| `created_at` | DateTime | DEFAULT UTC NOW | Creation timestamp |

#### `outreach_approvals`
Mandatory human-in-the-loop gate before any external contact occurs.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Approval gate identifier |
| `draft_id` | String(36) | FK -> outreach_drafts.id, UNIQUE, INDEX | Subject draft |
| `user_id` | String(36) | FK -> users.id, INDEX | Approver operator |
| `decision` | String(50) | INDEX, DEFAULT 'PENDING' | PENDING, APPROVED, REJECTED, MODIFIED |
| `user_notes` | Text | NULLABLE | Human critique or modification reason |
| `decided_at` | DateTime | NULLABLE | Timestamp of manual decision |

---

### 3.7 Agent Tracing & Execution Subsystem

#### `agent_runs`
Top-level execution lifecycle ledger for every agent invocation.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Execution identifier (execution_id) |
| `workflow_id` | String(36) | INDEX, NOT NULL | High-level orchestration session ID |
| `organization_id` | String(36) | INDEX, NULLABLE | Tenant organization |
| `user_id` | String(36) | INDEX, NULLABLE | Triggering user |
| `agent_name` | String(100) | INDEX, NOT NULL | Agent identifier (e.g. Agent0Orchestrator) |
| `agent_version` | String(50) | NOT NULL | Version string (e.g. 1.0.0) |
| `status` | String(50) | INDEX, NOT NULL | QUEUED, PLANNING, RUNNING, COMPLETED, FAILED |
| `input_payload_json`| JSON/Text | NULLABLE | Validated input schema arguments |
| `output_payload_json`| JSON/Text | NULLABLE | Validated output schema payload |
| `started_at` | DateTime | DEFAULT UTC NOW | Execution start time |
| `completed_at` | DateTime | NULLABLE | Execution completion time |
| `latency_ms` | Integer | NULLABLE | Execution duration in milliseconds |
| `error_message` | Text | NULLABLE | Human-readable error message |

#### `agent_steps`, `agent_events`, `agent_outputs`, `agent_errors`
Provide granular execution telemetry, step-by-step state preservation, and retry attempt counters.

---

### 3.8 Cost Control & Resource Limiting Subsystem

#### `ai_usage`
Atomic record of every inference call made to Amazon Bedrock or fallback providers.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Usage ledger entry ID |
| `organization_id` | String(36) | INDEX, NULLABLE | Tenant organization |
| `user_id` | String(36) | INDEX, NULLABLE | Actor user |
| `agent_run_id` | String(36) | FK -> agent_runs.id, INDEX, NULLABLE | Associated agent execution |
| `request_id` | String(64) | INDEX, NOT NULL | Correlation request ID |
| `model_id` | String(100) | INDEX, NOT NULL | Bedrock model ID (e.g. anthropic.claude-3-sonnet...) |
| `provider` | String(50) | NOT NULL | bedrock, mock, local |
| `tokens_in` | Integer | NOT NULL | Input prompt tokens |
| `tokens_out` | Integer | NOT NULL | Output completion tokens |
| `estimated_cost_usd`| Float | NOT NULL | Accrued cost in USD ($) |
| `execution_latency_ms`| Integer | NOT NULL | Roundtrip inference time |
| `created_at` | DateTime | DEFAULT UTC NOW, INDEX | Timestamp of inference |

#### `budgets`
Hard tenant-level and global budget guardrails.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | String(36) | PK, UUID | Budget rule ID |
| `organization_id` | String(36) | UNIQUE, INDEX, NULLABLE | Scoped organization (NULL = Global) |
| `user_id` | String(36) | INDEX, NULLABLE | Scoped user |
| `max_daily_cost_usd` | Float | DEFAULT 10.0 | Daily spending ceiling |
| `max_monthly_cost_usd` | Float | DEFAULT 100.0 | Monthly spending ceiling |
| `current_daily_spend_usd` | Float | DEFAULT 0.0 | Real-time daily spend accumulation |
| `current_monthly_spend_usd`| Float | DEFAULT 0.0 | Real-time monthly spend accumulation |
| `is_throttled` | Boolean | DEFAULT FALSE | Active throttling state |
| `kill_switch_active` | Boolean | DEFAULT FALSE | Emergency AI disable flag |
| `updated_at` | DateTime | DEFAULT UTC NOW | Last update timestamp |

---

## 4. Indexing & Optimization Strategy

1. **Tenant Filtering:** Compound indexes on `(organization_id, created_at DESC)` and `(user_id, created_at DESC)` ensure $O(\log N)$ retrieval for user timelines.
2. **Opportunity Lookup:** Compound index on `(status, deadline)` powers the discovery and radar query pipelines.
3. **Audit & Usage Aggregations:** Composite indexes on `(organization_id, created_at)` enable sub-10ms daily/monthly cost sum aggregations.
4. **Foreign Key Performance:** All foreign keys have dedicated indexes to prevent sequential table scans during joins and cascade deletions.
