# TAYO — REAL-WORLD APPLICATION OUTCOME TRACKING SPECIFICATION
**Architecture, Data Schema, and API Specification for Real Application Milestones**  
*Master Engineering Directive V16.0 — Phase 11*  
*Date: 2026-10-07*

---

## 1. Purpose & Non-Negotiable Rules

The ultimate metric of TAYO is not page views, tokens consumed, or match scores calculated—it is whether students submit real applications and achieve tangible outcomes (interviews, research attachments, and offers).

### Strict Boundary Rules:
1. **Zero Automated Outcome Inference**: TAYO does NOT automatically infer or guess whether a user was interviewed or rejected. Outcomes are recorded strictly through explicit student self-reporting.
2. **Zero Fabricated Outcomes**: No default or synthetic outcomes are seeded.
3. **Audit Trail**: Every outcome event writes an immutable security record to `audit_logs` and an anonymous product metric to `data/events.jsonl`.

---

## 2. Permitted Outcome Statuses

Every recorded outcome must adhere to one of the five canonical states:

| Outcome Status | Meaning & User Context | Funnel Milestone |
| :--- | :--- | :---: |
| **`APPLIED`** | Student submitted formal application package, portal form, or approved outreach to faculty PI. | Execution |
| **`INTERVIEW`** | Faculty PI or lab committee invited student for screening, technical interview, or lab presentation. | Milestone |
| **`OFFER`** | Student received formal offer of research appointment, fellowship, or lab attachment. | Success |
| **`REJECTED`** | Formal notification of non-selection received from program. | Resolution |
| **`NO_REPLY`** | 30+ days elapsed following submission without faculty acknowledgment. | Resolution |

---

## 3. Data Model Schema (`application_outcomes`)

Implemented in `app/models.py`:

```sql
CREATE TABLE application_outcomes (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
    outcome_status VARCHAR(50) NOT NULL,
    organization_name VARCHAR(255),
    role_title VARCHAR(255),
    notes TEXT,
    applied_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);
CREATE INDEX ix_application_outcomes_user_id ON application_outcomes(user_id);
CREATE INDEX ix_application_outcomes_opportunity_id ON application_outcomes(opportunity_id);
```

---

## 4. API Endpoints

### 1. Record Real-World Outcome
- **Method**: `POST /api/v1/outcomes`
- **Authentication**: `Bearer <access_token>`
- **Request Body**:
  ```json
  {
    "opportunity_id": 21,
    "outcome_status": "APPLIED",
    "organization_name": "MIT CSAIL",
    "role_title": "Visiting Researcher in Embodied AI",
    "notes": "Submitted official lab packet with grounded project evidence.",
    "applied_at": "2026-10-07T10:00:00Z"
  }
  ```
- **Response**: HTTP 201 Created with full `ApplicationOutcomeResponse`.

### 2. List User Outcomes
- **Method**: `GET /api/v1/outcomes`
- **Query Parameter**: `status_filter` (optional: `APPLIED`, `INTERVIEW`, `OFFER`, `REJECTED`, `NO_REPLY`)
- **Authentication**: `Bearer <access_token>`
- **Response**: HTTP 200 OK with ordered array of outcomes.

---

## 5. Aggregated Operator Metrics

Operator monitoring is exposed via `GET /api/v1/dashboard/admin/beta-summary`.
The response contains the `outcomes_breakdown`:
```json
{
  "total_recorded_outcomes": 0,
  "outcomes_breakdown": {
    "APPLIED": 0,
    "INTERVIEW": 0,
    "OFFER": 0,
    "REJECTED": 0,
    "NO_REPLY": 0
  }
}
```
*Zero synthetic numbers: values represent exact database records.*
