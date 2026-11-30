"""
TAYO Profile Intelligence Test Suite
Validates document parsing (PDF, DOCX, TXT), agentic extraction,
fact grounding, quality assessment, and REST API endpoints.
"""

import io
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.agents.profile.manager import profile_manager
from app.agents.profile.parser import DocumentParser, DocumentParseResult
from app.agents.profile.schemas import (
    EducationExtract,
    ExperienceExtract,
    ParsedProfileOutput,
    ProjectExtract,
    SkillExtract,
)
from app.agents.profile.specialists import IngestionInput, PortfolioIngestionAgent, ProfileQualityAgent, QualityInput
from app.main import app
from app.models import Profile, ProfileDocument, ProfileEvidence, Project, Skill, User
from tests.conftest import auth_headers, create_test_user


@pytest.fixture
def sample_resume_text() -> str:
    return (
        "ALEX CHEN\n"
        "Email: alex.chen@stanford.edu | GitHub: github.com/alexchen-ai | Location: Stanford, CA\n\n"
        "RESEARCH SUMMARY\n"
        "Undergraduate researcher focused on Distributed Systems and Graph Neural Networks.\n"
        "Experienced in PyTorch, CUDA kernel optimization, and high-throughput backend services in FastAPI and Go.\n\n"
        "EDUCATION\n"
        "Stanford University — B.S. in Computer Science (AI Track)\n"
        "Expected Graduation: June 2026 | GPA: 3.92 / 4.0\n"
        "Relevant Coursework: CS 229 (Machine Learning), CS 144 (Networking), CS 224W (Graph ML).\n\n"
        "RESEARCH & WORK EXPERIENCE\n"
        "Stanford AI Lab (SAIL) — Undergraduate Research Assistant\n"
        "September 2024 – Present | Stanford, CA\n"
        "- Developed scalable Graph Transformer models for molecular property prediction in PyTorch Geometric.\n"
        "- Improved training throughput by 3.2x across multi-GPU clusters using mixed-precision training.\n\n"
        "PROJECTS\n"
        "1. FastKV: Distributed In-Memory Key-Value Store\n"
        "- Built a distributed Raft consensus-backed key-value store in Go handling 45,000 ops/sec.\n"
        "- Implemented snapshotting, log compaction, and dynamic cluster membership re-balancing.\n"
        "- Tech: Go, Raft, gRPC, Protobuf, Docker.\n\n"
        "2. DeepGraphEmbed: Sparse GNN Training Engine\n"
        "- Implemented custom CUDA sparse matrix multiplication kernels for memory-efficient GNN forward passes.\n"
        "- Reduced GPU peak memory consumption by 42% on the OGB-Arxiv benchmark.\n"
        "- Tech: C++, CUDA, PyTorch, LibTorch.\n\n"
        "SKILLS\n"
        "Languages: Python, Go, C++, SQL, TypeScript\n"
        "ML & AI: PyTorch, PyTorch Geometric, CUDA, HuggingFace, NumPy, Scikit-Learn\n"
        "Systems & Cloud: Docker, Kubernetes, Linux, Git, PostgreSQL, Redis, AWS Bedrock\n\n"
        "PUBLICATIONS\n"
        "- A. Chen et al., 'Accelerating Graph Convolutional Networks with Sparse Block Matrix Tiling,'\n"
        "  Preprint under review at MLSys 2026.\n"
    )



def test_document_parser_txt(sample_resume_text: str):
    """Test text parsing with whitespace normalization and line metrics."""
    txt_bytes = sample_resume_text.encode("utf-8")
    result: DocumentParseResult = DocumentParser.parse(txt_bytes, "resume.txt")

    assert result.document_type == "TXT"
    assert result.total_pages == 1
    assert "ALEX CHEN" in result.raw_text
    assert "FastKV" in result.raw_text
    assert result.char_count > 500


