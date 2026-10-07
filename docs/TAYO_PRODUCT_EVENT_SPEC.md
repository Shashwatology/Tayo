# TAYO V14 Product Event Specification & Funnel Contract

> **Directive**: Product Event Metrics Architecture (V14.0)  
> **Status**: Internal Specification Defined (PostHog Integration Deferred / `NOT_CONFIGURED`)  
> **Date**: 2026-10-07  
> **Tenant Isolation**: Mandatory. All events must bind `user_id` and `organization_id`.

---

## 1. Executive Summary

This document specifies the internal event taxonomy and analytics contract for the TAYO student journey. Per V14 directives, external telemetry transmission to PostHog is strictly deferred. This contract standardizes event names, payload schemas, property typings, and trigger contexts so that analytics instrumentation can be toggled without breaking application code or leaking student PII.

---

## 2. Event Taxonomy & Funnel Stages

```mermaid
flowchart TD
    A[user_signup] --> B[cv_uploaded]
    B --> C[profile_parsed]
    C --> D[opportunity_viewed]
    D --> E[match_viewed]
    E --> F[evidence_inspected]
    E --> G[gap_analyzed]
    E --> H[action_plan_viewed]
    H --> I[action_step_completed]
    E --> J[outreach_draft_generated]
    J --> K[outreach_draft_edited]
    K --> L[outreach_approved]
    L --> M[application_submitted]
    M --> N[outcome_recorded]
```

---

## 3. Standard Event Contract

Every tracked event adheres to the following base envelope:

```typescript
interface TayoBaseEvent {
  event_name: string;
  timestamp_utc: string; // ISO-8601 UTC
  user_id: string;        // SHA-256 hashed or internal UUID
  organization_id: string;// Tenant boundary
  session_id: string;     // Ephemeral client session ID
  client_version: string; // e.g., "14.0.0"
  environment: "development" | "staging" | "production";
}
```

---

## 4. Detailed Event Definitions

### 4.1 Authentication & Onboarding Stage

| Event Name | Trigger Context | Specific Payload Properties |
| :--- | :--- | :--- |
| `user_signup` | User successfully registers via `/signup` | `auth_provider: "credentials"`, `role: "MEMBER"` |
| `user_login` | User completes authentication via `/login` | `auth_provider: "credentials"`, `session_duration_s: 0` |
| `onboarding_started` | User lands on `/onboarding` for the first time | `source_ref: "post_signup" \| "direct"` |
| `cv_uploaded` | User selects and uploads a CV/Resume file | `file_extension: "pdf" \| "docx" \| "txt"`, `file_size_kb: number` (No PII/filename) |
| `profile_parsed` | Backend parses CV into structured profile | `quality_score: number`, `skills_count: number`, `publications_count: number`, `projects_count: number`, `latency_ms: number` |
| `profile_completed` | User reviews and approves extracted profile | `version: number`, `quality_score: number` |

### 4.2 Opportunity Radar & Discovery Stage

| Event Name | Trigger Context | Specific Payload Properties |
| :--- | :--- | :--- |
| `opportunity_radar_viewed`| User views `/opportunities` | `total_count: number`, `active_filters: Record<string, any>`, `page: number` |
| `opportunity_searched` | User searches opportunities | `query_length: number`, `results_count: number`, `is_semantic: boolean` |
| `discovery_triggered` | User triggers "Discover opportunities for me" | `query_length: number`, `providers_routed: string[]`, `discovered_count: number`, `latency_ms: number` |
| `opportunity_viewed` | User opens `/opportunities/[id]` | `opportunity_id: number`, `opportunity_type: string`, `is_remote: boolean`, `institution: string` |

### 4.3 Grounded Evidence & Match Experience

| Event Name | Trigger Context | Specific Payload Properties |
| :--- | :--- | :--- |
| `match_calculated` | MatchingEngineAgent evaluates profile against opportunity | `opportunity_id: number`, `overall_score: number`, `skill_fit: number`, `research_fit: number`, `eligibility_fit: number`, `latency_ms: number` |
| `match_viewed` | User inspects fit score breakdown | `match_id: string`, `opportunity_id: number`, `overall_score: number` |
| `evidence_inspected` | User views grounded citations | `match_id: string`, `citations_count: number`, `average_confidence: number` |
| `gap_viewed` | User opens Gap Analysis section | `match_id: string`, `gaps_count: number`, `critical_gaps_count: number` |
| `action_plan_viewed` | User opens Action Plan roadmap | `plan_id: string`, `total_steps: number`, `completed_steps: number` |
| `action_step_toggled` | User completes or resets a milestone step | `plan_id: string`, `step_number: number`, `new_status: "COMPLETED" \| "PENDING"` |

### 4.4 Outreach & Approval Gate Stage

| Event Name | Trigger Context | Specific Payload Properties |
| :--- | :--- | :--- |
| `outreach_draft_generated`| OutreachDraftAgent creates draft | `match_id: string`, `opportunity_id: number`, `tone: string`, `evidence_anchors_count: number` |
| `outreach_draft_viewed` | User opens draft in `/outreach` | `draft_id: string`, `status: "DRAFTED" \| "APPROVED"` |
| `outreach_draft_edited` | User updates subject or body and saves | `draft_id: string`, `subject_delta: boolean`, `body_chars_delta: number` |
| `outreach_approved` | User confirms modal authorization | `draft_id: string`, `approved_by: string`, `auto_send_enforced: true` |
| `application_started` | User clicks external official application link | `opportunity_id: number`, `target_domain: string` |
| `outcome_recorded` | User logs application status (Interview/Offer/Reject)| `opportunity_id: number`, `outcome: string`, `days_to_outcome: number` |

---

## 5. PII & Privacy Isolation Rules

1. **Strictly Forbidden Properties**:
   - Never log raw student CV text or parsed resumes in event attributes.
   - Never log plain email addresses, passwords, or telephone numbers.
   - Never log outreach draft text bodies or full recipient emails in public telemetry.
2. **Tenant Scoping**:
   - Every event must validate that `user_id` has membership in `organization_id`.
3. **External Provider Isolation**:
   - PostHog SDK remains uninitialized (`NOT_CONFIGURED`). No payloads are dispatched over the public internet during V14.
