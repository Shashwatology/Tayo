# TAYO — BETA COHORT USER VALUE SURVEY
**Lightweight Value Measurement Protocol for 10 Real Beta Students**  
*Master Engineering Directive V16.0*  
*Date: 2026-10-07*

---

## 1. Survey Objective & Methodology

This survey is administered to every beta student upon completion of their first full journey through discovery, match inspection, action planning, and outreach drafting.

- **Zero Fabricated Responses**: No responses are simulated or pre-populated. Responses will only be entered when actual students complete the evaluation.
- **Privacy Guaranteed**: Only authenticated user IDs are mapped; no sensitive resume details or external identifiers are collected.
- **Delivery**: Administered digitally via the feedback API (`POST /api/v1/feedback` with context `BETA_SURVEY`) or conducted as a 10-minute structured debrief interview.

---

## 2. Standard Questionnaire

### Part I: Discovery & Trust (Quantitative 1-5 + Yes/No)

1. **Discovery Novelty**:
   > *"Did TAYO help you discover a research laboratory, fellowship, or internship opportunity you would otherwise have missed?"*
   - Options: `[ ] Yes, completely new` | `[ ] Somewhat familiar` | `[ ] No, already knew it`
   - Metric: Novel Opportunity Discovery Rate

2. **Provenance & Trust**:
   > *"Did the 'Why TAYO?' rationale and specific paper/faculty citations make the recommendation more trustworthy than a standard job board?"*
   - Scale: `1 (Not at all trustworthy) -> 5 (Highly trustworthy and grounded)`
   - Metric: Grounded Provenance Trust Score

3. **Actionability of Gap Analysis**:
   > *"Did the gap analysis identify specific missing skills or project requirements that were clear and actionable?"*
   - Scale: `1 (Vague/irrelevant) -> 5 (Highly actionable and precise)`
   - Metric: Gap Analysis Utility Rating

4. **Action Plan Progress**:
   > *"Did the step-by-step action plan help you make tangible progress toward applying?"*
   - Scale: `1 (Unhelpful checklist) -> 5 (Empowering roadmap)`
   - Metric: Action Roadmap Utility Rating

5. **Efficiency & Time Savings**:
   > *"Compared to manual research across university departmental websites, how much time did TAYO save you?"*
   - Options: `[ ] 0 hours` | `[ ] 1-2 hours` | `[ ] 3-5 hours` | `[ ] 5+ hours`
   - Metric: Estimated Hours Saved per Search Session

---

### Part II: Retention & Willingness to Recommend

6. **Repeated Usage**:
   > *"Would you use TAYO again during your next application cycle?"*
   - Options: `[ ] Definitely yes` | `[ ] Probably yes` | `[ ] Unsure` | `[ ] Probably not` | `[ ] Definitely not`
   - Metric: Intent-to-Return Rate

7. **Net Promoter Intent**:
   > *"How likely are you to recommend TAYO to a fellow researcher or classmate seeking a lab attachment?"*
   - Scale: `0 (Extremely unlikely) -> 10 (Extremely likely)`
   - Metric: Net Promoter Score (NPS)

---

### Part III: Qualitative Product Learning

8. **Highest-Value Capability**:
   > *"What was the single most valuable part of using TAYO?"*
   - Text Response
   - Tag Categories: `EVIDENCE_CITATIONS`, `DISCOVERY_RADAR`, `MATCH_FIT_BREAKDOWN`, `GAP_ANALYSIS`, `ACTION_PLAN`, `OUTREACH_DRAFTER`

9. **Least-Useful Capability / Friction Point**:
   > *"What was the least useful feature or most frustrating friction point?"*
   - Text Response
   - Tag Categories: `NAVIGATION_CONFUSION`, `STALE_OPPORTUNITY`, `INACCURATE_MATCH`, `SLOW_DISCOVERY`, `GENERIC_DRAFT`

10. **The Indispensability Question (PMF Anchor)**:
    > *"What single capability would make TAYO indispensable to your academic career?"*
    - Text Response

---

## 3. Results Registry (Real Beta Cohort Only)

| User ID | Date | Novel Discovery | Trust (1-5) | Gaps (1-5) | Hours Saved | Repeat Intent | NPS (0-10) | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `BETA-01` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-02` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-03` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-04` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-05` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-06` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-07` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-08` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-09` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |
| `BETA-10` | *Pending* | - | - | - | - | - | - | AWAITING ONBOARDING |

*Audit Note: All entries default to Pending until real student participants complete the questionnaire.*
