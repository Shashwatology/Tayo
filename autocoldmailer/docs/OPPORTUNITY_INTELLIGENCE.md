# TAYO Opportunity Intelligence Engine (Phase C6)

## 1. Overview & Architecture

The **Opportunity Intelligence Engine** forms the foundational discovery layer of TAYO. It transitions the platform from candidate profile understanding into systematic, observable, and source-grounded opportunity intelligence.

### Pipeline Flow

```
PUBLIC OFFICIAL SOURCE
         ↓
  SOURCE ADAPTER (SSRF Safe, Rate-Limited, Bounded)
         ↓
       FETCH (HTTP Status, Content Hash, Latency)
         ↓
       PARSE (BeautifulSoup Extraction, Strict Evidence Capture)
         ↓
     NORMALIZE (Canonical OpportunityCandidate Schema)
         ↓
     CLASSIFY (Deterministic Rule-Based → Optional AI Fallback)
         ↓
    DEDUPLICATE (URL Canon, Org + Title Normalized Keys)
         ↓
       STORE (PostgreSQL / SQLite via SQLAlchemy Models)
         ↓
   READY FOR C7 VERIFICATION (Flagged as UNVERIFIED)
```

### Core Invariants
1. **Zero Fabrication**: No opportunity, organization, PI, deadline, eligibility, or stipend is ever invented.
2. **Provenance Mandatory**: Every opportunity record is backed by an `OpportunitySource` entry detailing the origin URL, title, content hash, and timestamp.
3. **Explicit Discovery vs. Verification**: Discovery establishes `"we found this opportunity at source X"`. Verification (`C7`) will independently determine truth. All discovered opportunities default to `verification_status="UNVERIFIED"`.
4. **Multi-Tenant Safety**: Discovered opportunities are global intelligence assets, while tenant interactions and candidate evaluations remain isolated.

---

## 2. SourceAdapter Design

