<div align="center">

# TAYO

**Agentic Career & Research Opportunity Intelligence Platform**

*"Your next move, intelligently mapped."*

[![Backend: FastAPI](https://img.shields.io/badge/Backend-FastAPI%200.141-009688.svg?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![Frontend: Next.js](https://img.shields.io/badge/Frontend-Next.js%2016-black.svg?style=flat-square&logo=next.js)](https://nextjs.org)
[![Python: 3.13](https://img.shields.io/badge/Python-3.13-3776AB.svg?style=flat-square&logo=python)](https://python.org)
[![TypeScript: 5.x](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=flat-square)](LICENSE)
[![Status: Beta Readiness](https://img.shields.io/badge/Status-V16%20Beta%20Ready-success.svg?style=flat-square)](#current-technical-status)

</div>

---

## 1. Executive Overview

**TAYO** is an open-source, evidence-grounded career and research intelligence system designed for undergraduate students, graduate researchers, and early-career engineers targeting competitive appointments: research fellowships, laboratory attachments, predoctoral programs, and specialized industry internships.

Conventional job boards and career platforms operate on an outdated paradigm: scrape unstructured job descriptions, push keyword-stuffed resumes, and blast generic cold emails. This generates high-volume spam that professors and hiring managers discard, while qualified candidates—especially from non-target institutions—struggle to articulate their genuine qualifications.

TAYO reverses this architecture. **The candidate is the anchor, not the job posting.** By synthesizing raw academic artifacts (CVs, publications, transcripts, and codebases) into a verifiable semantic profile, TAYO evaluates live academic openings across multi-dimensional criteria, diagnoses skill and prerequisite gaps, formulates tailored bridging plans, and drafts personalized correspondence—enforcing an irreversible **Human Approval Gate** before any external action is permitted.

---

## 2. Problem Statement & Research Motivation

High-stakes academic and research recruitment suffers from structural asymmetry:

1. **Information Fragmentation:** Over 80% of elite research attachments and lab appointments are never indexed on commercial job portals. They exist on lab group pages, departmental news feeds, NSF REU portals, or grant announcements.
2. **Cold Outreach Degradation:** Faculty receive dozens of automated, template-based emails daily. Legitimate inquiries with genuine alignment are lost in the noise.
3. **Prerequisite Ambiguity:** Candidates frequently fail to assess whether they satisfy hard prerequisites (e.g., mathematical maturity, specific framework familiarity, or publication standards), leading to misaligned applications and rejection without actionable feedback.
4. **Hallucination Risk in Generic AI:** Generalist LLMs generate plausible-sounding but ungrounded claims about candidate experience, introducing ethical risks and credibility collapse.

---

## 3. The TAYO Solution: Evidence-First Intelligence

TAYO replaces blind application submission with an end-to-end, deterministic intelligence lifecycle:

```mermaid
flowchart LR
    A[Raw Artifacts\nCV / Papers / Code] --> B[Profile Ingestion &\nSemantic Synthesis]
    B --> C[Landscape Discovery\nTavily / Exa / OpenAlex]
    C --> D[Multi-Factor\nMatch Engine]
    D --> E[Prerequisite Gap Analysis\n& Action Plan]
    E --> F[Contextual Outreach\nDrafting]
    F --> G{Mandatory Human\nApproval Gate}
    G -- Approved --> H[Outcome Tracking\n& Learning Loop]
    G -- Rejected / Edited --> F
```

### Core Tenets

- **Dignity over Volume:** Prioritize 5 deeply aligned, high-probability applications over 500 blind blasts.
- **Provenance over Assertion:** Every capability claim must cite an underlying artifact, repository, or verified transcript entry.
- **Agency over Automation:** Autonomous agents research, verify, and draft; **the human user retains sole decision-making authority.**

---

## 4. End-to-End Candidate Lifecycle

The platform executes a 10-stage verified lifecycle:

| Stage | Subsystem | Description |
| :--- | :--- | :--- |
| **1. Identity & Auth** | `app/security.py` | JWT session management with single-use refresh token rotation and family replay revocation. |
| **2. Artifact Ingestion** | `app/routers/onboarding.py` | Upload of CVs (PDF/Text) with multi-page parsing and zero-loss text extraction. |
| **3. Profile Synthesis** | `app/agents/profile_synthesizer.py` | Extraction of education, publications, technical competencies, and project evidence into structured models. |
| **4. Discovery Pipeline** | `app/discovery/scheduler.py` | Multi-source crawling across NSF REU, university lab sites, and research search engines. |
| **5. Entity Verification** | `app/agents/opportunity/manager.py` | Deduplication, URL validation, institution normalization, and freshness classification (`CURRENT`, `STALE`, `ARCHIVED`). |
| **6. Multi-Factor Match** | `app/agents/matching.py` | 8-dimension scoring: research alignment, technical overlap, academic eligibility, prerequisite satisfaction, and trajectory fit. |
| **7. Gap Analysis** | `app/agents/gap_analysis.py` | Explicit identification of unmet prerequisites, missing technical proficiencies, and targeted bridge recommendations. |
| **8. Outreach Drafting** | `app/agents/outreach_drafter.py` | Tailored correspondence citing specific faculty publications and candidate project evidence. |
| **9. Human Approval Gate** | `app/agents/approval_gate.py` | Cryptographically signed approval barrier. Cold dispatch is blocked; automated external send is hardcoded `OFF`. |
| **10. Outcome Tracking** | `app/routers/opportunities.py` | Zero-PII application status tracking (`APPLIED`, `INTERVIEW`, `OFFER`, `REJECTED`, `NO_REPLY`) feeding aggregate retention analytics. |

---

## 5. System Architecture

TAYO is structured as a decoupled monorepo comprising a high-throughput Python backend and a modern Next.js client.

```
┌─────────────────────────────────────────────────────────────────┐
│                    TAYO Client (Next.js 16)                     │
│  React 19 • Tailwind CSS • Lucide Icons • Static & SSR Routes   │
└────────────────────────────────┬────────────────────────────────┘
                                 │ HTTP / REST (JWT Auth)
┌────────────────────────────────▼────────────────────────────────┐
│                  TAYO Core API (FastAPI 0.141)                  │
│  Lifespan Management • Routers • Dependency Injection • Pydantic │
└──────┬──────────────────┬───────────────────┬───────────────────┘
       │                  │                   │
┌──────▼──────┐   ┌───────▼────────┐   ┌──────▼────────┐
│  Database   │   │  AI Gateway    │   │ Intelligence  │
│ SQLAlchemy  │   │ Multi-Provider │   │  Integrations │
│ SQLite / PG │   │ Cost Governor  │   │ Search & Web  │
└─────────────┘   └────────────────┘   └───────────────┘
```

### Backend Components (`autocoldmailer/`)
- **FastAPI 0.141.1:** Asynchronous REST API serving 51 operations across authentication, onboarding, discovery, matching, and telemetry.
- **SQLAlchemy 2.0:** Relational ORM supporting dual-engine topology: zero-config SQLite for local development and PostgreSQL for containerized staging.
- **Alembic:** Structured database schema migrations.
- **APScheduler:** Background scheduler orchestrating recurring discovery passes and cache invalidations.

### Frontend Components (`tayo-web/`)
- **Next.js 16.3.8 (Turbopack):** Modern server and client components utilizing App Router architecture.
- **Tailwind CSS & Design System:** Curated dark mode aesthetics, glassmorphic surfaces, semantic tokens, and responsive layouts.
- **Interactive Workspaces:** Comprehensive interfaces for profile overview, match inspection, evidence drawers, and draft approvals.

---

## 6. AI Architecture & Cost Governance

TAYO features a unified, multi-provider abstraction layer designed to prevent vendor lock-in while maintaining strict cost and latency boundaries.

```
                  ┌───────────────────────────────┐
                  │       AI Gateway Router       │
                  │   Circuit Breaker & Fallback  │
                  └──────────────┬────────────────┘
                                 │
     ┌──────────────────┬────────┴─────────┬──────────────────┐
     ▼                  ▼                  ▼                  ▼
┌──────────────┐ ┌──────────────┐ ┌────────────────┐ ┌────────────────┐
│Google Gemini │ │     Groq     │ │  Local Ollama  │ │  OpenRouter    │
│Flash 2.0/Lite│ │ LPU Inference│ │ Zero External  │ │ Multi-Provider │
│(Primary Free)│ │ (Fast Tier)  │ │     Cost       │ │    Gateway     │
└──────────────┘ └──────────────┘ └────────────────┘ └────────────────┘
```

### Model Routing Matrix
- **Google Gemini (`gemini-2.0-flash` / `gemini-3.5-flash-lite`):** Primary provider for dense document ingestion, CV parsing, and complex match reasoning.
- **Groq (`llama-3.3-70b-versatile` / `qwen-3.8-27b`):** Ultra-low-latency provider for real-time draft generation and classification.
- **Local Ollama (`llama3.2` / `mistral`):** Air-gapped, zero-cost private runtime for offline operations.
- **Amazon Bedrock (Claude 3.5 Sonnet / Haiku):** Enterprise cloud adapter (configurable for production VPCs).

### Cost Control & Safety Guardrails
- **Circuit Breaker:** Automatic invocation termination if daily or monthly spending limits are reached (`MAX_DAILY_AI_COST`, `MAX_MONTHLY_AI_COST`).
- **Global Kill Switch:** `AI_KILL_SWITCH=true` instantly freezes all external inference calls, returning deterministic fallback responses.
- **Rate-Limiter:** Per-user daily token allocations prevent abusive request patterns.

---

## 7. External Intelligence Providers

TAYO integrates with specialized search engines and academic APIs:

| Provider | Purpose | Fallback / Redundancy |
| :--- | :--- | :--- |
| **Tavily** | Search engine optimized for research queries and LLM context extraction. | In-memory cache & simulated heuristics |
| **Exa AI** | Neural search discovering laboratory pages and faculty research announcements. | Domain-filtered web fallback |
| **Firecrawl** | Clean markdown and DOM extraction from unformatted academic sites. | Readability parser |
| **OpenAlex** | Academic metadata API tracking professor publications and research velocity. | Graceful empty-citation fallback |
| **USAJobs** | Federal research appointments and national laboratory openings. | Mock catalog |
| **Resend** | Transactional system notifications (verification emails, system alerts). | Sandbox mode |

---

## 8. Safety, Privacy & Zero-PII Policy

TAYO is engineered around uncompromising safety and privacy controls:

1. **Permanently Disabled Auto-Sending:** `AUTO_SEND=false` is enforced in source code. TAYO cannot send unsolicited outbound emails under any operational condition.
2. **Mandatory Human Sign-Off:** Outreach correspondence is saved in draft state. Candidates must manually review, edit, and approve correspondence via the UI.
3. **Zero-PII Analytics:** Product telemetry records aggregate lifecycle states (`signup_completed`, `match_viewed`, `outcome_recorded`). Candidate names, emails, resume excerpts, and personal notes are filtered before logging.
4. **Tenant Isolation:** All database queries enforce user isolation through parameterized scoping (`WHERE user_id = :current_user_id`).
5. **Session Revocation:** JWT refresh tokens employ SHA-256 hashed rotation. If an expired or replayed token is detected, the entire token family is invalidated.

---

## 9. Current Technical Status

| Metric | Status | Details |
| :--- | :--- | :--- |
| **Codebase Version** | **V16.0** | Feature freeze instituted; production hardening & beta instrumentation complete. |
| **Backend Test Suite** | **102 / 102 Tests Passing** | Pytest 9.1.1, Ruff linting 100% clean, MyPy type checks passing across 100 modules. |
| **Frontend Compilation** | **10 / 10 Routes Clean** | Next.js Turbopack build verified; zero TypeScript or linting errors. |
| **Database Architecture** | **46 Tables Active** | SQLite local schema verified; PostgreSQL migration DDL tested via Alembic. |
| **AI Conformance** | **100% Pydantic Valid** | Structured JSON outputs benchmarked against live providers with zero validation errors. |
| **Beta Cohort Status** | **Recruitment Ready** | Operational protocols authored (`docs/TAYO_BETA_OPERATOR_GUIDE.md`); zero synthetic data fabricated. |

---

## 10. Repository Structure

```
.
├── autocoldmailer/             # Python Backend (FastAPI Core)
│   ├── app/
│   │   ├── agents/             # Autonomous agents (matching, research, gap analysis)
│   │   ├── ai/                 # Multi-provider AI gateway, cost tracking, model routing
│   │   ├── analytics/          # Zero-PII telemetry and event tracking
│   │   ├── discovery/          # Discovery engine and scheduler
│   │   ├── integrations/       # External API clients (Tavily, Exa, Firecrawl, etc.)
│   │   ├── routers/            # FastAPI HTTP route handlers
│   │   ├── services/           # Domain business logic
│   │   ├── sources/            # Opportunity scrapers and extractors
│   │   ├── database.py         # SQLAlchemy engine and session management
│   │   ├── main.py             # FastAPI lifespan and application definition
│   │   ├── models.py           # 46 SQLAlchemy ORM models
│   │   ├── schemas.py          # Pydantic request/response validation schemas
│   │   └── security.py         # Password hashing, JWT creation, token rotation
│   ├── migrations/             # Alembic database migrations
│   ├── scripts/                # Verification harnesses and operational scripts
│   ├── tests/                  # Pytest test suite (102 tests)
│   ├── alembic.ini             # Database migration configuration
│   ├── docker-compose.yml      # Multi-container orchestration (API, PG, n8n)
│   ├── Dockerfile              # Backend production container specification
│   ├── pyproject.toml          # Ruff and tool configuration
│   └── requirements.txt        # Python dependencies
│
├── tayo-web/                   # Frontend Application (Next.js 16)
│   ├── public/                 # Static assets and brand SVG lockups
│   ├── src/
│   │   ├── app/                # Next.js App Router pages (onboarding, opportunities, etc.)
│   │   ├── components/         # Reusable UI elements, motion primitives, hero sections
│   │   └── lib/                # API client, auth context, styling utilities
│   ├── Dockerfile              # Multi-stage production container specification
│   ├── next.config.ts          # Next.js configuration
│   ├── package.json            # Node.js dependencies and build scripts
│   └── tsconfig.json           # TypeScript compiler configuration
│
├── docs/                       # Engineering Specifications & Research Manifests
│   ├── ARCHITECTURE.md         # Full system architecture documentation
│   ├── DATABASE_SCHEMA.md      # Canonical schema reference across all tables
│   ├── TAYO_MASTER.md          # Master engineering directive and specifications
│   ├── TAYO_V16_BETA_VALIDATION_REPORT.md # V16 validation and testing report
│   └── ...                     # Complete library of product and operator specifications
│
├── .gitignore                  # Monorepo ignore specification
└── README.md                   # Repository overview (this document)
```

---

## 11. Quickstart & Local Setup

### Prerequisites

- **Python:** 3.12 or 3.13
- **Node.js:** 20.x or 22.x (with `npm`)
- **Git**

### 1. Clone the Repository

```bash
git clone https://github.com/Shashwatology/Tayo.git
cd Tayo
```

### 2. Backend Setup

```bash
cd autocoldmailer

# Create and activate virtual environment
python -m venv .venv

# On Linux/macOS:
source .venv/bin/activate
# On Windows (PowerShell):
.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env to add your free Gemini or Groq API keys

# Apply database migrations
alembic upgrade head

# Start FastAPI server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API documentation will be available at `http://localhost:8000/docs`.

### 3. Frontend Setup

In a separate terminal:

```bash
cd tayo-web

# Install dependencies
npm install

# Start Next.js development server
npm run dev
```

Access the web interface at `http://localhost:3000`.

---

## 12. Verification & Testing

TAYO includes comprehensive verification suites spanning type correctness, code quality, and end-to-end integration.

```bash
# In autocoldmailer directory:

# 1. Run unit and integration tests
pytest -q

# 2. Perform static type checking
mypy app

# 3. Check code style and formatting
ruff check app tests scripts

# In tayo-web directory:

# 4. Verify TypeScript compilation and production build
npm run build
```

---

## 13. Roadmap & Planned Enhancements

- [x] **V14:** Full multi-stage candidate journey integration.
- [x] **V15:** Multi-provider AI abstraction, intelligence API integration, and security baseline.
- [x] **V16:** JWT refresh rotation, zero-PII outcome tracking, aggregate beta dashboard.
- [ ] **V17:** Controlled 10-user real beta cohort onboarding and qualitative UAT review.
- [ ] **V18:** Self-hosted embedding store for local semantic retrieval over published papers.
- [ ] **V19:** Native Docker Compose staging deployment on cloud compute.

---

## 14. Contributing

Contributions are welcomed from researchers, students, and engineers interested in ethical, candidate-centric intelligence.

1. Fork the repository.
2. Create your feature branch (`git checkout -b feature/opportunity-evaluator`).
3. Ensure all tests and linters pass (`pytest -q`, `mypy app`, `ruff check app`).
4. Commit your changes using conventional commit messages (`git commit -m 'feat: add lab website parser'`).
5. Push to the branch (`git push origin feature/opportunity-evaluator`).
6. Open a Pull Request with a clear rationale and verification logs.

---

## 15. License

This project is licensed under the Apache License, Version 2.0. See the [LICENSE](LICENSE) file for details.

---

<div align="center">
<sub>Built with precision for students, researchers, and engineers navigating competitive opportunities.</sub>
</div>
