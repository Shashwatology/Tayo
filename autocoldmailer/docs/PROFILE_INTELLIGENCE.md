# TAYO Profile Intelligence Subsystem
**Master Engineering Directive V4.0 — Vertical Slice Specification**

---

## 1. System Overview

The **Profile Intelligence Subsystem** is TAYO's foundational ingestion and fact-grounding engine. Its primary directive is to eliminate superficial keyword matching and construct a high-fidelity, evidence-grounded canonical representation of an applicant's complete technical and academic trajectory.

```
USER UPLOAD (PDF / DOCX / TXT)
               │
               ▼
       DocumentParser
   (Page/Paragraph Anchors)
               │
               ▼
   PortfolioIngestionAgent
 (Structured JSON Extraction)
               │
       ┌───────┴───────┐
       ▼               ▼
Fact Grounding    Relational DB
(ProfileEvidence) (41 Sub-Tables)
       │               │
       └───────┬───────┘
               ▼
      ProfileQualityAgent
(Multi-Dimensional Evaluation)
               │
               ▼
CANONICAL PROFILE + QUALITY REPORT
```

---

## 2. Ingestion & Multi-Format Parsing

The `DocumentParser` ([app/agents/profile/parser.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/profile/parser.py)) operates as a resilient multi-format preprocessor:

| Format | Parsing Engine | Metadata Captured | Fallback Strategy |
|---|---|---|---|
| **PDF** | `pypdf.PdfReader` | Page numbers, char count, encryption flags | Raw text stream with replacement |
| **DOCX** | `python-docx.Document` | Paragraph index, tabular structures | UTF-8 replacement decode |
| **TXT / MD** | Native multi-encoding | UTF-8, UTF-8-sig, Latin-1, CP1252 | Lossless byte substitution |

All document outputs maintain line and page anchors (`DocumentPage`), ensuring that downstream evidence claims reference concrete page numbers.

---

## 3. Grounded Profile Extraction

The `PortfolioIngestionAgent` ([app/agents/profile/specialists.py](file:///d:/Intership%20Mailer/autocoldmailer/app/agents/profile/specialists.py)) extracts the candidate's canonical profile:

1. **Personal Information**: Name, headline, research summary, portfolio/GitHub links.
2. **Education**: University, degree, major, graduation dates, GPA, coursework.
3. **Experience**: Roles, organizations, employment types, dates, responsibilities.
4. **Demonstrated Projects**: Project name, architecture description, technologies used, repository links, live demos, and measurable outcomes.
5. **Verified Competencies**: Competency name, normalized taxonomy tag, categorized domain (ML/AI, Systems, Backend, etc.), inferred proficiency level (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`), and evidence citation.
6. **Academic Track Record**: Research interests, subfields, priority rankings, publication history (DOIs, venues, peer-reviewed flags), and competitive achievements.

---

## 4. Evidence Fact-Grounding Engine

To prevent hallucination, the system mandates that claims are grounded in raw document excerpts:

- **Database Model**: `ProfileEvidence` (`profile_evidence` table)
- **Claim Types**: `SKILL`, `PROJECT`, `EDUCATION`, `EXPERIENCE`, `PUBLICATION`, `RESEARCH`
- **Fields**:
  - `claim_text`: The asserted qualification (e.g. "Proficiency in PyTorch (ADVANCED)").
  - `source_document_id`: Foreign key link to the raw `ProfileDocument` artifact.
  - `source_excerpt`: Verbatim snippet from the uploaded document where the claim is substantiated.
  - `confidence`: Confidence score (0.0 to 1.0).
  - `verified`: Boolean indicating factual verification status.

---

## 5. Explainable Profile Quality Assessment

Rather than producing arbitrary numbers, the `ProfileQualityAgent` evaluates candidate profiles along four transparent, verifiable dimensions:

$$\text{Overall Quality} = 0.35 \cdot C + 0.25 \cdot E + 0.25 \cdot D + 0.15 \cdot R$$

Where:
- **$C$ (Completeness)**: Evaluates the presence of headline, summary, education, $\ge 3$ skills, projects, experience, and research interests.
- **$E$ (Evidence Grounding)**: Ratio of technical skills and projects backed by verifiable text citations.
- **$D$ (Technical Depth)**: Measures project complexity, architectural descriptions, and quantified outcomes.
- **$R$ (Research Clarity)**: Identifies defined research domains, publications, and graduate/undergraduate research focus.

### Feedback Loop
- **Identified Strengths**: Highlights established competencies and strong portfolio areas.
- **Actionable Gaps**: Pinpoints missing summary, lack of research subfields, or ungrounded skills.
- **Targeted Recommendations**: Concrete suggestions for the applicant to improve their competitive positioning.

---

## 6. API Reference

### 6.1 Upload & Ingest Document
- **Endpoint**: `POST /api/v1/profile/documents/upload`
- **Payload**: Multipart file (`.pdf`, `.docx`, `.txt`)
- **Access**: needs a session token. The document goes to the caller's own profile; a `user_id` or `organization_id` in the query is not read. Files over `MAX_UPLOAD_BYTES` (5 MB) answer `413`, and uploads count against the caller's AI request limit (`429`).
- **Response**:
```json
{
  "status": "success",
  "profile_id": "93665bc7-5c24-4f80-9289-e137b019ee65",
  "user_id": "usr_test_alex_001",
  "document_id": "6d321528-5696-4191-be5a-d1e57c6691fc",
  "filename": "alex_chen_resume.txt",
  "document_type": "TXT",
  "char_count": 1890,
  "skills_extracted": 5,
  "projects_extracted": 2,
  "education_extracted": 1,
  "experience_extracted": 1,
  "evidence_count": 7,
  "quality_report": {
    "overall_quality": 0.88,
    "completeness_score": 0.86,
    "evidence_score": 1.0,
    "technical_depth_score": 0.80,
    "research_clarity_score": 0.90,
    "strengths": [
      "Broad technical skill base with 5 identified competencies.",
      "Demonstrated project portfolio with 2 built systems."
    ],
    "gaps": [],
    "recommendations": [
      "Profile is well-grounded and ready for high-fidelity opportunity matching."
    ]
  }
}
```

### 6.2 Retrieve Canonical Profile
- **Endpoint**: `GET /api/v1/profile` (or `GET /api/v1/profile/me`), with a session token: always the caller's own profile
- **Response**: Full `ProfileResponse` including skills, projects, education, experience, research interests, publications, achievements, and grounding evidence.

### 6.3 Real-Time Quality Report
- **Endpoint**: `GET /api/v1/profile/quality`, with a session token: always the caller's own profile
- **Response**: `ProfileQualityReportSchema` containing real-time scores, strengths, gaps, and recommendations.
