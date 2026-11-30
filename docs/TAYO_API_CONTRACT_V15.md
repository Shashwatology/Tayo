# TAYO — V15 API CONTRACT SPECIFICATION
**Version:** V15.0  
**OpenAPI Version:** 3.1.0  
**Date:** 2026-10-07  
**Base URL:** `http://localhost:8000` / `/api/v1`  

---

## 1. Overview & Authentication Standard

- **Bearer Authentication**: All protected endpoints require `Authorization: Bearer <jwt_access_token>`.
- **Tracing Headers**: Every response returns `X-Request-ID` (UUIDv4) and `X-Process-Time-MS` (integer latency).
- **Error Model**: Standardized JSON envelope: `{"detail": "Error message string"}`.
- **Safety Policy**: Automated email transmission is architecturally prohibited (`AUTO_SEND=false`).

---

## 2. Active Endpoints Inventory

> **The "Auth Required" column below records the state at V15 and is no longer correct.**
> Since the security review of November 2026, every route needs `Authorization: Bearer <token>` except the health probes (`/health`, `/healthz`, `/livez`, `/readyz`, `/api/v1/health*`) and `POST /api/v1/auth/signup`, `/login`, `/refresh`, `/logout`. No route reads a `user_id` from the query or the body, another user's rows answer `404`, some routes are for operator accounts only (`403` otherwise), and routes that start paid work answer `429` past the caller's limit. The current rules and route lists are in `SECURITY.md`, section 3, and `COST_CONTROL.md`, section 4.

| Method | Path | Tags | Summary | Status Codes | Auth Required |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `GET` | `/` | General | Read Root | `200` | OPTIONAL |
| `GET` | `/api/dashboard/stats` | dashboard | Get Stats | `200` | OPTIONAL |
| `PATCH` | `/api/v1/action-plans/{plan_id}` | Matching & Decision Engine | Update Action Plan Status | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/agents/status` | Agent Organization & Hierarchy | Get Agents Status | `200` | OPTIONAL |
| `POST` | `/api/v1/ai/health/probe` | AI Subsystem | Trigger Provider Health Probe | `200` | OPTIONAL |
| `GET` | `/api/v1/ai/models` | AI Subsystem | List Registered AI Models | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/ai/providers` | AI Subsystem | List All AI Providers and Health Statuses | `200` | OPTIONAL |
| `GET` | `/api/v1/ai/status` | AI Subsystem | Get Overall AI Subsystem Status | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/auth/login` | Authentication & Identity | Login | `200, 422` | NO |
| `GET` | `/api/v1/auth/me` | Authentication & Identity | Get Current User Profile | `200` | YES |
| `POST` | `/api/v1/auth/signup` | Authentication & Identity | Signup | `201, 422` | NO |
| `GET` | `/api/v1/dashboard/summary` | Dashboard Intelligence | Get Dashboard Summary | `200, 422` | YES |
| `GET` | `/api/v1/export/excel` | Export | Export Database Excel | `200` | OPTIONAL |
| `GET` | `/api/v1/export/excel/metadata` | Export | Get Excel Metadata | `200` | YES |
| `GET` | `/api/v1/feedback` | Beta Feedback | List Beta Feedback | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/feedback` | Beta Feedback | Submit Beta Feedback | `201, 422` | YES |
| `GET` | `/api/v1/health` | Health & System Diagnostics | Get System Health | `200` | OPTIONAL |
| `GET` | `/api/v1/health/liveness` | Health & System Diagnostics | Get Liveness | `200` | NO |
| `GET` | `/api/v1/health/readiness` | Health & System Diagnostics | Get Readiness | `200` | NO |
| `GET` | `/api/v1/integrations` | External Integrations | Get Overview of External Integrations | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/integrations/health` | External Integrations | Get Integration Health Map | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/integrations/health/probe` | External Integrations | Trigger Health Probe | `200` | OPTIONAL |
| `GET` | `/api/v1/integrations/providers` | External Integrations | List All External Service Providers | `200` | OPTIONAL |
| `GET` | `/api/v1/integrations/usage` | External Integrations | Get Integration Usage Telemetry | `200` | OPTIONAL |
| `GET` | `/api/v1/matches` | Matching & Decision Engine | List Matches | `200, 422` | YES |
| `POST` | `/api/v1/matches/calculate` | Matching & Decision Engine | Calculate Match | `200, 422` | YES |
| `GET` | `/api/v1/matches/{match_id}` | Matching & Decision Engine | Get Match Detail | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/matches/{match_id}/action-plan` | Matching & Decision Engine | Get Match Action Plan | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/matches/{match_id}/gaps` | Matching & Decision Engine | Get Match Gaps | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/opportunities` | Opportunity Intelligence | List Opportunities | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/opportunities/discover` | Opportunity Intelligence | Trigger Discovery Run | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/opportunities/discover-interactive` | Opportunity Intelligence | Discover Opportunities Interactive | `200, 422` | OPTIONAL |
| `POST` | `/api/v1/opportunities/scheduler/run-now` | Opportunity Intelligence | Trigger Discovery Scheduler Run | `200` | OPTIONAL |
| `GET` | `/api/v1/opportunities/scheduler/status` | Opportunity Intelligence | Get Discovery Scheduler Status | `200` | OPTIONAL |
| `GET` | `/api/v1/opportunities/sources` | Opportunity Intelligence | List Opportunity Sources | `200` | OPTIONAL |
| `GET` | `/api/v1/opportunities/{opportunity_id}` | Opportunity Intelligence | Get Opportunity Detail | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/outreach/drafts` | Outreach & Human Approval Gate | List Outreach Drafts | `200, 422` | YES |
| `POST` | `/api/v1/outreach/drafts/generate` | Outreach & Human Approval Gate | Generate Outreach Draft | `201, 422` | YES |
| `GET` | `/api/v1/outreach/drafts/{draft_id}` | Outreach & Human Approval Gate | Get Outreach Draft Detail | `200, 422` | YES |
| `PATCH` | `/api/v1/outreach/drafts/{draft_id}` | Outreach & Human Approval Gate | Edit Outreach Draft | `200, 422` | YES |
| `POST` | `/api/v1/outreach/drafts/{draft_id}/approve` | Outreach & Human Approval Gate | Approve Outreach Draft | `200, 422` | YES |
| `GET` | `/api/v1/profile` | Profile Intelligence | Get Canonical Profile | `200, 422` | YES |
| `POST` | `/api/v1/profile/documents/upload` | Profile Intelligence | Upload And Ingest Document | `201, 422` | YES |
| `GET` | `/api/v1/profile/me` | Profile Intelligence | Get My Profile | `200, 422` | YES |
| `GET` | `/api/v1/profile/quality` | Profile Intelligence | Get Profile Quality Report | `200, 422` | YES |
| `GET` | `/api/v1/search` | Opportunity Intelligence | Search Opportunities | `200, 422` | OPTIONAL |
| `GET` | `/api/v1/usage/status` | Cost & Resource Telemetry | Get Usage Status | `200` | OPTIONAL |
| `GET` | `/health` | General | Legacy Health Check | `200` | NO |
| `GET` | `/healthz` | General | Livez Probe | `200` | NO |
| `GET` | `/livez` | General | Livez Probe | `200` | NO |
| `GET` | `/readyz` | General | Readyz Probe | `200` | NO |

