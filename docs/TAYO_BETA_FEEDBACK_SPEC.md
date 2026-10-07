# TAYO — V15 BETA FEEDBACK SPECIFICATION
**Directive:** Lightweight Student Feedback Mechanism for 10-User Beta Cohort  
**Version:** V15.0  
**Endpoint:** `POST /api/v1/feedback` / `GET /api/v1/feedback`  
**Date:** 2026-10-07  

---

## 1. Overview & Objective

To ensure high-fidelity observation of the first 10 real beta students without introducing heavy external survey widgets or CRM bloat, TAYO embeds a native, grounded feedback mechanism directly into the API and database layer.

Students can provide immediate micro-feedback or qualitative suggestions at key interaction moments (inspecting matches, reviewing evidence, toggling action plans, or drafting outreach).

---

## 2. Feedback Categories Taxonomy

Feedback submissions must specify one of the following 8 standardized categories:

| Category | Definition | Primary Context Trigger |
| :--- | :--- | :--- |
| `confusing` | Explanation, match dimension, or UI step unclear | "Why TAYO?" Evidence Inspector |
| `inaccurate` | Fit score or prerequisite claim contradicted by student's real profile | Match Fit Radar |
| `irrelevant` | Opportunity discovered does not match student's research interests | Opportunity Radar |
| `missing_opportunity` | Known lab opening or grant not indexed by discovery engine | Radar / Search |
| `useful` | Recommended action plan step or match insight was helpful | Action Roadmap |
| `highly_useful` | Generated outreach draft or evidence synthesis was immediately usable | Outreach Review Workspace |
| `bug` | Unexpected error, broken link, or slow response | System Wide |
| `feature_request` | Desired capability not currently present | Dashboard / Onboarding |

---

## 3. Data Schema & Persistence

Every feedback record is stored immutably in the `audit_logs` table (`entity_type="BETA_FEEDBACK"`, `action="FEEDBACK_SUBMITTED"`) and appended to `data/events.jsonl`:

```json
{
  "category": "confusing",
  "comment": "The distinction between Research Fit and Domain Fit was not immediately clear.",
  "rating": 3,
  "opportunity_id": "opp_991823a",
  "context": "MATCH_DETAIL"
}
```

### Fields:
- **`user_id`**: Authenticated UUID of the student (extracted from Bearer JWT).
- **`category`**: Strict taxonomy string from Section 2.
- **`rating`**: Optional 1–5 integer rating.
- **`comment`**: Optional sanitized qualitative text (up to 1,500 characters).
- **`opportunity_id`**: Foreign key to referenced opportunity (if feedback was given in opportunity context).
- **`context`**: Operational context code (`RADAR`, `MATCH_DETAIL`, `ACTION_PLAN`, `OUTREACH`, `GENERAL`).
- **`created_at`**: UTC timestamp.

---

## 4. Privacy & Governance Guarantee

1. **No External Transmission**: Submissions are stored locally in the TAYO staging database and event log.
2. **PII Sanitization**: Comments are stripped of authentication tokens, passwords, and sensitive keys.
3. **No Coercive Tracking**: Feedback is purely opt-in; no invasive screen recording or keystroke logging is conducted.
