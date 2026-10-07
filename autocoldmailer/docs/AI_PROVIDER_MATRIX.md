# TAYO AI Provider Matrix
**Master Engineering Directive V12.0**

This matrix defines all supported AI providers in TAYO, their authentication mechanisms, capabilities, limits, cost modes, and live readiness status.

| Provider | Authentication | Free? | Local? | API Required? | Vision? | Structured Output? | Tools? | Embedding? | Published Limits | Best Use | Current Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Google Gemini API** | `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) via env | Yes (Free Developer Tier) | No | Yes | Yes | Yes (Native JSON Schema) | Yes | Yes (`text-embedding-004`) | 15 RPM, 1,500 RPD, 1M TPM (Free Flash quota) | Extraction, Synthesis, Vision, Embeddings | `NOT CONFIGURED` (Awaiting user key in `.env`) |
| **Local Ollama** | None required (Local HTTP socket) | Yes (100% Zero Cost) | Yes | No (Local HTTP) | No (Text models) | Yes (`format: json`) | No | Yes (`all-minilm`) | Limited only by local machine hardware/VRAM | Private CV extraction, sensitive docs | `NOT RUNNING` (Daemon stopped on localhost:11434) |
| **OpenRouter** | `OPENROUTER_API_KEY` via env | Yes (Free models) | No | Yes | Yes (Model dependent) | Yes (`json_object`) | Yes | No (Standard endpoints) | 50 requests/day (Free tier enforced locally) | Experimental model routing, backup synthesis | `NOT CONFIGURED` (Awaiting user key in `.env`) |
| **Groq LPU** | `GROQ_API_KEY` via env | Yes (Generous Free Plan) | No | Yes | No (Llama text) | Yes (`json_object`) | Yes | No | 30 RPM, 14,400 RPD, 6,000 TPM (Llama 3.3 70B) | Ultra-fast classification, short extraction, routing | `NOT CONFIGURED` (Awaiting user key in `.env`) |
| **Amazon Bedrock** | AWS IAM / `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` | No (Paid / Promo Credits) | No | Yes | Yes | Yes (Converse API JSON) | Yes | Yes (`titan-embed-text-v2`) | Account quotas | Enterprise production backup | `BLOCKED` (AWS account access blocked) |
| **MockAI Provider** | None (In-memory deterministic test double) | Yes ($0.00) | Yes | No | Yes (Mocked) | Yes (Pydantic schema synthesis) | Yes | Yes (Synthetic vectors) | None (Local in-memory) | Unit tests, CI/CD, offline development ONLY | `CONFIGURED` (MOCK ONLY — NEVER used as silent fallback) |

---

### Cost Mode Definitions
- **`LOCAL_ZERO_COST`**: Runs completely locally on consumer hardware. No tokens sent externally; $0.00 incurred.
- **`FREE_TIER`**: Free quota provided by official provider APIs (Gemini, OpenRouter, Groq). $0.00 per-token inference within quota.
- **`PAID`**: Paid cloud inference consuming credits or billing credit cards (Amazon Bedrock).
- **`MOCK_ONLY`**: Deterministic synthetic generation for automated unit test execution.
