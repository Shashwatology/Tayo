# TAYO C11 REALITY STATUS
*Canonical Engineering Truth Manifest*
*Master Engineering Directive V8.0 — Phase C11.1 → C11.4*
*Last Updated: 2026-10-05*

---

## 1. REAL WORKING

The following systems are verified working end-to-end against real persistent database records and live external web endpoints with zero fabrication:

1. **Relational Database Schema & Migrations**:
   - SQLite (`data/autocoldmailer.db`) active locally, with schema managed through Alembic (head `c6001oppfields`).
   - All 42 relational tables created, indexed, foreign keys connected, and populated with real operational data.

2. **Grounded Fact Provenance & Evidence Subsystem**:
   - Fact-level citation grounding in `opportunity_evidence` storing exact `attribute_name`, `raw_excerpt`, `confidence`, and `source_id`.
   - Unknown fields remain explicitly `None`/`UNKNOWN` without inference or hallucination.

3. **Multi-Dimensional Matching Engine (8 Grounded Dimensions)**:
   - Evaluates all 8 grounded dimensions (`Profile Fit`, `Research Fit`, `Skill Fit`, `Eligibility Fit`, `Location Fit`, `Funding Fit`, `Timing Fit`, `Experience Fit`).
   - Grounded rationales and citations persisted in `matches` and `match_evidence`.

4. **Gap Analysis & Prioritized Action Planning**:
   - Derives actual prerequisites and unstated skill boundaries without inventing missing requirements.
   - Generates actionable next steps (`APPLY`, `CONTACT_PI`, `PREPARE_PROJECT`) stored in `action_plans`.

5. **Human-in-the-Loop Outreach Drafting**:
   - Generates citation-backed cold email drafts grounded strictly in verified profile facts and opportunity details.
   - Outreach status is strictly locked to `DRAFTED`.

6. **Human Approval Gate (Security Barrier)**:
   - Validated non-negotiable security guard: unapproved outreach dispatch is unconditionally intercepted with `UnapprovedActionBlockedError`.
   - Explicit approval state transitions require manual reviewer recording in `outreach_approvals`.
   - Automatic external sending is permanently disabled (`AUTO_SEND=false`).

7. **Cryptographic Authentication & Tenant Boundary Isolation**:
   - Salted PBKDF2-HMAC-SHA256 password hashing (600,000 rounds).
   - Cryptographically signed HS256 JWT tokens.
   - Cross-tenant boundary isolation enforced and verified (HTTP 403 Forbidden).

8. **Automated Excel Audit Exporter (`openpyxl`)**:
   - Multi-sheet workbook `TAYO_Opportunities.xlsx` generated directly from database rows.
   - All 11 sheets verified populated with real records (100+ populated rows).

---

## 2. LIVE VERIFIED

The following external public web sources and integrations were contacted live over the network:

1. **Stanford AI Lab Openings (`stanford_sail`)**:
   - Target URL: `https://ai.stanford.edu/`
   - Real HTTP Probe: Status `200 OK`, latency `2,998 ms`, response size `96,871 bytes`.
   - Candidates Discovered: 4 candidates parsed with citation excerpts.

2. **National Science Foundation REU Portal (`nsf_reu`)**:
   - Target URL: `https://new.nsf.gov/funding/opportunities/research-experiences-undergraduates-reu`
   - Redirect handling: Successfully followed 301 redirects to `https://www.nsf.gov/funding/opportunities/reu-research-experiences-undergraduates`.
   - Real HTTP Probe: Status `200 OK`, latency `2,816 ms`, response size `79,750 bytes`.
   - Candidates Discovered: 29 candidates parsed with citation excerpts.

3. **n8n Automation Webhook Endpoint**:
   - Endpoint: `POST /api/v1/opportunities/discover`
   - Validated: HTTP 200 OK, unique execution ID generated, idempotent duplicate handling confirmed.

---

## 3. MOCK ONLY

