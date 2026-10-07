# TAYO — BETA COHORT DATA FLOW & PRIVACY REVIEW
**Data Provenance Boundaries, Egress Audits, and Telemetry Privacy Guarantees**  
*Master Engineering Directive V16.0 — Phase 16*  
*Date: 2026-10-07*

---

## 1. Executive Privacy Assessment

TAYO enforces a **candidate-first privacy architecture**:
- **Candidate artifacts (raw PDF resumes) remain on the local server filesystem** (`data/uploads/`).
- **No training on candidate data**: All cloud inference API agreements prohibit training on submitted payloads.
- **Local telemetry**: No usage events or user properties are transmitted to third-party analytics (PostHog remains deferred).
- **Zero raw evidence in logs**: Event and audit logs record only event names, entity IDs, and safe categorical labels.

---

## 2. Granular Data Egress Matrix

| Data Asset | Destination Provider | Leaves Local Server? | Purpose / Operation | Data Minimization Applied? |
| :--- | :--- | :---: | :--- | :--- |
| **Raw PDF Resume** | Local Disk (`data/uploads`) | **NO** | Binary document storage & parsing. | Stored with random UUID filename; non-executable permissions. |
| **Extracted CV Text** | Google Gemini / Groq | **YES (Cloud API)** | Skill extraction, project grounding, entity parsing. | Strips contact address/phone numbers; only academic/technical text sent. |
| **Search Queries** | Tavily / Exa | **YES (Cloud API)** | Multi-source opportunity retrieval. | Sends only general research domain terms (e.g., *"robotics embodied AI lab"*). |
| **Target Lab URLs** | Firecrawl | **YES (Cloud API)** | Deep markdown scraping of public university websites. | Public URLs only; no student data attached. |
| **Author / Paper Lookups** | OpenAlex | **YES (Cloud API)** | Academic graph citation retrieval. | Public paper titles and faculty names only. |
| **Transactional Email** | Resend | **YES (Cloud API)** | System alerts and security notifications. | System messages only; cold outreach emails are blocked (`AUTO_SEND=false`). |
| **Telemetry & Events** | Local Disk (`data/events.jsonl`) | **NO** | Funnel tracking and operator visibility. | Strictly metadata-only (zero passwords, keys, raw text, or private emails). |

---

## 3. Architecture Data Flow Diagram

```
[Student Device]
       │  (Upload PDF Resume)
       ▼
┌────────────────────────────────────────────────────────┐
│               LOCAL TAYO STAGING SERVER                │
│                                                        │
│  [Resume Storage]      [Local Database]   [Analytics]  │
│  data/uploads/*.pdf    autocoldmailer.db  events.jsonl │
│           │                                            │
│           │ (Sanitized Text Only)                      │
│           ▼                                            │
│   [FastAPI Gateway]                                    │
└───────────┬────────────────────────────────────────────┘
            │
            ├───────────────► Google Gemini / Groq (Entity Extraction & Reasoning)
            ├───────────────► Tavily / Exa (Neural Opportunity Search)
            ├───────────────► Firecrawl (Public Lab Page Scraping)
            ├───────────────► OpenAlex (Public Paper Citations)
            └───────────────► Resend (System Notifications — SANDBOX)
                              [AUTO_SEND=false strictly blocks outbound cold mail]
```

---

## 4. Telemetry Sanitization Safeguards

Implemented in `app/analytics/local_tracker.py`:

```python
FORBIDDEN_PROPERTY_KEYS = {
    "password", "hashed_password", "token", "secret", "api_key",
    "resume_raw", "raw_text", "email_body", "prompt"
}
```

Every product event passes through `sanitize_properties()`:
1. Keys containing sensitive identifiers are dropped.
2. String properties longer than 500 characters are safely truncated.
3. Passwords and credentials never enter telemetry files.