**Total Registered Operations:** 51

---

## 3. Core Resource Schemas

### Authentication (`/api/v1/auth`)
- **POST `/api/v1/auth/signup`**: `{ email, password, full_name? }` -> `201 Created` with token & user object.
- **POST `/api/v1/auth/login`**: `{ email, password }` -> `200 OK` with token & user object.
- **GET `/api/v1/auth/me`**: Returns authenticated user profile, organization, and tenant role.

### Profile & CV Ingestion (`/api/v1/profile`)
- **POST `/api/v1/profile/documents/upload`**: Multipart file upload (`.pdf`, `.docx`). Ingests resume and triggers Gemini 3.5 extraction.
- **GET `/api/v1/profile/me`**: Returns extracted skills, projects, publications, education, and quality score.

### Opportunity Radar & Discovery (`/api/v1/opportunities`)
- **GET `/api/v1/opportunities`**: Paginated listing with search, category, location, remote, and freshness filters.
- **POST `/api/v1/opportunities/discover-interactive`**: `{ query, max_candidates? }` -> Live discovery via Tavily, Exa, OpenAlex, Firecrawl.
- **GET `/api/v1/opportunities/{id}`**: Detailed view with requirements, funding, deadline, and source provenance.

### Match Fit & Grounded Evidence (`/api/v1/matches`)
- **POST `/api/v1/matches/calculate`**: `{ opportunity_id }` -> Generates multidimensional fit scores and grounded "Why Matched".
- **GET `/api/v1/matches/{id}/gaps`**: Returns grounded missing capabilities and candidate gaps.
- **GET `/api/v1/matches/{id}/action-plan`**: Returns sequenced roadmap steps.
- **PATCH `/api/v1/action-plans/{id}`**: `{ status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' }` -> Updates step status.

### Outreach & Human Approval Gate (`/api/v1/outreach`)
- **POST `/api/v1/outreach/drafts/generate`**: `{ match_id, tone? }` -> Generates evidence-anchored draft in `DRAFTED` status.
- **PATCH `/api/v1/outreach/drafts/{id}`**: `{ subject?, body? }` -> Saves candidate inline edits.
- **POST `/api/v1/outreach/drafts/{id}/approve`**: Mandatory Human Approval Gate. Strictly locks `auto_send_enforced=True`.

### Beta Feedback (`/api/v1/feedback`)
- **POST `/api/v1/feedback`**: `{ category, comment?, rating?, opportunity_id?, context? }` -> Immature audit log for beta review.