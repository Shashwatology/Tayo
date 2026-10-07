# TAYO AI Call Manifest
*Central Ledger of Every AI-Powered Operation Across the TAYO Architecture*
*Version: 5.0.0 | Master Engineering Directive V12.0 — Free-First Multi-Provider AI Activation*

TAYO adheres to a strict **Evidence-First, Zero-Hallucination Architecture**. AI inference is utilized exclusively where semantic understanding, complex linguistic extraction, or nuanced synthesis is strictly required. Deterministic operations (PDF text extraction, URL normalization, date parsing, duplicate identification, mathematical fit scoring, SSRF defense, human approval enforcement) never invoke AI.

---

### Detailed Agent AI Call Ledger

#### 1. PortfolioIngestionAgent
* **AGENT**: `PortfolioIngestionAgent`
* **TASK**: Resume & Portfolio Entity Extraction (Skills, Projects, Education, Publications, Evidence Claims)
* **PRIMARY PROVIDER**: Google Gemini (`gemini-2.0-flash`) or Local Ollama (`llama3.2`) if privacy requested
* **MODEL**: `gemini-2.0-flash` (Cloud) / `llama3.2` (Local)
* **WHY AI IS USED**: Academic CVs and research resumes exhibit highly varied layouts and narrative descriptions. Regex alone cannot extract semantic context or competency levels reliably.
* **ALTERNATIVE DETERMINISTIC METHOD**: Deterministic `DocumentParser` extracts raw text and runs preliminary structure recognition before any AI call.
* **FALLBACK**: Ollama -> OpenRouter Free -> Controlled Failure (`AI_UNAVAILABLE`). No silent fake data.
* **DATA PRIVACY**:
  - If Ollama: `DATA_LEAVES_MACHINE = NO`
  - If Gemini / OpenRouter: `DATA_LEAVES_MACHINE = YES`
* **COST**: $0.00 (`FREE_TIER` or `LOCAL_ZERO_COST`)
* **VALIDATION**: Pydantic `ParsedProfileOutput` schema validation.
* **STATUS**: **READY** (Awaiting user `.env` key or Ollama daemon startup).

---

#### 2. OpportunityClassifier
* **AGENT**: `OpportunityClassifier`
* **TASK**: Ambiguous Opportunity Taxonomy Categorization
* **PRIMARY PROVIDER**: Groq LPU (`llama-3.1-8b-instant`) or Gemini (`gemini-2.0-flash`)
* **MODEL**: `llama-3.1-8b-instant` / `gemini-2.0-flash`
* **WHY AI IS USED**: Opportunities with non-standard titles require semantic classification into the 13 supported taxonomy categories.
* **ALTERNATIVE DETERMINISTIC METHOD**: Deterministic keyword and domain heuristic adapter runs first; AI is invoked ONLY when keyword confidence is below threshold.
* **FALLBACK**: Groq -> Gemini -> Rule-based default category.
* **DATA PRIVACY**: `DATA_LEAVES_MACHINE = YES` (Public web opportunity data only; no private user data).
* **COST**: $0.00 (`FREE_TIER`)
* **VALIDATION**: Pydantic `ClassificationResult` schema.
* **STATUS**: **READY**.

---

#### 3. OpportunityResearchAgent
* **AGENT**: `OpportunityResearchAgent`
* **TASK**: Laboratory Research Focus Synthesis & Contradiction Detection
* **PRIMARY PROVIDER**: Google Gemini (`gemini-2.0-flash`) / OpenRouter Free
* **MODEL**: `gemini-2.0-flash` / `google/gemini-2.0-flash-exp:free`
* **WHY AI IS USED**: Synthesizes disparate multi-source evidence citations into cohesive research themes and flags factual discrepancies.
* **ALTERNATIVE DETERMINISTIC METHOD**: Deterministic exact attribute comparison and citation collation.
* **FALLBACK**: Gemini -> OpenRouter -> Deterministic collation.
* **DATA PRIVACY**: `DATA_LEAVES_MACHINE = YES` (Public web research data only).
* **COST**: $0.00 (`FREE_TIER`)
* **VALIDATION**: Pydantic `ResearchFindings` schema.
* **STATUS**: **READY**.

---

#### 4. OutreachDraftAgent
* **AGENT**: `OutreachDraftAgent`
* **TASK**: Citation-Grounded Academic Inquiry Correspondence Drafting
* **PRIMARY PROVIDER**: Google Gemini (`gemini-2.0-flash`) / Groq (`llama-3.3-70b-versatile`)
* **MODEL**: `gemini-2.0-flash` / `llama-3.3-70b-versatile`
* **WHY AI IS USED**: Generates personalized, professional outreach aligning candidate verified background with target lab focus, eliminating generic spam phrasing.
* **ALTERNATIVE DETERMINISTIC METHOD**: Standardized institutional cold outreach template with verified merge fields.
* **FALLBACK**: Gemini -> Groq -> OpenRouter -> Deterministic template.
* **DATA PRIVACY**: `DATA_LEAVES_MACHINE = YES`.
* **COST**: $0.00 (`FREE_TIER`)
* **VALIDATION**: Pydantic `OutreachDraftResult` schema + Mandatory Human Approval Gate signoff (`AUTO_SEND=false`).
* **STATUS**: **READY**.

---

### AI Call Summary Matrix

| Agent | Task | Primary Provider & Model | Backup | Why AI Needed | Alternative Deterministic | Privacy | Cost Mode | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `PortfolioIngestionAgent` | Resume Entity Extraction | Gemini (`gemini-2.0-flash`) / Ollama (`llama3.2`) | OpenRouter Free | Unstructured CV layouts | Deterministic `DocumentParser` text extraction | Configurable (Local with Ollama) | `FREE_TIER` / `LOCAL_ZERO_COST` | **READY** |
| `OpportunityClassifier` | Taxonomy Mapping | Groq (`llama-3.1-8b-instant`) | Gemini Flash | Ambiguous titles | Keyword heuristic adapter | Public data leaves machine | `FREE_TIER` | **READY** |
| `OpportunityResearchAgent` | Research Synthesis | Gemini (`gemini-2.0-flash`) | OpenRouter Free | Multi-citation synthesis | Attribute contradiction comparison | Public data leaves machine | `FREE_TIER` | **READY** |
| `OutreachDraftAgent` | Grounded Inquiry Drafting | Gemini (`gemini-2.0-flash`) | Groq Llama 3.3 70B | Grounded personalization | Institutional merge template | Leaves machine | `FREE_TIER` | **READY** |
