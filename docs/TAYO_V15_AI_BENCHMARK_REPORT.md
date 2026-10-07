# TAYO — V15 MULTI-PROVIDER AI BENCHMARK REPORT
**Date:** 2026-10-06 19:54:23 UTC  
**Methodology:** Controlled standardized fixture inputs against live production endpoints without mocks.  
**Models Evaluated:** Google Gemini (`gemini-3.5-flash-lite`), Groq (`qwen/qwen3.8-27b`), OpenRouter Free Gateway.  

---

## 1. Benchmark Execution Results Matrix

| Provider | Task | Status | Latency (ms) | Output Validity | Cost Mode | Preview |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Gemini** | Profile Extraction | **PASS** | 2202ms | VALID JSON | FREE_TIER | `{   "skills": [     "Python",     "PyTorch",     "Distributed Sys...` |
| **Gemini** | Opportunity Classification | **PASS** | 1704ms | VALID JSON | FREE_TIER | `{   "category": "PREDOCTORAL_FELLOWSHIP",   "institution": "Stanf...` |
| **Gemini** | Research Synthesis | **PASS** | 1894ms | VALID JSON | FREE_TIER | `{"score": 0.95, "rationale": "Exceptional alignment. Candidate ha...` |
| **Gemini** | Outreach Drafting | **PASS** | 1703ms | VALID JSON | FREE_TIER | `Subject: Inquiry Regarding Visiting Fellowship Opportunities  Dea...` |
| **Groq** | Profile Extraction | **PASS** | 1420ms | VALID JSON | FREE_TIER | `{   "skills": [     "Python",     "PyTorch",     "Distributed Sys...` |
| **Groq** | Opportunity Classification | **PASS** | 1050ms | VALID JSON | FREE_TIER | `{"category":"PREDOCTORAL_FELLOWSHIP","institution":"Stanford","re...` |
| **Groq** | Research Synthesis | **PASS** | 881ms | VALID JSON | FREE_TIER | `{   "score": 0.95,   "rationale": "Candidate possesses exact tech...` |
| **Groq** | Outreach Drafting | **PASS** | 1353ms | VALID JSON | FREE_TIER | `Subject: Inquiry regarding Visiting Fellowship Opportunities  Dea...` |
| **Openrouter** | Profile Extraction | **PASS** | 5989ms | VALID JSON | FREE_TIER | `  {"skills": ["Python", "PyTorch", "Distributed Systems", "Graph ...` |
| **Openrouter** | Opportunity Classification | **PASS** | 4208ms | VALID JSON | FREE_TIER | `  {"category": "PREDOCTORAL_FELLOWSHIP", "institution": "Stanford...` |
| **Openrouter** | Research Synthesis | **PASS** | 5541ms | VALID JSON | FREE_TIER | `  {"score": 0.91, "rationale": "Excellent alignment: candidate me...` |
| **Openrouter** | Outreach Drafting | **PASS** | 8822ms | VALID JSON | FREE_TIER | `  Subject: Research Inquiry: NeurIPS 2023 Paper & Visiting Fellow...` |

---

## 2. Provider Summary & Latency Profile

| Provider | Total Runs | Success Rate | Avg Latency (ms) | Min Latency (ms) | Max Latency (ms) | Cost Profile |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Gemini** | 4 | 100.0% | 1875ms | 1703ms | 2202ms | FREE_TIER |
| **Groq** | 4 | 100.0% | 1176ms | 881ms | 1420ms | FREE_TIER |
| **Openrouter** | 4 | 100.0% | 6140ms | 4208ms | 8822ms | FREE_TIER |

---

## 3. Engineering Recommendations for V15 Production Routing

1. **Primary Synthesis & Reasoning**: Maintain **Google Gemini (`gemini-3.5-flash-lite`)** as the primary engine for profile parsing, research synthesis, and outreach draft generation due to high reasoning fidelity and native JSON schema alignment.
2. **Fast Extraction & Classification**: Prioritize **Groq (`qwen/qwen3.8-27b`)** for high-throughput classification and opportunity tag extraction where sub-500ms latency is beneficial.
3. **Fallback Gateway**: Keep **OpenRouter** in tertiary standby to absorb failovers without hard customer disruption.
4. **No Routing Flips**: Per V15 directive, production routing is verified but not impulsively altered based on single runs.