# TAYO — V15 BETA USER ACCEPTANCE TESTING (UAT) PROTOCOL
**Cohort Target:** Exactly 10 Real Student / Graduate Researchers  
**Version:** V15.0  
**Date:** 2026-10-07  
**Rule:** Zero Fabricated Personas. Zero Synthetic Metrics.  

---

## 1. Beta Cohort Onboarding Checklist

Each candidate in the 10-student cohort executes the following 10-milestone lifecycle:

```
[M1] Account Created (/signup)
  ↓
[M2] Resume Uploaded (/onboarding)
  ↓
[M3] Profile Intelligence Inspected (Skills & Publications verified)
  ↓
[M4] First Discovery Run Executed (Multi-source query)
  ↓
[M5] Opportunity Card Inspected on Radar (/opportunities)
  ↓
[M6] "Why TAYO?" Evidence Inspected (/opportunities/[id])
  ↓
[M7] Match Breakdown Verified (Skill, Research, Eligibility fit)
  ↓
[M8] Action Plan Roadmap Step Toggled (/action-plans)
  ↓
[M9] Outreach Draft Reviewed & Edited (/outreach)
  ↓
[M10] Human Approval Gate or Micro-Feedback Submitted (/feedback)
```

---

## 2. Beta Evaluation Metrics Framework

Per Directive V15, target figures are not fabricated as pre-achieved. During the live beta, the operator records the following grounded telemetry:

### 1. Activation
- **Funnel Conversion**: % of invited candidates who complete `signup` → `onboarding` → `profile verified`.
- **Parsing Accuracy**: Number of candidate-reported missing skills/publications out of total extracted.

### 2. Engagement & Radar Utility
- **Opportunities Inspected**: Mean number of opportunity detail views per session.
- **Evidence Click-Through**: Number of citations or source links clicked by candidate to verify institutional backing.
- **Discovery Trigger Frequency**: Number of interactive research discovery passes run per user.

### 3. Decision Utility
- **Match Fit Trust**: Ratio of matches rated `useful` vs `inaccurate` in student feedback.
- **Roadmap Completion**: Number of action plan milestones toggled to `COMPLETED`.

### 4. Outreach Grounding
- **Draft Edit Distance**: Character change delta between TAYO-generated draft and final student-edited draft.
- **Approval Rate**: Proportion of drafts approved vs rejected by students via `HumanApprovalGate`.
- **Safety Compliance**: 100% confirmation of `AUTO_SEND=false` (zero unsolicited cold emails sent).

---

## 3. Candidate Support & Bug Reporting Procedure

- **In-App Micro-Feedback**: Students can submit contextual feedback directly via `/api/v1/feedback`.
- **Operator Direct Channel**: Dedicated operator Slack/email for urgent blocking issues.
- **Triage Priority**:
  - `P0`: Authentication failure, profile loss, or unauthorized data exposure (immediate fix).
  - `P1`: Model JSON parsing failure or provider timeout (fallback activation).
  - `P2`: Formatting or UI visual layout issues (next release).
