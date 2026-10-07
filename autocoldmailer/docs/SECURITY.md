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
