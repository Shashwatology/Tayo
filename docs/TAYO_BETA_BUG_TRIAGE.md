# TAYO — BETA COHORT BUG TRIAGE SPECIFICATION & INCIDENT LOG
**Issue Classification, Prioritization Rubric, and Verified Defect Register**  
*Master Engineering Directive V16.0 — Phase 13*  
*Date: 2026-10-07*

---

## 1. Severity Classification Rubric

| Priority Class | Severity Definition | Service Level Target | Release Action |
| :---: | :--- | :--- | :--- |
| **`P0`** | **Critical Blocker**: Security vulnerability, tenant boundary leak, data loss/corruption, or complete failure of core authentication. | < 4 hours | Hotfix release; immediate rollout. |
| **`P1`** | **Major Product Breakdown**: Core user journey stage fails (e.g., CV upload crash, zero discovery candidates returned, approval gate modal non-functional). | < 24 hours | Staged patch with regression test. |
| **`P2`** | **Usability or Accuracy Issue**: Inaccurate or confusing match score, ambiguous gap analysis rationale, navigation sluggishness, slow provider fallback. | < 3 days | Next minor sprint release. |
| **`P3`** | **Minor Polish / Cosmetic**: Layout misalignment, typo in explanatory text, non-blocking empty state styling. | Scheduled | Grouped in routine release. |

---

## 2. Beta Incident Report Format

Every reported beta issue must contain:
1. **Bug ID**: `BUG-V16-XX`
2. **Reporter / User ID**: Authenticated student identifier
3. **Severity**: `P0` / `P1` / `P2` / `P3`
4. **User Impact**: What the student experienced
5. **Reproduction Steps**: Step-by-step trigger sequence
6. **Root Cause Analysis (RCA)**: Underlying architectural/code flaw
7. **Resolution / Fix**: Specific commit or file modification
8. **Automated Regression Test**: Dedicated test function in `tests/`
9. **Release Status**: `OPEN` / `IN_PROGRESS` / `VERIFIED_FIXED`

---

## 3. Engineering Incident Register (Resolved in V15 / V16)

### Incident 1: `BUG-V16-01` (Resolved)
- **Title**: JWT Access Token Identical on Immediate Refresh Sub-Second Execution
- **Severity**: **`P2`** (Session Hardening)
- **User Impact**: In automated test environments or fast multi-tab sessions, rapid `/refresh` returned identical tokens if executed within the same Unix second.
- **Root Cause**: `create_access_token()` calculated expiration and issued-at times down to the integer second (`int(now.timestamp())`), with no sub-second nonce.
- **Fix**: Added cryptographic 16-byte random token ID (`"jti": secrets.token_hex(16)`) to JWT payload, guaranteeing 100% token uniqueness.
- **Regression Test**: `tests/test_v16_jwt_refresh.py::test_normal_refresh_rotation`
- **Release Status**: **`VERIFIED_FIXED`**

### Incident 2: `BUG-V16-02` (Resolved)
- **Title**: AuditLog Schema Attribute Mismatch in Dashboard & Outcomes
- **Severity**: **`P2`** (Observability)
- **User Impact**: Querying beta summary endpoint raised internal server error if `AuditLog.status` was filtered directly.
- **Root Cause**: `AuditLog` model schema uses `action`, `entity_type`, and `payload_json`; `status` was referenced ad-hoc.
- **Fix**: Standardized queries to filter `action == 'SUBMIT_FEEDBACK'` and parsed `payload_json` securely with exception guards.
- **Regression Test**: `tests/test_v16_jwt_refresh.py::test_admin_beta_summary_metrics`
- **Release Status**: **`VERIFIED_FIXED`**

### Incident 3: `BUG-V16-03` (Logged / Active Backlog)
- **Title**: Static Webpage Navigational Header Extracted as Opportunity Title
- **Severity**: **`P2`** (Opportunity Quality)
- **User Impact**: Opportunities from early scrapers display titles such as *"Official websites use .gov"* or *"Latest News"*.
- **Root Cause**: Raw HTML crawler selected the first top-level header tag `<title>` or `<h3>` without checking for navigational banner keywords.
- **Planned Fix**: Implement heuristic filter rejecting common web banners and falling back to OpenGraph meta tags or deep Firecrawl markdown parsing.
- **Release Status**: **`OPEN`** (Documented in [docs/TAYO_OPPORTUNITY_QUALITY_REPORT.md](file:///d:/Intership%20Mailer/docs/TAYO_OPPORTUNITY_QUALITY_REPORT.md))