def test_document_parser_pdf(sample_resume_text: str):
    """Test PDF generation and parsing with page boundary tracking."""
    import pypdf

    # Generate synthetic in-memory PDF
    writer = pypdf.PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    pdf_buffer = io.BytesIO()
    writer.write(pdf_buffer)
    pdf_bytes = pdf_buffer.getvalue()

    result = DocumentParser.parse_pdf(pdf_bytes, "synthetic_resume.pdf")
    assert result.document_type == "PDF"
    assert result.total_pages >= 1


def test_document_parser_docx(sample_resume_text: str):
    """Test Microsoft Word DOCX parsing."""
    import docx

    doc = docx.Document()
    doc.add_heading("Alex Chen - CV", 0)
    doc.add_paragraph("Education: Stanford University, B.S. Computer Science")
    doc.add_paragraph("Skills: Python, PyTorch, Go, Distributed Systems")

    docx_buffer = io.BytesIO()
    doc.save(docx_buffer)
    docx_bytes = docx_buffer.getvalue()

    result = DocumentParser.parse_docx(docx_bytes, "candidate.docx")
    assert result.document_type == "DOCX"
    assert "Stanford University" in result.raw_text
    assert "Distributed Systems" in result.raw_text


@pytest.mark.asyncio
async def test_portfolio_ingestion_agent(sample_resume_text: str):
    """Test PortfolioIngestionAgent structured parsing using mock AI."""
    agent = PortfolioIngestionAgent()
    input_data = IngestionInput(
        raw_text=sample_resume_text,
        filename="alex_chen_cv.txt",
        document_type="RESUME",
    )

    output: Any = await agent.run(input_data=input_data)
    assert output.extraction_success is True
    assert output.parsed_profile is not None
    assert len(output.parsed_profile.skills) >= 1
    assert len(output.parsed_profile.evidence_items) >= 1


@pytest.mark.asyncio
async def test_profile_quality_agent():
    """Test multidimensional profile quality scoring and explainable recommendations."""
    agent = ProfileQualityAgent()
    profile = ParsedProfileOutput(
        headline="AI & Distributed Systems Researcher",
        summary="Undergraduate researcher working on GNN acceleration and high-throughput systems.",
        education=[
            EducationExtract(
                degree="B.S. in Computer Science",
                institution="Stanford University",
                gpa="3.92",
            )
        ],
        experience=[
            ExperienceExtract(
                title="Research Assistant",
                organization_name="Stanford AI Lab",
                technologies=["PyTorch", "CUDA"],
            )
        ],
        skills=[
            SkillExtract(name="PyTorch", normalized_name="pytorch", competency_level="ADVANCED", evidence_excerpt="SAIL GNN research"),
            SkillExtract(name="CUDA", normalized_name="cuda", competency_level="ADVANCED", evidence_excerpt="Sparse GNN kernels"),
            SkillExtract(name="Go", normalized_name="go", competency_level="INTERMEDIATE", evidence_excerpt="FastKV distributed store"),
            SkillExtract(name="Distributed Systems", normalized_name="distributed systems", competency_level="ADVANCED", evidence_excerpt="Raft consensus"),
            SkillExtract(name="FastAPI", normalized_name="fastapi", competency_level="INTERMEDIATE", evidence_excerpt="Backend microservices"),
        ],
        projects=[
            ProjectExtract(
                name="FastKV",
                description="Distributed Raft consensus key-value store in Go",
                technologies=["Go", "Raft", "gRPC"],
                outcomes="45,000 ops/sec with snapshotting",
                evidence_excerpt="Raft consensus-backed KV store handling 45,000 ops/sec",
            ),
            ProjectExtract(
                name="DeepGraphEmbed",
                description="Custom CUDA sparse matrix multiplication kernels for GNNs",
                technologies=["C++", "CUDA", "PyTorch"],
                outcomes="42% peak memory reduction",
                evidence_excerpt="Custom CUDA kernels reducing peak memory by 42%",
            ),
        ],
    )

    report: Any = await agent.run(input_data=QualityInput(profile=profile))
    assert 0.0 <= report.overall_quality <= 1.0
    assert report.completeness_score >= 0.70
    assert report.evidence_score >= 0.80
    assert len(report.strengths) >= 1
    assert len(report.recommendations) >= 1


