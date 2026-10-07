# TAYO — BETA OPERATOR GUIDE
**Standard Operating Procedures for Onboarding and Supporting 10 Real Beta Students**  
*Master Engineering Directive V16.0*  
*Date: 2026-10-07*

---

## 1. Beta Cohort Scope & Target Profile

The TAYO V16 Beta Cohort is strictly sized for **10 Authentic Students / Researchers**.

### Candidate Selection Criteria:
1. **Target Population**: Undergraduate upperclassmen, master's students, or pre-doctoral scholars seeking research internships, university attachments, lab appointments, or prestigious fellowships (e.g., NSF REU, Stanford SAIL, MIT CSAIL, CERN, Max Planck).
2. **Prerequisites**: Must possess an authentic, single-document Curriculum Vitae or Resume (PDF format) with real projects, technical skills, and coursework.
3. **Commitment**: Willingness to test the complete user journey, inspect citations, use action plans, and submit qualitative feedback.

---

## 2. Beta User Onboarding Protocol

```
SIGN UP
   ↓
UPLOAD CV (PDF)
   ↓
REVIEW EXTRACTED PROFILE
   ↓
LAUNCH DISCOVERY
   ↓
INSPECT CANDIDATE EVIDENCE
   ↓
REVIEW MATCH FIT & GAPS
   ↓
EXECUTE ACTION PLAN
   ↓
REVIEW OUTREACH DRAFT
   ↓
SUBMIT STRUCTURED FEEDBACK
   ↓
RECORD OUTCOME (APPLIED, INTERVIEW, etc.)
```

### Step-by-Step Operator Instructions:

1. **Account Registration**:
   - Operator directs the student to the registration screen (`/signup`).
   - Student creates an account using their institutional or personal email and a strong password (hashed with PBKDF2-HMAC-SHA256, 600,000 iterations).
   - Session receives a 60-minute access token and rotating 30-day refresh token.

2. **Curriculum Vitae Ingestion**:
   - Student navigates to `/onboarding` and uploads their real PDF resume.
   - System executes document parsing and deterministic/AI entity extraction (Groq LPU / Google Gemini).
   - Verify: Student profile receives verified skill claims, project anchors, and a quality score.

3. **Opportunity Discovery**:
   - Student navigates to `/opportunities` and enters their primary research interest (e.g., *"Reinforcement Learning in Robotics"*, *"Autonomous Agent Architectures"*, *"Computational Biology"*).
   - System routes across Tavily, Exa, OpenAlex, and Firecrawl to retrieve deduplicated opportunities.

4. **Evidence & Fit Inspection**:
   - Student clicks an opportunity card to view `/opportunities/[id]`.
   - Student inspects the 4-component fit breakdown (Overall, Skill, Research, Eligibility) and reviews the specific citations linking their CV to lab publications.

5. **Action Plan Execution**:
   - Student reviews the gap analysis and structured action roadmap (`/matches/[id]/action-plan`).
   - Student marks finished preparatory milestones as `COMPLETED`.

6. **Outreach Draft Customization & Human Approval**:
   - Student opens `/outreach` to review the synthesized correspondence draft.
   - Student performs inline edits on subject and body.
   - Student triggers the Human Approval Gate modal and signs off on the draft.
   - **Crucial Policy**: Outreach is NEVER automatically sent. `AUTO_SEND=false` is permanently locked. Student copies approved draft into their personal email client.

7. **Submitting Feedback**:
   - Student uses the feedback trigger on the navigation bar or match view to submit structured feedback (`POST /api/v1/feedback`).
   - Categories: `useful`, `highly_useful`, `confusing`, `inaccurate`, `irrelevant`, `bug`, `feature_request`.

8. **Recording Real-World Outcomes**:
   - When the student takes action, they record the status via `/outcomes`:
     `APPLIED`, `INTERVIEW`, `OFFER`, `REJECTED`, or `NO_REPLY`.

---

## 3. Privacy & Data Handling Guarantees

- **No Public Leaks**: Candidate resumes are processed locally in `data/uploads/` and never indexed publicly.
- **Sanitized Cloud Calls**: Only extracted, sanitized research text is sent to LLM providers for synthesis; zero permanent retention agreements apply.
- **Analytics Isolation**: Local telemetry (`data/events.jsonl`) records only event names and metadata IDs; raw resumes, passwords, and private correspondence bodies are strictly excluded.

---

## 4. Support & Bug Triage Procedures

- **Real-Time Support**: Operator monitors incoming entries via `GET /api/v1/dashboard/admin/beta-summary` and `data/events.jsonl`.
- **Reporting False Matches**: If a student flags a match as irrelevant or inaccurate, the operator captures:
  1. Student User ID
  2. Opportunity ID and Title
  3. Calculated Fit Score and Why-Matched rationale
  4. Specific student critique
- The operator logs the incident into [docs/TAYO_BETA_BUG_TRIAGE.md](file:///d:/Intership%20Mailer/docs/TAYO_BETA_BUG_TRIAGE.md).
