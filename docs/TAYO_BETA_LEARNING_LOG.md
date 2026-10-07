# TAYO — BETA PRODUCT LEARNING & COMPETITIVE INSIGHTS LOG
**Chronological Empirical Insights, Hypotheses, Decisions, and Follow-Up Experiments**  
*Master Engineering Directive V16.0 — Phase 20*  
*Date Started: 2026-10-07*

---

## 1. Learning Log Protocol

Every insight in this register must adhere strictly to empirical observation rather than speculative assumptions:
- **Date**: Timestamp of observation
- **Observation**: What occurred in testing or user interaction
- **Evidence**: Concrete logs, database records, or user feedback entries
- **Interpretation**: What this implies about applicant behavior or technical capability
- **Decision**: Product or architectural decision made
- **Follow-up Experiment**: How the hypothesis will be validated

---

## 2. Chronological Learning Entries

### Entry 1: Conservative Scoring vs Hallucinated Confidence
- **Date**: 2026-10-07
- **Observation**: Calculated match fit scores on real MIT CSAIL and Stanford labs clustered between `0.30` and `0.47`, with `skill_fit` frequently evaluating to `0.00`.
- **Evidence**: Database query on `matches` table (`SELECT overall_score, research_fit, skill_fit FROM matches WHERE opportunity_id IN (21, 22)`).
- **Interpretation**: Academic lab websites do not publish industry-style job descriptions listing explicit keyword tokens (e.g., "Python", "PyTorch"). A strict string-matching or token-matching algorithm correctly refuses to guess missing skills, resulting in conservative match scores.
- **Decision**: Do NOT artificially inflate scores to create synthetic 90%+ match numbers. Preserve grounded transparency.
- **Follow-up Experiment**: In V17, test contextual toolchain imputation: evaluate whether referencing laboratory research papers via OpenAlex/Firecrawl can supply verifiable skill tokens for the lab.

### Entry 2: Discovery Specificity Across Search Adapters
- **Date**: 2026-10-07
- **Observation**: Early raw HTML scraping of university portals captured navigational page headers (e.g., *"Latest News"*, *"Latest Tweets"*, *"Official websites use .gov"*). Multi-source search (Tavily/Exa) produced much higher fidelity opportunity titles (e.g., *"Research Fellow (Robot Learning & Manipulation)"*).
- **Evidence**: Audit of `opportunities` table in [docs/TAYO_OPPORTUNITY_QUALITY_REPORT.md](file:///d:/Intership%20Mailer/docs/TAYO_OPPORTUNITY_QUALITY_REPORT.md).
- **Interpretation**: Unstructured HTML crawling without domain-specific schema tags yields high noise. Search-assisted discovery with neural query expansion provides far superior opportunity candidates.
- **Decision**: Filter out generic web banner titles in raw crawlers and prioritize Tavily/Exa neural search for interactive user discovery.
- **Follow-up Experiment**: Track whether beta students flag opportunities discovered via Exa as higher relevance compared to static Stanford/NSF scrapers.

### Entry 3: Token Longevity and Fast Sub-Second Rotation
- **Date**: 2026-10-07
- **Observation**: Sub-second automated API execution produced identical access token strings when issued within the same integer Unix timestamp.
- **Evidence**: Test failure in `tests/test_v16_jwt_refresh.py` during rapid token rotation.
- **Interpretation**: Cryptographic tokens must include random entropy nonces (`jti`) to guarantee uniqueness and prevent collision vulnerabilities under high-frequency automated execution.
- **Decision**: Hardened `create_access_token()` with 16-byte random hex `jti`.
- **Follow-up Experiment**: Monitor session rotation logs during multi-tab beta usage to verify zero false replay triggers.

### Entry 4: Absence of External Beta Cohort Data
- **Date**: 2026-10-07
- **Observation**: Zero external beta students have logged in to date (`REAL_BETA_USERS = 0`). Only 1 authentic internal developer user account exists.
- **Evidence**: `SELECT count(*) FROM users WHERE id NOT LIKE 'student_%'` returns 2 (1 developer, 1 test fixture).
- **Interpretation**: Technical MVP and staging infrastructure are hardened and ready, but user-validation signals (conversion rates, time savings, retention) cannot be claimed until real student cohorts complete onboarding.
- **Decision**: Enforce strict `NOT_STARTED` / `IN_PROGRESS` certifications for user-facing metrics. Never manufacture synthetic user responses.
- **Follow-up Experiment**: Execute [docs/TAYO_BETA_OPERATOR_GUIDE.md](file:///d:/Intership%20Mailer/docs/TAYO_BETA_OPERATOR_GUIDE.md) to onboard the first 10 live students.
