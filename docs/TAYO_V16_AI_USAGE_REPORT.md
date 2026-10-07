# TAYO — AI COST, QUOTA & PROVIDER USAGE OBSERVABILITY REPORT
**Empirical Latency, Token Consumption, and Provider Health Analysis**  
*Master Engineering Directive V16.0 — Phase 15*  
*Execution Date: 2026-10-07*

---

## 1. Multi-Provider Architecture Overview

TAYO operates a **tri-tier fallback AI gateway** prioritizing speed and cost-effectiveness while preserving strict schema adherence:
1. **Fast Extraction Tier**: **Groq LPU** (`qwen/qwen3.8-27b`) — Ultra-low latency entity extraction from resumes and raw scraped markdown.
2. **Reasoning & Synthesis Tier**: **Google Gemini** (`gemini-3.5-flash-lite`) — Deep gap analysis, fit scoring, and personalization.
3. **Resilience Gateway Tier**: **OpenRouter Free** (`deepseek/deepseek-r1-0528:free`) — Zero-cost third-line fallback when primary providers experience rate limits.

---

## 2. Benchmark & Production Telemetry Matrix

| Metric Dimension | Groq LPU | Google Gemini | OpenRouter Free | Operational Assessment |
| :--- | :---: | :---: | :---: | :--- |
| **Model Deployed** | `qwen/qwen3.8-27b` | `gemini-3.5-flash-lite` | `deepseek-r1-0528:free` | Standardized test fixtures |
| **Average Latency** | **491 ms** | **1,061 ms** | **8,924 ms** | Groq is 2.1x faster than Gemini and 18x faster than OpenRouter |
| **Structured Output Validity** | **100% (4/4)** | **100% (4/4)** | **100% (4/4)** | All providers strictly parsed into Pydantic models |
| **Token Usage (Avg/Task)** | 752 tokens | 687 tokens | 722 tokens | Uniform token consumption across standard prompts |
| **Failure Rate** | **0.0%** | **0.0%** | **0.0%** | Zero timeouts or malformed payloads during benchmark |
| **Current Cost Mode** | Free Developer Tier | Free / PayG | Free Tier (50 req/day quota) | Verified via API telemetry tracker |

---

## 3. Commercial Quota & Long-Term Cost Reality

> [!CAUTION]
> Free developer tiers are suitable for the 10-user beta cohort, but cannot be claimed to be free forever. Scaling beyond beta requires planning for commercial unit economics.

### Provider Quotas & Rate Limits:
1. **Groq LPU**:
   - Limit: 30 Requests Per Minute (RPM), 6,000 Tokens Per Minute (TPM).
   - Capacity: Accommodates ~3 simultaneous active beta student workflows.
   - Mitigation: Automatic failover to Google Gemini if HTTP 429 is encountered.
2. **Google Gemini (v1beta API)**:
   - Free Tier Limit: 15 RPM, 1,000,000 TPM, 1,500 Requests Per Day.
   - Capacity: Sufficient to support the entire 10-user beta cohort (each student generates ~15 AI inferences across onboarding, discovery, and outreach).
   - Commercial Pricing: ~$0.075 per 1M input tokens, ~$0.30 per 1M output tokens (negligible cost for early cohorts).
3. **OpenRouter**:
   - Free Gateway Ceiling: 50 requests per day per registered key.
   - Role: Pure emergency fallback; throttled once daily cap is reached.

---

## 4. Operational Recommendations

1. **Retain Dual-Tier Routing**: Keep Groq as primary for profile entity extraction (sub-500ms response time ensures seamless drag-and-drop onboarding) and Gemini for grounded fit explanations.
2. **Telemetry Enforcement**: Ensure every AI invocation continues logging execution latency and token usage into the `ai_usage` table.