The abstract base class `SourceAdapter` ([app/sources/base.py](file:///d:/Intership%20Mailer/autocoldmailer/app/sources/base.py)) defines the interface for all external opportunity ingestion.

### Key Responsibilities
- **Domain Restrictions**: Each adapter declares `allowed_domains`. Target URLs are validated before requests.
- **Fetch Pipeline**: Lightweight HTTP requests using `httpx.AsyncClient` with:
  - Strict connection and read timeouts (default 15.0s)
  - Content length limits (default 5MB max payload)
  - Exponential backoff retry on transient HTTP codes (502, 503, 504)
  - Safe redirect following with hop-by-hop SSRF validation
- **Parsing**: Inspects DOM/HTML nodes to yield `OpportunityCandidate` records with attached textual citations.

### Implemented Adapters
1. **UniversityLabAdapter** ([app/sources/university_lab.py](file:///d:/Intership%20Mailer/autocoldmailer/app/sources/university_lab.py)):
   - Domain: `stanford.edu` (and affiliated university research sites)
   - Targets: Official university laboratory and research group openings (e.g., SAIL Visiting Student Researcher positions).
2. **FellowshipPortalAdapter** ([app/sources/fellowship_portal.py](file:///d:/Intership%20Mailer/autocoldmailer/app/sources/fellowship_portal.py)):
   - Domain: `nsf.gov` (and official national science foundation/fellowship sites)
   - Targets: Structured undergraduate research opportunities (e.g., REU Sites, summer research programs).

---

## 3. Source Registry & Health Telemetry

Managed by `SourceRegistry` ([app/sources/registry.py](file:///d:/Intership%20Mailer/autocoldmailer/app/sources/registry.py)):
- Central registration of all active source adapters.
- Observable health tracking per source via `SourceHealth`:
  - `last_successful_run`: Timestamp of last clean cycle
  - `last_failure`: Error description if a run failed
  - `total_discovered`, `total_normalized`, `total_stored`: Cumulative counters
  - `consecutive_failures`: Failure counter for alerting
  - `last_duration_seconds`: Performance profiling
- **Failure Isolation**: A crash or timeout in one source does not terminate discovery for other registered sources.

---

## 4. OpportunityCandidate Schema

The canonical Pydantic model `OpportunityCandidate` ([app/agents/opportunity/schemas.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/opportunity/schemas.py)) enforces validation and provenance:

```python
class OpportunityCandidate(BaseModel):
    title: str
    organization: str
    opportunity_type: str = "unknown"
    category: str = "unknown"
    description: Optional[str] = None
    application_deadline: Optional[datetime] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    location_text: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    is_remote: Optional[bool] = None
    application_url: Optional[str] = None
    source_url: str
    source_title: str
    source_domain: str
    source_type: str = "official_lab"
    confidence: float = 1.0
    evidence: List[CandidateEvidence] = Field(default_factory=list)
    requirements: List[CandidateRequirement] = Field(default_factory=list)
    funding: List[CandidateFunding] = Field(default_factory=list)
```

Unknown values remain strictly `None` or `"unknown"`—never filled with assumptions or guessed dates.

---

## 5. Normalization, Deduplication, & Idempotency

### URL Normalization
Implemented in `normalize_url`:
- Removes marketing parameters (`utm_*`, `ref`, `fbclid`, `gclid`).
- Strips trailing slashes, fragments, and defaults protocol to `https://`.

### Deduplication Strategies
Implemented in `OpportunityDeduplicator` ([app/agents/opportunity/deduplication.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/opportunity/deduplication.py)):
1. **Primary Key Match**: If two items share a canonicalized `application_url` or `source_url`.
2. **Entity Key Match**: Normalized `organization_name + "::" + opportunity_title` (lowercased, alphanumeric tokens only).
3. **Idempotency**: Running discovery repeatedly across the same source will update `last_seen_at` on existing database records without duplicating rows or creating orphan evidence.

---

## 6. Classification Architecture

Implemented in `OpportunityClassifier` ([app/agents/opportunity/classifiers.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/opportunity/classifiers.py)):
1. **Deterministic Rule Engine (First Line)**:
   - High-precision keyword matching on titles and descriptions.
   - Detects `research_internship`, `fellowship`, `scholarship`, `hackathon`, `open_source`, `conference`, `competition`, `grant`.
   - Avoids unnecessary LLM calls and zero token consumption for clear-cut opportunities.
2. **AI Fallback (For Ambiguous Opportunities)**:
   - Routes through `AIRouter.generate_structured` requesting a structured `ClassificationResult`.
   - Governed by budget limits (`MAX_REQUEST_COST`, `MAX_DAILY_AI_COST`) and the emergency `AI_KILL_SWITCH`.
   - Falls back gracefully to `category="other"`, `confidence=0.5` if AI is disabled or fails schema validation.

---

## 7. Opportunity Freshness & Lifecycle

- `freshness`:
  - `CURRENT`: Actively seen in the latest discovery run.
  - `STALE`: Source has not refreshed the item in >30 days.
  - `EXPIRED`: Application deadline is strictly in the past.
  - `UNKNOWN`: No deadline or recency signal available.
- `discovery_status`: `DISCOVERED` → `NORMALIZED` → `STORED`
- `verification_status`: Always `UNVERIFIED` during Phase C6.

---

## 8. API Endpoints

Mounted under `/api/v1/opportunities` and `/api/v1/search` ([app/routers/v1_opportunities.py](file:///d:/Intership%20Mailer/autocoldmailer/app/routers/v1_opportunities.py)):

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/opportunities` | Paginated list with filters (`opportunity_type`, `category`, `organization`, `freshness`, `is_remote`, `limit`, `offset`) |
| `GET` | `/api/v1/opportunities/{opportunity_id}` | Detailed opportunity view with all linked sources, requirements, and evidence citations |
| `GET` | `/api/v1/opportunities/sources` | System-wide source registry status and health metrics |
| `POST` | `/api/v1/opportunities/discover` | Trigger an automated discovery run across registered sources |
| `GET` | `/api/v1/search` | Search opportunities by keyword (`q`), title, org, or type |

---

## 9. Security & SSRF Protection

All outbound network requests pass through `validate_safe_url` ([app/sources/base.py](file:///d:/Intership%20Mailer/autocoldmailer/app/sources/base.py)):
- Schemes: Only `http` and `https` allowed (`file://`, `ftp://`, `gopher://` rejected).
- IP Filtering:
  - Loopback (`127.0.0.0/8`, `::1`)
  - Private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`)
  - Link-local and multicast ranges
  - Cloud metadata IPs (`169.254.169.254`)
  - Hostnames: `localhost` and internal domains rejected.
- Redirects: Handled with manual re-validation of each hop's `Location` header to prevent open redirect SSRF bypasses.

---

## 10. Agent Execution & Tracing

`DiscoveryManagerAgent` ([app/agents/opportunity/discovery.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/opportunity/discovery.py)) inherits from `BaseAgent`:
- Generates structured `execution_id` (`TAYO-<timestamp>-<uuid>`).
- Records steps, timing, source metrics, and failure counts into `AgentRun` and `AgentStep` tables.
- Traces transient retries and source-specific errors cleanly.

---

## 11. Adding a New Source Adapter

To add a new discovery source:
1. Subclass `SourceAdapter` in `app/sources/<source_name>.py`.
2. Define `allowed_domains`, `source_name`, and `source_type`.
3. Implement `parse(html_content: str, base_url: str) -> List[OpportunityCandidate]`.
4. Register the adapter instance in `SourceRegistry`:
   ```python
   from app.sources.registry import source_registry
   from app.sources.my_source import MySourceAdapter

   source_registry.register(MySourceAdapter())
   ```

---

## 12. Known Limitations & C7 Handoff

- **Discovery Only**: Information extracted reflects what is explicitly stated in source pages. It is unverified.
- **Dynamic JS Sites**: Adapters use standard async HTTP and BeautifulSoup. Sites requiring complex single-page JS execution will be supported in future extensions via a dedicated headless browser provider if permitted.
- **C7 Handoff**: `OpportunityResearchAgent` and `VerificationAgent` will consume records with `verification_status="UNVERIFIED"` to perform deep PI/lab verification, cross-source contradiction checks, and deadline validation.
