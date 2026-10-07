# TAYO — MASTER SYSTEM ANALYSIS & CANONICAL SPECIFICATION
**The Canonical System of Record, Product Definition, and Architectural Manifest**  
*Master Engineering Directive V13.0 — External Intelligence & Product Services Integration*  
*Last Updated: 2026-10-06*

---

## 1. Executive Summary

**TAYO** is an **agentic career and research opportunity intelligence platform** built for undergraduate students, graduate researchers, and early-career engineers targeting high-stakes competitive appointments, fellowships, research attachments, and lab internships.

Unlike conventional job boards that index generic listings and push one-click spam applications, TAYO executes an **evidence-first, candidate-centric intelligence lifecycle**:
```
PROFILE → UNDERSTAND → DISCOVER → RESEARCH → VERIFY → MATCH → GAP ANALYSIS → PLAN → HUMAN APPROVAL → ACT
```

### Core Reality Matrix at a Glance
| Dimension | Verified Status | Evidence / Ground Truth |
| :--- | :--- | :--- |
| **Backend Core** | **OPERATIONAL** | FastAPI 0.141.1, SQLAlchemy 2.0.54, 43 ORM models, 25 REST endpoints (including `/api/v1/integrations` & `/api/v1/ai`) |
| **Database State** | **OPERATIONAL** | SQLite local (`44 physical tables` including `integration_usage` and `email_delivery_events`), authentic profile active |
| **Test Suite** | **PASSING** | **87 / 87 tests passed in 82.28s** (Pytest 9.1.1, Ruff 100% clean, MyPy 91 source files clean) |
| **External Intelligence** | **V13.0 ACTIVATED** | 8-provider abstraction implemented (`app/integrations/`). Tavily, Exa, Firecrawl, OpenAlex, Resend live-tested & healthy. USAJOBS, Brevo, PostHog implemented with graceful fallbacks. |
| **Research Orchestrator** | **LIVE VERIFIED** | Intent-based multi-provider routing (Tavily/Exa/OpenAlex/USAJobs/Firecrawl) with candidate deduplication and citation merging |
| **Outreach Sending** | **STRICTLY LOCKED** | Automated external sending permanently disabled (`AUTO_SEND=false`). `HumanApprovalGate` & `EmailRouter` safety gates validated |
| **Transactional Email** | **OPERATIONAL** | Resend configured as primary transactional provider; secondary failover to Brevo; audit logging to `email_delivery_events` |
| **Excel Exporter** | **VERIFIED** | `TAYO_Opportunities.xlsx` populated directly from DB with 153+ data rows across 11 sheets |
| **Real User Profile** | **DISCOVERED & INGESTED** | Authentic research resume for **Shashwat Anil Kumar Upadhyay** active with 7 skills, 3 projects, 6 publications |
| **Frontend App** | **FRONTEND HUB COMPLETE** | Next.js 16.3.8 + Tailwind 4; typed TypeScript client + Integration Hub section displaying live provider health & probe |
| **Production Readiness** | **OPERATIONAL LOCAL / HYBRID** | Full intelligence lifecycle executed end-to-end with real search, scraping, bibliometrics, and transactional alerts |

---

## 2. What TAYO Is

TAYO is an **agentic career and research opportunity intelligence platform**.

It is designed around an inverse paradigm: **the person is the anchor, not the opportunity**. Rather than forcing students to sift through thousands of irrelevant keywords, TAYO begins by ingesting the candidate's authentic artifacts (curriculum vitae, publications, code repositories, coursework, and transcripts), decomposing them into an **evidence-grounded candidate twin**.

Simultaneously, TAYO crawls and indexes competitive academic and research landscapes (university laboratories, departmental openings, NSF REU sites, predoctoral fellowships, and industry grants). Every opportunity is evaluated across 8 grounded dimensions, checked for contradictions, and audited for prerequisites. Before any action is taken, TAYO generates explainable rationales ("Why TAYO?"), formulates concrete bridging recommendations, drafts customized correspondence, and halts at a **mandatory human approval gate**.

### Explicit Boundaries: What TAYO is NOT
- **TAYO is NOT a cold-email blaster or spam bot.** It does not scrape arbitrary emails to blast mass unsolicited templates. Automated email sending is architecturally prohibited.
- **TAYO is NOT an internship aggregator or scraped job board.** It does not present raw, unvetted keyword dumps without provenance or verification.
- **TAYO is NOT a generic LLM wrapper or chatbot.** It does not prompt an LLM to guess fit or hallucinate credentials. Scoring and verification are deterministic and cited.
- **TAYO is NOT a resume builder.** It does not fabricate skills or embellish experiences to game Applicant Tracking Systems (ATS).

---

## 3. What TAYO Means