@pytest.mark.asyncio
async def test_profile_manager_end_to_end_flow(db_session: Session, sample_resume_text: str):
    """Test full ProfileManager lifecycle: ingest -> parse -> ground -> score -> persist."""
    # A document can only be ingested for a registered account: nothing creates one on the fly.
    with pytest.raises(ValueError):
        await profile_manager.ingest_document(
            file_bytes=sample_resume_text.encode("utf-8"),
            filename="alex_chen_resume.txt",
            user_id="usr_never_registered",
            organization_id=None,
            db=db_session,
        )
    assert db_session.query(User).count() == 0

    user_id = create_test_user(db_session, with_workspace=False).id
    result = await profile_manager.ingest_document(
        file_bytes=sample_resume_text.encode("utf-8"),
        filename="alex_chen_resume.txt",
        user_id=user_id,
        organization_id=None,
        db=db_session,
    )

    assert result["status"] == "success"
    assert result["user_id"] == user_id
    assert result["skills_extracted"] >= 1
    assert result["evidence_count"] >= 1

    # Verify Database Persistence
    db_profile = db_session.query(Profile).filter(Profile.user_id == user_id).first()
    assert db_profile is not None
    assert db_profile.is_complete is True
    assert len(db_profile.skills) >= 1
    assert len(db_profile.projects) >= 1
    assert len(db_profile.evidence) >= 1

    # Verify Evidence Fact-Grounding
    for ev in db_profile.evidence:
        assert ev.claim_type in ["SKILL", "PROJECT", "EDUCATION", "EXPERIENCE", "PUBLICATION", "RESEARCH"]
        assert ev.source_excerpt is not None
        assert ev.confidence > 0.0

    # Test Quality Report Retrieval
    quality_report = await profile_manager.get_quality_report(user_id=user_id, db=db_session)
    assert quality_report.overall_quality > 0.0


def test_profile_api_endpoints(db_session: Session, sample_resume_text: str):
    """Test FastAPI v1 Profile endpoints: upload, retrieve, and quality (the caller's own profile only)."""
    files = {"file": ("alex_resume.txt", sample_resume_text.encode("utf-8"), "text/plain")}

    # 0. No session token: nothing is stored and nobody's profile is shown
    anonymous = TestClient(app)
    assert anonymous.post("/api/v1/profile/documents/upload?user_id=usr_api_candidate_99", files=files).status_code == 401
    assert anonymous.get("/api/v1/profile?user_id=usr_api_candidate_99").status_code == 401
    assert anonymous.get("/api/v1/profile/quality?user_id=usr_api_candidate_99").status_code == 401
    assert db_session.query(User).count() == 0

    user = create_test_user(db_session)
    user_id = user.id
    client = TestClient(app, headers=auth_headers(user))

    # 1. Upload valid resume
    resp = client.post("/api/v1/profile/documents/upload", files=files)
    assert resp.status_code == 201
    data = resp.json()
    assert data["status"] == "success"
    assert data["user_id"] == user_id
    assert "quality_report" in data

    # 2. Retrieve canonical profile
    get_resp = client.get("/api/v1/profile")
    assert get_resp.status_code == 200
    profile_data = get_resp.json()
    assert profile_data["user_id"] == user_id
    assert profile_data["is_complete"] is True
    assert len(profile_data["skills"]) >= 1

    # 3. Retrieve explainable quality assessment
    quality_resp = client.get("/api/v1/profile/quality")
    assert quality_resp.status_code == 200
    q_data = quality_resp.json()
    assert "overall_quality" in q_data
    assert "strengths" in q_data
    assert "recommendations" in q_data

    # 4. Reject unsupported file extensions
    bad_files = {"file": ("malicious.exe", b"binarycontent", "application/octet-stream")}
    bad_resp = client.post("/api/v1/profile/documents/upload", files=bad_files)
    assert bad_resp.status_code == 400
    assert "Unsupported file format" in bad_resp.json()["detail"]
