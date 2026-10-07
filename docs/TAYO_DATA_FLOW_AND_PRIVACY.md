# TAYO — DATA FLOW, ARCHITECTURE PRIVACY & GOVERNANCE
**Document Version:** V15.0  
**Date:** 2026-10-07  
**Scope:** Staging / Production Beta Student Data Lifecycle  

---

## 1. End-to-End Data Flow Architecture

The diagram below maps every boundary crossed by student data, distinguishing local processing from external cloud transfers:

```
+-----------------------------------------------------------------------------------+
|                                  LOCAL HOST                                       |
|                                                                                   |
|  [Student Browser]  <--->  [Next.js Frontend]  <--->  [FastAPI Backend Engine]    |
|                                                             |                     |
|                                                             +---> [SQLite / DB]   |
+-------------------------------------------------------------|---------------------+
                                                              |
                  --------------------------------------------+-----------------------
                  |                   EXTERNAL CLOUD SERVICES                        |
                  |                                                                  |
                  +---> [Google Gemini / Groq API]  (CV text for skill extraction)   |
                  |                                                                  |
                  +---> [Tavily / Exa / OpenAlex]   (Public opportunity queries)     |
                  |                                                                  |
                  +---> [Firecrawl Web Scraper]     (Public lab page extraction)     |
                  |                                                                  |
                  +---> [Resend Email API]          (Transactional notices ONLY)     |
                  --------------------------------------------------------------------
```

---

## 2. Component Boundary Details

| Boundary / Path | Origin | Destination | Leaves Machine? | Data Transmitted | Privacy Safeguards |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Auth & Profile Upload** | Browser | TAYO Backend | **NO** (Local Host) | Credentials, Resume PDF | PBKDF2 password hashing; local filesystem storage |
| **Profile Extraction** | TAYO Backend | Google Gemini / Groq | **YES** | Cleaned resume text, skill prompts | Zero model training retention; API keys kept in backend |
| **Discovery Queries** | TAYO Backend | Tavily / Exa / OpenAlex | **YES** | Generic research topic queries | Zero student PII or profile data transmitted |
| **Lab Scraping** | TAYO Backend | Firecrawl | **YES** | Public lab URLs | Public institutional data only |
| **Data Persistence** | TAYO Backend | Local SQLite / Postgres | **NO** (Local Host) | Extracted profiles, matches, drafts | Tenant isolation by `user_id` / `organization_id` |
| **Transactional Notices** | TAYO Backend | Resend | **YES** | System alerts, receipt tokens | `AUTO_SEND=false` permanently enforced; zero cold emails |

---

## 3. Data Governance Policies

### 1. Resume Storage & Processing
- **Storage Location**: Uploaded resume files reside in `autocoldmailer/resumes/` on the local filesystem.
- **Access Control**: Documents are referenced exclusively by their `document_id` and strictly linked to the owning `user_id`. Cross-user inspection is prohibited.

### 2. External AI Processing
- **Data Minimization**: Only extracted textual sections necessary for extraction (education, skills, publications) are transmitted in prompt payloads.
- **Provider Policies**: API commercial endpoints (Google Generative AI, Groq Cloud) operate under zero-retention / enterprise non-training terms.
- **Optional Local Processing**: When the host runs Ollama locally (`OLLAMA_ENABLED=true`), all inference remains 100% on-device.

### 3. Retention & Deletion Behavior
- **Candidate Purge**: Candidates can request account deletion; cascade rules (`ondelete="CASCADE"`) remove profiles, documents, matches, action plans, and outreach drafts atomically.
- **Audit Logs**: Security and transaction timestamps are retained in `audit_logs` without raw PII to maintain immutable system integrity.