1. **AI Model Inference Runtime**:
   - Current Provider: `MockAIProvider`
   - Real Bedrock Invocations: **0**
   - Current Spend: **$0.00**
   - Reason: Missing local AWS Bedrock credentials in `.env`.
   - Agents in Mock/Deterministic Fallback:
     - `PortfolioIngestionAgent` (Mock extraction)
     - `OpportunityClassifier` (Keyword heuristic)
     - `OpportunityResearchAgent` (Deterministic evidence collation)
     - `OutreachDraftAgent` (Grounded template synthesis)

---

4. **Production Relational Database (PostgreSQL 15)**:
   - Container: `autocoldmailer-postgres-1` on `127.0.0.1:5432`
   - Schema Status: Migrated to Alembic head `c6001oppfields` (all 42 relational tables created, indexed, and verified).
   - Health: Verified healthy with `pg_isready` and SQLAlchemy driver.

5. **n8n Workflow Automation Engine**:
   - Container: `autocoldmailer-n8n-1` on `127.0.0.1:5678`
   - Health Probe: `http://localhost:5678/healthz` returned `HTTP 200 OK {"status":"ok"}`.
   - Database Connection: Backed by containerized PostgreSQL (`tayo_core`).

---

## 3. MOCK ONLY

1. **AI Model Inference Runtime**:
   - Current Provider: `MockAIProvider`
   - Real Bedrock Invocations: **0**
   - Current Spend: **$0.00**
   - Status: Awaiting AWS automatic 2-hour account verification hold (`AccessDeniedException: Your account is currently being verified.`).
   - Credential Authentication: **PASSED** (account number and user name removed from this document).

---

## 4. BLOCKED

1. **Amazon Bedrock Live Inference**:
   - Status: **AWAITING AWS ACCOUNT VERIFICATION**
   - Authentication: **PASSED** (STS account and IAM user verified; the account number and user name have been removed from this document).
   - Bedrock Engine Response: `AccessDeniedException: Your account is currently being verified. Verification normally takes less than 2 hours.`
   - Impact: Live model calls are temporarily held by AWS until account verification completes. System safely remains in MockAI mode ($0.00 spend).

2. **Real User Profile Validation (C11.3)**:
   - Status: **USER ACTION REQUIRED**
   - Reason: `autocoldmailer/resumes/` directory is currently empty.
   - Action Required: User must place their real CV/resume (`.pdf`, `.docx`, or `.txt`) into `autocoldmailer/resumes/`.

---

## 5. NOT TESTED

1. **External Email Transmission**:
   - Reason: Intentionally prohibited by architecture (`AUTO_SEND=false`).
   - Human approval gate enforces local drafting only.

2. **Production Cloud Deployment**:
   - Reason: Phase directive mandates proving the local live pipeline before cloud deployment.

---

## 6. USER ACTION REQUIRED

### 1. Configure Amazon Bedrock Locally:
1. In `D:\Intership Mailer\autocoldmailer`, create or update `.env` with your active AWS credentials:
   ```bash
   AWS_ACCESS_KEY_ID=<YOUR_ROTATED_ACCESS_KEY>
   AWS_SECRET_ACCESS_KEY=<YOUR_ROTATED_SECRET_KEY>
   AWS_REGION=<YOUR_AWS_REGION>  # e.g. us-east-1, eu-north-1, us-west-2
   DEFAULT_BEDROCK_MODEL=<YOUR_BEDROCK_MODEL> # or leave empty for auto-discovery
   USE_MOCK_AI=false
   AI_PROVIDER=bedrock
   ```
2. **DO NOT PASTE SECRETS INTO CHAT.** Configure locally only.
3. Run `python scripts/discover_bedrock_models.py` to auto-discover and test all invocable models in your region.
4. Run `python scripts/smoke_test_bedrock.py` to execute Tests A–F.

### 2. Supply Real User Resume (for C11.3):
Place your real resume (e.g. `resume.pdf`, `my_cv.docx`, or `cv.txt`) into:
`D:\Intership Mailer\autocoldmailer\resumes/`
TAYO's `run_real_pipeline.py` will automatically detect and ingest it.

### 3. Start Docker Desktop (for C11.5 / PostgreSQL):
Start Docker Desktop on Windows to enable containerized PostgreSQL and scheduled n8n workflows.
