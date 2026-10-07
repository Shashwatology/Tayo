# TAYO — OPPORTUNITY QUALITY AUDIT REPORT
**Empirical Audit of Real Discovered Research Opportunities in Production Database**  
*Master Engineering Directive V16.0 — Phase 9*  
*Execution Date: 2026-10-07*  
*Sample Size: 22 Real Persisted Opportunities from `autocoldmailer.db`*

---

## 1. Executive Quality Summary

An exhaustive audit of all 22 opportunities currently discovered, normalized, and persisted in the local production database reveals a clear evolution between early static website scrapers and modern multi-source intelligence adapters:

| Quality Dimension | Observed Result | Pass Rate | Primary Driver / Observation |
| :--- | :---: | :---: | :--- |
| **URL Syntactic Correctness** | 22 / 22 | **100.0%** | All URLs are syntactically valid and lead to live public research domains. |
| **Title Precision & Quality** | 14 / 22 | **63.6%** | Early HTML scrapers captured page headers ("Latest News"); later neural/search adapters captured specific lab/fellowship titles. |
| **Organization Attribution** | 20 / 22 | **90.9%** | Correctly resolves Stanford, MIT CSAIL, NSF, Nature, JobRxiv, or target research lab. |
| **Deadline Availability** | 4 / 22 | **18.2%** | Academic lab homepages rarely list explicit calendar deadlines (predominantly rolling/open calls). |
| **Source Provenance Integrity** | 22 / 22 | **100.0%** | Every opportunity retains originating source URL and discovery timestamp. |
| **Duplicate Rate** | 0 / 22 | **0.0%** | Multi-source URL normalization and hash-based deduplication prevented duplicate insertions. |

---

## 2. Granular Opportunity Sampling & Classification

### Sample Set A: Early University Portal Crawlers (IDs 1–5)
*Source Adapters: UniversityLabAdapter / FellowshipPortalAdapter (Raw HTML parsing)*

1. **Opportunity ID 1**:
   - **Title**: *"Latest News"*
   - **Institution**: Stanford University
   - **Target URL**: `https://guestrin.su.domains/`
   - **Audit Classification**: **QUESTIONABLE (Navigational Artifact)**
   - **Finding**: Static HTML parser extracted the `<title>` or `<h3>` header of Carlos Guestrin's lab news feed rather than the specific research opening description. The URL is legitimate, but the title lacks semantic specificity.

2. **Opportunity ID 3**:
   - **Title**: *"We Are Pleased to Welcome New Members of Our Faculty"*
   - **Institution**: Stanford University
   - **Target URL**: `https://ai.stanford.edu/faculty`
   - **Audit Classification**: **ACCEPTABLE (Departmental Directory)**
   - **Finding**: Resolves official Stanford AI Lab faculty roster. Helpful for prospective students identifying PIs, but represents a faculty directory rather than a specific fellowship post.

3. **Opportunity ID 5**:
   - **Title**: *"Official websites use .gov"*
   - **Institution**: How NSF Is Organized
   - **Target URL**: `https://www.nsf.gov/funding/opportunities/reu-research-experiences-undergraduates#content-wrap`
   - **Audit Classification**: **INCORRECT TITLE / VALID TARGET**
   - **Finding**: The parser captured the federal website security banner. However, the destination URL correctly anchors the authentic NSF Research Experiences for Undergraduates (REU) portal.

---

### Sample Set B: Multi-Source Intelligence Adapters (IDs 15–22)
*Source Adapters: Tavily Search + Exa Neural Search + Firecrawl Markdown Extractor*

4. **Opportunity ID 15**:
   - **Title**: *"Research Fellow (Robot Learning & Manipulation)"*
   - **Institution**: `jobrxiv.org`
   - **Target URL**: `https://jobrxiv.org/job/research-fellow-robot-learning-manipulation`
   - **Audit Classification**: **GOOD (High Precision)**
   - **Finding**: Perfect fidelity. Specific post title, explicit research area (robot learning and manipulation), targeted academic appointment.

5. **Opportunity ID 17**:
   - **Title**: *"Home | Stanford Autonomous Agents Lab"*
   - **Institution**: `www.autonomousagents.stanford.edu`
   - **Target URL**: `https://www.autonomousagents.stanford.edu`
   - **Audit Classification**: **ACCEPTABLE (Target Lab Entity)**
   - **Finding**: Clean laboratory entity discovery. Directly links student to Stanford Autonomous Agents Lab.

6. **Opportunity ID 20**:
   - **Title**: *"Managing autonomous materials labs with multi-agent AI and its implications for the science of science"*
   - **Institution**: `www.nature.com`
   - **Target URL**: `https://www.nature.com/articles/s43246-026-01219-5`
   - **Audit Classification**: **QUESTIONABLE (Scholarly Paper vs Open Appointment)**
   - **Finding**: Discovered via neural query on "autonomous agents in laboratory contexts". Extremely relevant scientific literature, but represents a published paper rather than an active internship listing.

7. **Opportunity ID 21**:
   - **Title**: *"CLEAR Lab"*
   - **Institution**: `clear.csail.mit.edu`
   - **Target URL**: `https://clear.csail.mit.edu`
   - **Audit Classification**: **GOOD (Elite Target Lab)**
   - **Finding**: MIT CSAIL embodied AI laboratory. Perfect target for students seeking robotics attachments.

8. **Opportunity ID 22**:
   - **Title**: *"Samuel Schmidgall - Introducing Agent Laboratory"*
   - **Institution**: `www.linkedin.com`
   - **Target URL**: `https://www.linkedin.com/posts/samuel-schmidgall-288632162_introducing-agent-laboratory-an-assistant-activity-7283624005482233856-s0Se`
   - **Audit Classification**: **ACCEPTABLE (Community Project Announcement)**
   - **Finding**: Research announcement from prominent AI researcher seeking collaborator feedback on open-source agent laboratory.

---

## 3. Recommended Pipeline Improvements for V16/V17

1. **Title Filtering Heuristic**:
   - Disallow generic HTML banner phrases (e.g., *"Official websites use .gov"*, *"Latest News"*, *"Latest Tweets"*).
   - If extracted title matches standard navigational patterns, fall back to the first `<h1>` or metadata title extracted via Firecrawl.
2. **Intent Discrimination (Paper vs Listing)**:
   - Introduce an opportunity-type classifier flag (`RESEARCH_PAPER` vs `OPEN_POSITION` vs `LAB_HOMEPAGE`).
   - Papers provide valuable context for faculty outreach citations, but should be categorized under "Faculty Research Context" rather than "Active Application Openings".