### Official Project Finding
- **Official expansion/meaning:** **NOT CURRENTLY DEFINED IN VERIFIED PROJECT MATERIALS.**
- **Investigation Details:** A comprehensive audit of all repository files across `autocoldmailer/`, `tayo-web/`, and `docs/` (including READMEs, markdown briefs, brand specs, commit messages, and source code) confirms that **TAYO** has never been officially defined as an acronym or abbreviation.
- **Pronunciation (from [TAYO_MASTER_BRIEF.md](file:///D:/Intership%20Mailer/autocoldmailer/docs/TAYO_MASTER_BRIEF.md#L8)):** `TIE-oh` or `TAY-oh`.
- **Prohibited Brand Variants (from [TAYO_LOGO_GUIDELINES.md](file:///D:/Intership%20Mailer/tayo-web/docs/TAYO_LOGO_GUIDELINES.md#L6)):** `Tayo AI`, `Tayo Internships`, `Tayo Mailer`, `AutoColdMailer`.

### Proposed Interpretation
- **Status:** **PROPOSED — NOT OFFICIAL**
- **Candidate Brand Philosophy:** In Filipino / Tagalog, the word *"Tayo"* means *"Us"* (inclusive of speaker and listener) or *"To Stand"*. In the context of a candidate-first career operating system, TAYO represents a collaborative partnership between the applicant and intelligent software—empowering the individual to stand out and navigate high-stakes opportunities together.

---

## 4. Official Brand Meaning

The official brand identity of TAYO centers on:
1. **Dignity over Volume:** Elevating the applicant from a blind resume-sender to an informed, prepared researcher.
2. **Provenance over Assertion:** No skill or fit claim exists without verifiable evidence citations.
3. **Agency over Automation:** The user remains the definitive decision-maker; intelligent agents prepare and advise, but never act without human consent.

---

## 5. Official Tagline

- **Official Hero Headline (from [TAYO_MASTER_BRIEF.md](file:///D:/Intership%20Mailer/autocoldmailer/docs/TAYO_MASTER_BRIEF.md#L18)):**  
  > *"Your next move, intelligently mapped."*
- **Official Supporting Value Proposition (from [TAYO_DESIGN_REVIEW_V2.md](file:///D:/Intership%20Mailer/tayo-web/docs/TAYO_DESIGN_REVIEW_V2.md#L54)):**  
  > *"TAYO understands your profile, discovers relevant opportunities, explains what fits, and helps you take the next step."*

---

## 6. Proposed Tagline

- **Status:** **PROPOSED — NOT OFFICIAL**
- **Proposed Tagline:**  
  > *"TAYO — From Profile to Opportunity."*

---

## 7. Why TAYO Exists

High-stakes academic appointments, laboratory attachments, and research fellowships operate in an opaque ecosystem characterized by extreme asymmetry:
- Over 80% of elite research attachments are never posted on public job boards; they are filled via lab websites, direct faculty correspondence, or competitive grant programs.
- Desperate students send low-effort template emails that faculty mark as spam.
- Qualified applicants from non-target institutions lack visibility into exact prerequisites and fail to highlight relevant project evidence.
TAYO exists to eliminate this friction by bridging the gap between student capability and faculty research needs.

---

## 8. Problem

1. **Information Asymmetry & Hidden Openings:** High-impact research openings exist in unindexed lab blogs, faculty websites, and grant solicitations.
2. **The "Spray-and-Pray" Epidemic:** Without visibility into exact prerequisites, applicants blast hundreds of generic emails, clogging faculty inboxes.
3. **The Unverifiable Requirement Trap:** Postings are frequently stale, expired, or have unstated funding/citizenship boundaries.
4. **Superficial Keyword Matching:** Generic portals match words rather than methodology, mathematical maturity, or domain overlap.
5. **Lack of Actionable Guidance:** Applicants receive generic rejections without explanation of missing prerequisites.

---

## 9. Solution

TAYO solves this structural failure through an **end-to-end multi-agent intelligence operating system**:
1. **Evidence-Grounded Ingestion:** Deconstructs unstructured resumes into granular, verifiable evidence assertions.
2. **Autonomous Multi-Source Discovery:** Indexes academic portals, validates URLs, and enforces strict SSRF defenses.
3. **Factual Verification Engine:** Audits deadlines against current timestamps, verifies official domain provenance, and checks funding coverage.
4. **Explainable 8-Dimension Fit Engine:** Evaluates multidimensional fit with textual justification.
5. **Actionable Gap Analysis:** Diagnoses missing prerequisites without hallucination and formulates concrete bridging recommendations.
6. **Strict Human Governance:** Locks all external dispatches behind a non-negotiable **Human Approval Gate**.

---

## 10. Product Story

TAYO starts with the **person**, not the opportunity:
```
Understand the person
→ understand their work
→ understand their evidence
→ discover opportunities
→ research them
→ verify facts
→ determine fit
→ identify gaps
→ create an action plan
→ let the user approve actions
```
Every step is transparent, cited, and defensible.

---

## 11. Vision

To become the global standard intelligence platform for academic and research advancement, transforming competitive admissions and appointments into a transparent, evidence-grounded meritocracy.

---

## 12. Mission

Empower students and researchers to navigate competitive career paths with confidence by providing deep evidence analysis, truthful opportunity verification, and actionable guidance without ever compromising human agency.

---

## 13. Target Users

1. **Undergraduate Researchers:** Seeking NSF REU programs, university summer lab attachments, and faculty mentorship.
2. **Graduate Applicants & Predocs:** Applying for specialized lab fellowships, doctoral positions, and departmental grants.
3. **Early-Career Engineers:** Seeking industrial research attachments in specialized domains (AI/ML, cybersecurity, systems).

---

## 14. Core Value Proposition

For the candidate:
- **Zero Hallucination:** You only see what is verified.
- **Deep Alignment:** Discover labs working on your exact methodological interests.
- **Actionable Growth:** Know exactly what skills to build to become competitive.
- **Total Control:** Nothing is dispatched without your explicit sign-off.

---

## 15. Differentiation

| Capability | Traditional Job Boards | Cold Email Scrapers | TAYO Platform |
| :--- | :--- | :--- | :--- |
| **Anchor Point** | The Job Listing | The Email Address | The Candidate's Evidence |
| **Matching Depth** | Shallow keyword frequency | None | 8-dimension grounded fit |
| **Verification** | None (stale postings) | None | Live domain, deadline & funding audit |
| **Outreach** | 1-click spam | Mass automated sending | Human-gated personalized drafts |
| **Guidance** | Binary rejection | None | Action plans with bridging recommendations |

---

## 16. Core Workflow

1. **Ingest Profile:** PDF/DOCX/TXT parsed into structured entities with verbatim evidence citations.
2. **Discover Landscape:** SSRF-safe crawling of academic laboratories and fellowship portals.
3. **Research Context:** Synthesizes PI research directions and checks for source contradictions.
4. **Verify Facts:** Validates active URLs, checks deadline expiration against current timestamp.
5. **Evaluate Fit:** Computes grounded scores across Research, Skills, Eligibility, and Timing.
6. **Analyze Gaps:** Differentiates candidate strengths from missing prerequisites.
7. **Formulate Action Plan:** Prioritizes next steps (`APPLY`, `CONTACT_PI`, `PREPARE_PROJECT`).
8. **Draft Correspondence:** Creates tailored outreach grounded in candidate citations.
9. **Human Approval:** Pauses until user explicitly approves, modifies, or rejects.

---

## 17. End-to-End User Journey

```mermaid
journey
  title TAYO Candidate Experience Journey
  section Understand
    Upload Resume: 5: Candidate
    Extract Evidence & Citations: 5: TAYO System
    Review Quality Score (0.91): 4: Candidate
  section Discover & Verify
    Crawl Academic Labs: 5: TAYO System
    Audit Deadlines & Domains: 5: TAYO System
  section Match & Plan
    View 8-Dimension Fit: 5: Candidate
    Review Missing Gaps: 4: Candidate
    Generate Action Roadmap: 5: TAYO System
  section Act Under Control
    Review Outreach Draft: 5: Candidate
    Human Approval Sign-Off: 5: Candidate
```

---

## 18. System Architecture

TAYO employs a modular, service-oriented architecture with strict separation between ingestion, intelligence, database persistence, and presentation layers:
```
[ Next.js 16 Client (tayo-web) ]
              │ HTTP / JSON
              ▼
[ FastAPI 0.141.1 Backend Gateway (autocoldmailer) ]
  ├── [ Security / Auth / Tenant Isolation ]
  ├── [ AI Abstraction: Router / Model Registry / Cost Tracker ]
  │     ├── [ BedrockProvider (AWS Runtime Converse API) ]
  │     └── [ MockAIProvider (Zero-Cost Local Deterministic) ]
  ├── [ Agent Orchestrator & Specialist Pipeline ]
  │     ├── Profile Intelligence (Parser, Ingestion, Quality)
  │     ├── Opportunity Intelligence (Adapters, Deduplicator, Classifier)
  │     ├── Research & Verification (ResearchAgent, VerificationAgent)
  │     ├── Matching & Decision (Matcher, GapAnalyzer, ActionPlanner)
  │     └── Outreach Governance (DraftAgent, HumanApprovalGate)
  └── [ Database ORM (SQLAlchemy 2.0.54 / SQLite / PostgreSQL) ]
```

---

## 19. Tech Stack

- **Backend Runtime:** Python 3.13.7 (Windows x64 venv)
- **Framework:** FastAPI 0.141.1, Starlette 1.7.0, Uvicorn 0.53.0
- **Database & ORM:** SQLAlchemy 2.0.54, Alembic 1.20.0, SQLite 3.45.3 (local), PostgreSQL 15 (Docker configured)
- **Document Processing:** PyPDF 6.19.0, Python-docx 1.2.0, BeautifulSoup4 4.15.0
- **Data Validation:** Pydantic 2.13.5, Pydantic-Core 2.46.5
- **Cloud & AI:** Boto3 1.43.108, Botocore 1.43.108 (AWS Bedrock Runtime Converse API)
- **Security:** Passlib / PBKDF2-HMAC-SHA256 (600,000 iterations), PyJWT (HS256)
- **Data Export:** OpenPyXL 3.1.5
- **Frontend Framework:** Next.js 16.3.8, React 19.2.8, React-DOM 19.2.8
- **Frontend Styling:** Tailwind CSS 4, Framer Motion 14.0.0, Lucide-React 1.51.0
- **Testing & Tooling:** Pytest 9.1.1, Ruff 0.16.10, MyPy 2.4.0, TypeScript 5

---

## 20. Repository Structure

```
D:\Intership Mailer\
├── docs\                     # Master system documentation & reality specifications
├── autocoldmailer\           # Backend API, Agent Engine & Data Pipeline
│   ├── app\
│   │   ├── agents\           # Multi-agent implementations (profile, matching, outreach)
│   │   ├── ai\               # Bedrock & Mock AI providers, router, registry, cost tracker
│   │   ├── routers\          # FastAPI REST route endpoints
│   │   ├── services\         # Excel exporter, HTTP client, outreach gate
│   │   ├── sources\          # Web scrapers (Stanford AI, NSF REU) & SSRF safety
│   │   ├── database.py       # SQLAlchemy session & engine lifecycle
│   │   ├── models.py         # 41 ORM database models
│   │   ├── schemas.py        # Pydantic schemas for API requests/responses
│   │   ├── security.py       # PBKDF2 hashing, JWT handling, tenant auth
│   │   └── main.py           # FastAPI application root & middleware
│   ├── data\                 # Local SQLite database (autocoldmailer.db)
│   ├── migrations\           # Alembic database migrations
│   ├── resumes\              # Candidate CV files (.pdf, .docx, .txt)
│   ├── scripts\              # CLI utilities (ingest, test, export, discover)
│   ├── tests\                # Pytest test suite (56 passing tests)
│   ├── TAYO_Opportunities.xlsx # 11-sheet exported audit workbook
│   ├── docker-compose.yml    # Docker services (FastAPI, Postgres, n8n)
│   └── requirements.txt      # Python dependencies
└── tayo-web\                 # Frontend Web Application
    ├── docs\                 # UI/UX design specifications & motion reviews
    ├── public\               # Static assets & brand media
    ├── src\
    │   ├── app\              # Next.js App Router (layout, page, globals.css)
    │   ├── components\       # UI design system & motion components
    │   └── lib\              # Utility functions
    ├── package.json          # Node.js dependencies
    └── tsconfig.json         # TypeScript configuration
```

---

## 21. Backend

The backend is built around FastAPI and provides 16 REST endpoints across 6 functional routers:
- `/health`, `/api/v1/health`: System health and runtime checks
- `/api/v1/auth/*`: Signup, login (PBKDF2/JWT), and current user profile
- `/api/v1/profile/*`: Multi-format document upload and quality evaluation
- `/api/v1/opportunities/*`: Opportunity discovery, detail retrieval, and source health
- `/api/v1/agents/status`: Real-time status of agent hierarchy
- `/api/v1/usage/status`: AI spend, token consumption, and budget limits
- `/api/v1/export/excel`: Dynamic generation of 11-sheet Excel audit workbook

---

## 22. Frontend

The frontend (`tayo-web`) is a Next.js 16.3.8 application with React 19 and Tailwind CSS 4.
- Current Status: **Marketing Landing Page & Motion Experience (Phase 0/1)**.
- Features: Interactive hero, radar motion graphics, design token system, responsive layout.
- Current State: **Isolated from backend**. No `fetch` calls, API clients, or auth sessions currently exist.

---

## 23. Database

The persistence layer uses SQLAlchemy 2.0 with Alembic version tracking.
- **Physical Tables in SQLite:** 42 tables
- **SQLAlchemy ORM Models:** 41 models
- **Current Migration Head:** `c6001oppfields` (0 pending migrations)
- **Tenant Isolation:** Every table includes `organization_id` and/or `user_id` foreign keys.
- **Dialects:** SQLite for local offline development; PostgreSQL 15 for production Docker container.

---

## 24. Authentication

- **Password Hashing:** PBKDF2-HMAC-SHA256 with 600,000 iterations (cryptographically secure).
- **Session Tokens:** HS256 JWT tokens containing `sub` (user_id), `org_id`, and expiration timestamp.
- **Multi-Tenancy:** Automated default organization creation on signup; requests cross-checked against tenant boundaries.

---

## 25. Security

- **SSRF Defense:** `validate_url_safety` blocks requests to private IPv4 ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16), link-local addresses (169.254.169.254), loopbacks, and non-HTTP protocols.
- **Human Approval Gate:** Strict security barrier blocking any outbound communication without explicit manual user approval.
- **Outreach Safety:** `AUTO_SEND=false` permanently configured; zero email transmissions possible.
- **Secrets Management:** Zero hardcoded credentials in codebase; all sensitive keys read from `.env` (ignored by Git).

---

## 26. AI Architecture

TAYO uses a provider-agnostic AI Gateway and capability-based router that isolates business logic from underlying foundation models:
```
                    TAYO AI GATEWAY
                           |
                     AIRouter
                           |
               Capability / Task Router
                           |
        +----------+-------+---------+---------+
        |          |                 |         |
        ↓          ↓                 ↓         ↓
     Gemini     Ollama          OpenRouter    Groq
        |          |                 |         |
        +----------+-------+---------+---------+
                           |
                        Bedrock
                    (OPTIONAL/BLOCKED)
```
- **Provider Registry:** Central singleton (`ProviderRegistry`) tracking provider health, configuration, cost modes (`LOCAL_ZERO_COST`, `FREE_TIER`, `PAID`, `MOCK_ONLY`), and capabilities (structured output, streaming, tools, vision, embeddings).
- **Intelligent Capability Router:** Matches tasks to providers dynamically (Privacy/Documents → Ollama; Fast Classification → Groq; Reasoning/Vision → Gemini/OpenRouter; Enterprise → Bedrock when unlocked).
- **Fallback Chain Across Real Providers:** Real provider failure cascades to next capable real provider (e.g. Gemini → Ollama → OpenRouter → Groq).
- **Strictly No Silent MockAI Fallback:** If all real providers fail or are unconfigured, raises `AIUnavailableError` (HTTP 503). MockAI is reserved strictly for isolated unit tests (`MOCK_ONLY`).
- **Telemetry & Cost Controls:** Full request telemetry persisted to `ai_usage` (`cost_mode`, `data_destination`, `data_leaves_machine`, tokens, latency). Daily budget limits enforced per provider.

---

## 27. Providers & Activation Status

| Provider | Type | Cost Mode | Privacy (Data Leaves Machine) | Configured | Current Health |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Google Gemini** | Cloud API | `FREE_TIER` (subject to RPM/TPM) | YES | Via `GEMINI_API_KEY` | `NOT_CONFIGURED` (Awaiting key in `.env`) |
| **Local Ollama** | Local Daemon | `LOCAL_ZERO_COST` ($0.00) | **NO (100% Local)** | Via `http://localhost:11434` | `NOT_RUNNING` (Awaiting `ollama serve`) |
| **OpenRouter** | Cloud Gateway | `FREE_TIER` (50 req/day tracked) | YES | Via `OPENROUTER_API_KEY` | `NOT_CONFIGURED` (Awaiting key in `.env`) |
| **Groq LPU** | Fast Cloud API | `FREE_TIER` (subject to RPM/RPD) | YES | Via `GROQ_API_KEY` | `NOT_CONFIGURED` (Awaiting key in `.env`) |
| **AWS Bedrock** | Cloud API | `PAID` / Tiered | YES | AWS IAM / Boto3 | **`BLOCKED / OPTIONAL`** (AWS account blocked) |
| **MockAI** | Synthetic Test Double | `MOCK_ONLY` | NO | Built-in | `MOCK_ONLY` (Isolated to automated test suite) |

---

## 28. Model Registry & Dynamic Inventory

The system maintains a dynamic multi-provider model registry (`ModelRegistry`) mapping abstract task tiers to verified provider models:
- **`FAST`:** `llama-3.1-8b-instant` (Groq), `gemini-2.0-flash` (Gemini)
- **`REASONING`:** `gemini-2.0-flash` (Gemini), `meta-llama/llama-3.2-3b-instruct:free` (OpenRouter)
- **`LOCAL_PRIVATE`:** `qwen2.5:7b`, `llama3.2:3b`, `mistral:7b` (Ollama - discovered dynamically via `/api/tags`)
- **`EMBEDDING`:** `text-embedding-004` (Gemini), `nomic-embed-text` (Ollama), `titan-embed-text-v2` (Bedrock)

---

## 29. AI Call Manifest & Reference Documents

Detailed specifications are maintained across synchronized reference documents:
- [AI_PROVIDER_MATRIX.md](file:///d:/Intership%20Mailer/docs/AI_PROVIDER_MATRIX.md): Complete provider capabilities, free tier quotas, and authentication matrix.
- [AI_MODEL_SELECTION.md](file:///d:/Intership%20Mailer/docs/AI_MODEL_SELECTION.md): Task-by-task model routing benchmarks, winning models, and fallback chains.
- [AI_CALL_MANIFEST.md](file:///d:/Intership%20Mailer/docs/AI_CALL_MANIFEST.md): Exhaustive agent-level AI requirements, deterministic baselines, and grounding requirements.
- [CREDENTIAL_REQUIREMENTS.md](file:///d:/Intership%20Mailer/docs/CREDENTIAL_REQUIREMENTS.md): Safe configuration guide for every supported AI provider.

## 30. Agent Architecture

All agents inherit from `BaseAgent` (`app/agents/base.py`), which enforces:
- Strict Pydantic input and output schema validation
- Automatic retry and timeout handling
- Execution telemetry logging (`AgentRun`, `AgentError` database records)
- Context propagation (user ID, tenant ID, request ID)

---

## 31. Agent Manifest

1. `DocumentParser`: Multi-format text extractor (PDF, DOCX, TXT)
2. `PortfolioIngestionAgent`: Structured profile extractor
3. `ProfileQualityAgent`: Multidimensional profile completeness auditor
4. `UniversityLabAdapter`: Academic lab scraper (Stanford AI Lab)
5. `FellowshipPortalAdapter`: Research grant scraper (NSF REU)
6. `OpportunityDeduplicator`: URL canonicalization & SHA-256 fingerprinting
7. `OpportunityClassifier`: 13-category taxonomy classifier
8. `OpportunityResearchAgent`: Research theme synthesizer
9. `VerificationAgent`: Deadline & URL health auditor
10. `MatchingEngineAgent`: 8-dimension fit calculator
11. `GapAnalysisAgent`: Prerequisite deficit analyzer
12. `ActionPlannerAgent`: Prioritized roadmap generator
13. `OutreachDraftAgent`: Tailored academic correspondence drafter
14. `HumanApprovalGate`: Non-negotiable security sign-off gate
15. `TAYOOrchestrator`: Master workflow coordinator

---

## 32. Orchestrator

The `TAYOOrchestrator` (`app/agents/orchestrator.py`) manages the end-to-end execution pipeline across all subsystem agents, ensuring transactional database integrity and graceful degradation on component failure.

---

## 33. Profile Intelligence

Coordinates candidate twin extraction:
- Ingests raw document via `DocumentParser`
- Extracts structured entities (skills, experience, projects, education, publications)
- Links every extracted claim to verbatim source excerpts in `ProfileEvidence`
- Computes multidimensional quality scores via `ProfileQualityAgent`

---

## 34. Opportunity Intelligence

Indexes academic and research landscapes:
- Crawls approved domains with SSRF-safe HTTP client
- Extracts candidate titles, descriptions, and eligibility criteria
- Normalizes canonical URLs and deduplicates against database records
- Classifies opportunities into structured taxonomy

---

## 35. Research

The `OpportunityResearchAgent` analyzes target laboratory contexts:
- Identifies Principal Investigators (PIs) and research themes
- Cross-references laboratory publications
- Detects discrepancies or conflicting claims between sources

---

## 36. Verification

The `VerificationAgent` executes deterministic factual audits:
- Validates application URL reachability and HTTP status
- Compares declared application deadlines against current real-world timestamp
- Flags expired or stale postings

---

## 37. Matching

The `MatchingEngineAgent` computes grounded fit across 8 dimensions:
- `Research Fit`: Semantic and topical alignment
- `Skill Fit`: Overlap between candidate competencies and lab requirements
- `Eligibility Fit`: Citizenship, academic standing, and degree status
- `Location Fit`: Geographic and remote feasibility
- `Funding Fit`: Stated stipend or grant support
- `Timing Fit`: Schedule and start date availability
- `Experience Fit`: Seniority and project maturity
- `Profile Fit`: Aggregate candidate readiness

---

## 38. Gap Analysis

The `GapAnalysisAgent` diagnoses candidate shortcomings:
- Identifies missing skills explicitly required by the opportunity
- Formulates concrete bridging recommendations (coursework, project implementations)
- Never hallucinates missing requirements

---

## 39. Action Planning

The `ActionPlannerAgent` synthesizes tactical next steps:
- Categorizes actions (`APPLY`, `CONTACT_PI`, `PREPARE_PROJECT`, `WAIT`)
- Assigns clear priorities (`HIGH`, `MEDIUM`, `LOW`)
- Generates transparent rationales based on fit scores and upcoming deadlines

---

## 40. Outreach

The `OutreachDraftAgent` drafts academic inquiry correspondence:
- Incorporates verified candidate publications and project outcomes
- References specific faculty research directions
- Avoids generic spam phrasing

---

## 41. Human Approval

The `HumanApprovalGate` enforces non-negotiable human governance:
- All generated correspondence drafts are saved in `PENDING_APPROVAL` status
- External email dispatch is architecturally prohibited without explicit user sign-off
- Every approval decision is recorded with reviewer ID and timestamp in `outreach_approvals`

---

## 42. n8n

- **Status:** **STOPPED / CONFIGURED VIA FASTAPI WEBHOOK**
- Webhook endpoint `/api/v1/opportunities/discover` receives external trigger payloads.
- Containerized n8n runtime is configured in `docker-compose.yml` but currently stopped locally.

---

## 43. Excel

The system includes a dedicated `ExcelExporter` (`app/services/excel_exporter.py`):
- Generates `TAYO_Opportunities.xlsx` directly from database records
- Populates 11 structured worksheets: Opportunities, Organizations, Sources, Evidence, Verification, Matches, Action Plans, Agent Runs, AI Usage, Outreach, Errors & Review Queue
- Verified live with 153+ data rows

---

## 44. APIs

16 REST endpoints documented in OpenAPI schema:
- Authentication: `/api/v1/auth/signup`, `/login`, `/me`
- Opportunities: `/api/v1/opportunities`, `/{id}`, `/discover`, `/sources/registry`
- Profiles: `/api/v1/profile/upload`, `/me`
- Operations: `/api/v1/agents/status`, `/usage/status`, `/export/excel`, `/dashboard/stats`

---

## 45. Data Flow

```
[Resume Upload] → DocumentParser → PortfolioIngestionAgent → ProfileManager → DB (Profile & Evidence)
                                                                                  │
[Web Crawl] → UniversityLabAdapter → Deduplicator → OpportunityClassifier → DB (Opportunities)
                                                                                  │
                                      ┌───────────────────────────────────────────┴──────────┐
                                      ▼                                                      ▼
                            MatchingEngineAgent                                      VerificationAgent
                                      │                                                      │
                                      ▼                                                      ▼
                              GapAnalysisAgent                                          Verified DB
                                      │
                                      ▼
                             ActionPlannerAgent
                                      │
                                      ▼
                              OutreachDraftAgent
                                      │
                                      ▼
                             [HumanApprovalGate] ──(User Approved)──> Approved State (Zero Auto-Send)
```

---

## 46. Real vs Mock

| Component | Real Implementation | Mock Implementation | Current Active State |
| :--- | :--- | :--- | :--- |
| **Document Parser** | PyPDF / Docx extraction | None | **REAL** |
| **Profile Grounding**| ProfileEvidence ORM records | None | **REAL** |
| **Web Scraping** | Live HTTPX requests | HTML fixtures | **REAL** |
| **Fit Scoring** | Deterministic 8-dimension math| None | **REAL** |
| **AI Inference** | AWS Bedrock Converse API | MockAIProvider | **MOCK ACTIVE (Bedrock Blocked)** |
| **Email Outreach** | Human approval gate | None | **REAL (Send Locked)** |

---

## 47. Live vs Fixture

- **Live Data:** Live HTTP crawls of Stanford AI Lab (`ai.stanford.edu`) and NSF REU (`new.nsf.gov`); authentic resume of user Shashwat Anil Kumar Upadhyay.
- **Fixture Data:** Canonical test profile fixture (Alice Chen, Stanford M.S. CS) preserved for test suite regression testing.

---

## 48. Tests

Full test suite executed live on Python 3.13.7:
- **Command:** `pytest -v`
- **Result:** **56 / 56 tests passed in 21.44s** (0 failures, 1 deprecation warning)
- **Static Analysis:**
  - `ruff check .`: All checks passed! (0 errors)
  - `mypy --explicit-package-bases app scripts tests`: Success (0 issues in 80 source files)
  - `npx tsc --noEmit`: Success (0 TypeScript errors in tayo-web)

---

## 49. External Services

1. **Amazon Bedrock:** Configured in `us-east-1` (live invocation held on regional model ID alignment)
2. **Target Academic Domains:** `ai.stanford.edu`, `new.nsf.gov` (contacted via SSRF-safe HTTP)

---

## 50. Credentials

- `AWS_ACCESS_KEY_ID`: Configured in `.env`
- `AWS_SECRET_ACCESS_KEY`: Configured in `.env`
- `AWS_REGION`: `us-east-1`
- `JWT_SECRET_KEY`: Configured in `.env`
- `DATABASE_URL`: `sqlite:///./data/autocoldmailer.db` (local default)

---

## 51. Cost

- **Historical Real AI Spend:** **$0.00**
- **Guardrails:** Request cap `$0.50`, Daily cap `$10.00`, Monthly cap `$100.00`
- **Projected Unit Economics:** ~$0.01 per processed opportunity upon Bedrock activation

---

## 52. Privacy

- Resumes and extracted credentials are kept strictly within local tenant boundaries.
- No personal contact details (phone, email) are transmitted to external endpoints.

---

## 53. Source Compliance

- All web requests include descriptive User-Agent headers.
- Adapters strictly respect robots.txt conventions and rate limits.

---

## 54. Deployment

Configured for containerized multi-service deployment via `docker-compose.yml`:
- `db`: PostgreSQL 15 container
- `api`: FastAPI application container
- `n8n`: Workflow automation container

---

## 55. Monitoring

- Database-persisted telemetry: `agent_runs`, `agent_errors`, `agent_events`, `ai_usage`.
- Health endpoint: `/api/v1/health` reports status, database connectivity, and uptime.

---

## 56. Backup/Recovery

- SQLite database file `data/autocoldmailer.db` backed up prior to major operations.
- Exported Excel workbook `TAYO_Opportunities.xlsx` provides independent offline system-of-record snapshots.

---

## 57. Current Reality

1. **Real User Profile:** Found authentic research resume on C: drive; ingested for user **Shashwat Anil Kumar Upadhyay** (<shashwatology.s@gmail.com>) with 7 skills, 3 projects, 6 publications, and 0.91 quality score.
2. **Matching Engine:** Successfully executed controlled real-user matching against 3 live opportunities in the database.
3. **AWS Bedrock:** Authenticated in `us-east-1` with 121 catalogued models; live invocation held on cross-region inference profiles.
4. **Outreach Sending:** 0 emails sent; sending permanently disabled.
5. **Frontend:** Next.js landing page running; API client and dashboard views pending implementation.

---

## 58. Known Limitations

- University lab scrapers parse raw HTML anchors, sometimes indexing navigation headers ("Official websites use .gov") alongside real positions.
- Docker daemon is currently stopped on local host machine.
- Frontend does not yet have interactive dashboard or file upload integration.

---

## 59. Technical Debt

- Model registry defaults use European prefixes (`eu.`) while `.env` is configured for `us-east-1`.
- Empty legacy folders (`email/`, `followups/`, `replies/`) remain from earlier design phases.
- Test coverage percentage has not yet been benchmarked with `pytest-cov`.

---

## 60. Product Debt

- Missing interactive web dashboard for candidate onboarding and opportunity filtering.
- Only 2 source adapters implemented (Stanford AI Lab and NSF REU).
- Absence of automated daily cron background worker for deadline monitoring.

---

## 61. Production Readiness

```
========================================================================================
                              PRODUCTION READINESS AUDIT
========================================================================================
  [+] Code Architecture & Typing        READY (Modular, typed, Ruff clean, MyPy clean)
  [+] Relational Database Schema        READY (Multi-tenant, indexed, Alembic head)
  [+] Security & Governance Gates       READY (PBKDF2 600k, JWT, SSRF guard, Approval Gate)
  [+] Deterministic Scoring Engines     READY (8-dimension fit, gap analysis, action plans)
  [+] Real User Ingestion               READY (Shashwat Upadhyay profile & evidence ingested)
  [-] Live AI Inference Layer           BLOCKED (Bedrock model IDs require regional alignment)
  [-] Frontend Application              NOT READY (Landing page only; missing dashboard/auth)
  [-] Containerized Infrastructure      NOT TESTED (Docker daemon offline locally)
  [-] Public Terms & Compliance         REQUIRES REVIEW (Scraping compliance audit needed)

  OVERALL ASSESSMENT: NOT PRODUCTION READY (CONDITIONALLY OPERATIONAL LOCALLY)
========================================================================================
```

---

## 62. Roadmap

1. **Immediate (Days 1–2):**
   - Update `.env` with valid `us-east-1` cross-region Bedrock inference profile IDs (`us.anthropic.claude-3-5-sonnet-20240620-v1:0` or `us.amazon.nova-micro-v1:0`).
   - Implement TypeScript API client in `tayo-web/src/lib/api.ts`.
2. **Short-Term (Week 1):**
   - Build Candidate Onboarding UI (`/onboarding`) with file upload dropzone.
   - Build live Opportunity Radar dashboard (`/opportunities`) with "Why TAYO?" drawer.
   - Implement Outreach Review UI card (`/outreach`).
3. **Mid-Term (Weeks 2–3):**
   - Start Docker Desktop and launch PostgreSQL + n8n containers.
   - Run Alembic migrations against PostgreSQL.
   - Implement structured NSF API integration (`api.nsf.gov`).
4. **Long-Term (Month 1+):**
   - Implement `ConflictDetectionAgent` and `DeadlineMonitoringAgent`.
   - Deploy containerized stack to cloud host behind HTTPS reverse proxy.

---

## 63. Appendix

Canonical artifacts verified and maintained in repository:
- [TAYO_MASTER.md](file:///D:/Intership%20Mailer/docs/TAYO_MASTER.md) — Canonical system specification.
- [TAYO_PENDING_TASKS.md](file:///D:/Intership%20Mailer/docs/TAYO_PENDING_TASKS.md) — Comprehensive task backlog & roadmap.
- [TAYO_REALITY_SNAPSHOT.json](file:///D:/Intership%20Mailer/docs/TAYO_REALITY_SNAPSHOT.json) — Machine-readable reality state JSON.
- [TAYO_Opportunities.xlsx](file:///D:/Intership%20Mailer/autocoldmailer/TAYO_Opportunities.xlsx) — Live database-grounded Excel audit workbook (153+ data rows).
- [LIVE_SOURCE_REPORT.json](file:///D:/Intership%20Mailer/autocoldmailer/docs/LIVE_SOURCE_REPORT.json) — Real live HTTP probe report.
- [BEDROCK_SMOKE_TEST_RESULT.json](file:///D:/Intership%20Mailer/autocoldmailer/docs/BEDROCK_SMOKE_TEST_RESULT.json) — Bedrock smoke test execution log.
- [BEDROCK_MODEL_INVENTORY.md](file:///D:/Intership%20Mailer/autocoldmailer/docs/BEDROCK_MODEL_INVENTORY.md) — 121 Bedrock models catalogued in us-east-1.
