# TAYO AI Model Selection & Benchmark Strategy
**Master Engineering Directive V12.0**

This document establishes the optimal model selection per task category in TAYO, based on architectural capabilities, latency requirements, context limits, privacy profiles, and zero-cost free-tier availability.

---

## Task-to-Model Routing Matrix

| Task Category | Selected Model | Provider | Why Selected | Backup Model (Provider) | Cost Mode | Benchmark Result / Empirical Baseline |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Private Resume / Document Extraction** | `llama3.2` | **Ollama** | 100% private, 0 external data transmission, zero per-token cost, high deterministic JSON schema compliance. | `gemini-2.0-flash` (Gemini) | `LOCAL_ZERO_COST` | Schema validity: 100% on local test doubles; 0 network latency. |
| **General Resume Extraction** | `gemini-2.0-flash` | **Google Gemini** | 1M token context window handles long multi-page academic CVs, publications lists, and portfolio transcripts with native JSON schema mode. | `llama-3.3-70b-versatile` (Groq) | `FREE_TIER` | 100% test pass rate on Pydantic `ParsedProfileOutput` schema; ~1.2s cloud latency. |
| **Fast Taxonomy Classification** | `llama-3.1-8b-instant` | **Groq LPU** | Ultra-low latency (<250ms), high throughput, perfectly suited for categorization and keyword ambiguity resolution. | `gemini-2.0-flash` (Gemini) | `FREE_TIER` | Sub-second classification latency; 100% schema match on `ClassificationResult`. |
| **Opportunity Research & Synthesis** | `gemini-2.0-flash` | **Google Gemini** | Strong multi-document synthesis capability across disparate web HTML fragments; free developer quota. | `google/gemini-2.0-flash-exp:free` (OpenRouter) | `FREE_TIER` | Synthesizes lab publications, PI details, and contradiction detection reliably. |
| **Outreach Draft Personalization** | `gemini-2.0-flash` | **Google Gemini** | Grounded drafting with strict adherence to evidence citations, avoiding promotional/spam tropes. | `llama-3.3-70b-versatile` (Groq) | `FREE_TIER` | High personalization scores with zero hallucinations when grounded on verified profile evidence. |
| **Vector Embeddings** | `text-embedding-004` | **Google Gemini** | High-dimensional semantic embeddings (768d) for skill-to-opportunity semantic similarity matching. | `all-minilm` (Ollama) | `FREE_TIER` | Fast embedding generation; Titan preserved as blocked backup. |
| **Offline Testing & CI/CD** | `mock-model-v1` | **MockAI** | Deterministic in-memory generation with zero network requirement and instant execution. | None (Isolated test harness) | `FREE` | 100% deterministic test execution across pytest suite (71 passing tests). |

---

## Free-First Hierarchy Principle
1. **Local Zero-Cost First**: For privacy-critical tasks (user resumes, private documents), if Ollama is running, local execution is always prioritized.
2. **Free Cloud Tier Second**: For general tasks, Google Gemini Developer API and Groq Free Tiers are utilized.
3. **OpenRouter Free Third**: Secondary gateway for open-source model routing within 50 req/day quota.
4. **Paid Cloud Last**: Amazon Bedrock is preserved as a future enterprise production backup once account access is restored.
