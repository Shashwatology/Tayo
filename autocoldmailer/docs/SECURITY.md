# TAYO Security & Governance Architecture

**Document Version:** 1.0.0  
**Compliance Standard:** Multi-Tenant SaaS Security Standard  

---

## 1. Absolute Security Rules

1. **Zero AWS Credentials in Source Code:** No AWS access keys, secret keys, or bearer tokens are committed to Git. In production, credentials use AWS IAM role metadata service or `.env` injection.
2. **Never Expose Bedrock to Frontend:** The Next.js frontend has zero direct connection to Amazon Bedrock. All AI invocations pass through authenticated FastAPI backend endpoints.
3. **Strict Human Gate for Outreach:** Automated cold emailing is strictly prohibited. Every drafted email requires explicit review and status transition (`OutreachApproval.decision = "APPROVED"`) before dispatch.
4. **Tenant Isolation:** Every data entity contains an `organization_id` or `user_id` foreign key. Query layers enforce tenant scoping to prevent horizontal privilege escalation.
5. **No Private Scraping:** Scrapers strictly adhere to `robots.txt`, public directories, and terms of service. Private databases or authentication walls are never scraped.

---

## 2. Security Middleware & Defense-in-Depth

- **Correlation Tracing:** Unique `X-Request-ID` is assigned or propagated across all HTTP requests for forensic auditing.
- **SQL Injection Prevention:** 100% of queries use SQLAlchemy parameter binding; raw string interpolation in queries is strictly prohibited.
- **Secret Management:** Secrets are resolved exclusively from environment variables or AWS Secrets Manager.
- **Audit Logging:** Administrative actions, authentication transitions, agent runs, and approval decisions are logged immutably in `audit_logs`.
- **CORS & Headers:** Restricted HTTP methods and explicit allowed origins.

---

## 3. Access Control: Who Can Call What

These rules are enforced in code (`app/routers/v1_auth.py`, `app/access.py`, `app/rate_limit.py`) and proven by `tests/test_auth_and_tenant_isolation.py` and `tests/test_v15_security_and_reliability.py`.

1. **Every route needs a session token** (`Authorization: Bearer <access token>`), except the short public list in 3.1. A request without a valid token answers `401`. A test reads the route list from the service itself, so a route that is added later is refused unless it is put on the public list on purpose.
2. **The user is the one named by the token.** No route reads a user id or a workspace id from the query string, the body or a header. There is no default or built-in user, and no request creates an account except signup.
3. **Rows belong to their owner.** A profile, a match, an action plan step, an outreach draft, an application outcome and feedback belong to one user. Another user's row answers `404`, the same answer as for a row that does not exist, so its existence is not revealed.
4. **Opportunities.** The shared catalog (collected from public sources by the service itself, so it has no workspace) can be read by every signed-in user. An opportunity found by a user's own search belongs to that user's workspace and answers `404` for everybody else.
5. **Operator routes.** Figures that cover every user, and actions that start service-wide or billed work, need an operator account (`users.role = 'ADMIN'`); other accounts get `403`. No API route grants this role. The operator sets it in the database: `UPDATE users SET role = 'ADMIN' WHERE email = '<operator address>';`
6. **Paid work is limited per user.** See `COST_CONTROL.md`, section 4.
7. **The export is the caller's own.** `GET /api/v1/export/excel` holds the caller's matches, action plans, drafts, agent runs and AI usage, their workspaces, and the opportunities they may see. It is built in memory for each request; nothing is written to a shared file.

### 3.1 Public Routes (No Token)

| Route | Why it is public |
| :--- | :--- |
| `GET /health`, `/healthz`, `/livez`, `/readyz`, `/api/v1/health`, `/api/v1/health/liveness`, `/api/v1/health/readiness` | Container health checks and uptime monitors have no session. These routes return states only: no database error text, no spend figures, nothing about a user. |
| `POST /api/v1/auth/signup`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/logout` | They are how a session is obtained or ended. |
| `/docs`, `/redoc`, `/openapi.json` | Development only. On a hosted service (`APP_ENV` is `production` or `staging`) they are off unless `TAYO_ENABLE_API_DOCS=true`. They describe the API and return no data. |

### 3.2 Operator Routes (Role ADMIN)

`GET /`, `GET /api/dashboard/stats`, `GET /api/v1/dashboard/admin/beta-summary`, `GET /api/v1/usage/status`, `GET /api/v1/integrations/usage`, `POST /api/v1/integrations/health/probe`, `POST /api/v1/ai/health/probe`, `POST /api/v1/opportunities/discover`, `GET /api/v1/opportunities/scheduler/status`, `POST /api/v1/opportunities/scheduler/run-now`.

A forced live check also needs an operator account: `GET /api/v1/integrations?refresh=true`, `GET /api/v1/integrations/health?force=true` and `GET /api/v1/ai/status?refresh=true`. `GET /api/v1/feedback` returns the caller's own feedback; an operator sees all of it.

A scheduler such as n8n signs in as an operator account to start a service-wide discovery run.

### 3.3 Personal Data and Passwords in the Repository

- No real person's details belong in a tracked file. `autocoldmailer/data/profile.json` is a made-up example. A real profile lives in `autocoldmailer/data/private/` and resumes in `autocoldmailer/resumes/`; both are ignored by git and kept out of the Docker image.
- The contact address sent to OpenAlex comes from `OPENALEX_MAILTO` and is left out of the request when that is not set.
- No password is written in code or in the compose file. Scripts generate throwaway ones, and Docker Compose refuses to start until `POSTGRES_PASSWORD`, `N8N_PASSWORD` and `SECRET_KEY` are set.
