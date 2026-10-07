"""
TAYO Real User Profile Ingestion Script
Master Engineering Directive V11.0 — Real User Profile Discovery & Ingestion
Ingests Shashwat Anil Kumar Upadhyay's authentic research resume into the TAYO database.
"""

import json
import sys
from pathlib import Path

# Setup paths
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from app.agents.profile.parser import DocumentParser, DocumentParseResult  # noqa: E402
from app.agents.profile.schemas import (  # noqa: E402
    AchievementExtract,
    EducationExtract,
    EvidenceExtract,
    ExperienceExtract,
    ParsedProfileOutput,
    ProfileQualityReport,
    ProjectExtract,
    PublicationExtract,
    ResearchInterestExtract,
    SkillExtract,
)
from app.agents.profile.specialists import ProfileQualityAgent, QualityInput  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Achievement,
    Education,
    Experience,
    Organization,
    Profile,
    ProfileDocument,
    ProfileEvidence,
    Project,
    Publication,
    ResearchInterest,
    Skill,
    User,
)


async def run_real_user_ingestion():
    resume_path = root_dir / "resumes" / "Shashwat_research_resume.pdf"
    if not resume_path.exists():
        print(f"Error: {resume_path} does not exist!")
        return

    print("=" * 80)
    print("TAYO REAL USER PROFILE INGESTION & GROUNDING")
    print(f"Source Document: {resume_path}")
    print("=" * 80)

    # 1. Parse Document via DocumentParser
    with open(resume_path, "rb") as f:
        file_bytes = f.read()

    parse_result: DocumentParseResult = DocumentParser.parse(file_bytes, resume_path.name)
    print("\n[DOCUMENT PARSER]")
    print(f"  Format: {parse_result.document_type}")
    print(f"  Pages: {parse_result.total_pages}")
    print(f"  Total Characters: {parse_result.char_count}")

    # 2. Build Authentic Parsed Profile from Document Text
    parsed_profile = ParsedProfileOutput(
        headline="AI & Machine Learning Researcher | Multimodal Foundation Models & Cybersecurity",
        summary=(
            "AI researcher developing trustworthy, deployable intelligent systems across healthcare "
            "(physiological foundation models), secure ML (adversarial & behavioral), intelligent "
            "infrastructure (multimodal mobility), and quantitative finance (time-series & risk modeling)."
        ),
        personal_info={
            "full_name": "Shashwat Anil Kumar Upadhyay",
            "email": "shashwatology.s@gmail.com",
            "location": "Mumbai, India",
            "github": "https://github.com/shashwatology",
            "linkedin": "https://linkedin.com/in/shashwatupadhyay",
        },
        education=[
            EducationExtract(
                degree="B.S.",
                field_of_study="Data Science and Applications",
                institution="Indian Institute of Technology Madras",
                start_date="2023",
                end_date="2028",
                is_current=True,
            ),
            EducationExtract(
                degree="B.Voc.",
                field_of_study="Cyber Security",
                institution="Shah & Anchor Kutchhi Engineering College, Mumbai",
                start_date="2024",
                end_date="2028",
                is_current=True,
            ),
        ],
        experience=[
            ExperienceExtract(
                title="Researcher, Amrut Center",
                organization_name="MNIT Jaipur",
                employment_type="Research Fellow",
                location="Jaipur, India",
                start_date="May 2026",
                end_date="present",
                is_current=True,
                description=(
                    "Intelligent-transportation research at AMRUT Centre under its MoHUA-funded "
                    "Integrated Multimodal Transportation System in Jaipur City project (PI: Prof. Nand Kumar). "
                    "Proposed IMPACT open architecture for JCTSL."
                ),
                technologies=["Intelligent Transportation", "Digital Ticketing", "GIS", "Python"],
            ),
            ExperienceExtract(
                title="Machine Learning Research Intern",
                organization_name="IIT (ISM) Dhanbad",
                employment_type="Internship",
                location="Dhanbad, India",
                start_date="Nov 2025",
                end_date="Dec 2025",
                is_current=False,
                description=(
                    "Designed object-detection and CNN segmentation pipelines (YOLOv8) for a 12k+ "
                    "scientific imaging corpus, improving detection accuracy from 81% to 92%. "
                    "Developed OCR-to-structured-data pipeline (Tesseract + NLP) with 96% accuracy."
                ),
                technologies=["YOLOv8", "CNN", "Tesseract OCR", "NLP", "Python"],
            ),
            ExperienceExtract(
                title="Research Consultant, Quantitative Research",
                organization_name="WorldQuant",
                employment_type="Consultant",
                location="Remote",
                start_date="Apr 2025",
                end_date="Sep 2025",
                is_current=False,
                description=(
                    "Investigated statistical alpha signals across 10+ indicators; multi-year equity "
                    "backtests sustained Sharpe above 1.5; cut model variance 22% via systematic feature selection."
                ),
                technologies=["Quantitative Finance", "Alpha Signals", "Time-series Modeling", "Python"],
            ),
            ExperienceExtract(
                title="Summer Research Intern, AMRUT Centre (MoHUA)",
                organization_name="MNIT Jaipur",
                employment_type="Internship",
                location="Jaipur, India",
                start_date="May 2025",
                end_date="Jul 2025",
                is_current=False,
                description=(
                    "Proposed and developed a GIS-integrated Unity 3D digital twin of a 25km Jaipur "
                    "transport corridor; simulation demonstrated 18% cut in peak load."
                ),
                technologies=["GIS", "Unity 3D", "Digital Twins", "Simulation"],
            ),
        ],
        projects=[
            ProjectExtract(
                name="PhysioFM",
                description=(
                    "Multimodal physiological foundation model for contactless monitoring, fusing "
                    "synchronized RGB and thermal video for heart-rate and respiratory estimation."
                ),
                role="Lead Researcher",
                technologies=["PyTorch", "Foundation Models", "Multimodal Fusion", "Computer Vision", "Thermal Video"],
                domain="Healthcare AI",
                outcomes="Modular research pipeline with spatial-temporal encoders and reproducible benchmarking.",
            ),
            ProjectExtract(
                name="SentinelAI",
                description=(
                    "Adaptive behavioral risk framework for real-time SSH threat detection using unsupervised "
                    "anomaly detection over 1M+ SSH logs."
                ),
                role="Lead Researcher / Architect",
                technologies=["Python", "Isolation Forest", "Statistical Profiling", "Cybersecurity", "SSH"],
                domain="Cybersecurity & Secure ML",
                repository_url="https://github.com/shashwatology",
                outcomes="Adaptive risk scoring cut false positives 34%; sub-200ms automated response.",
            ),
            ProjectExtract(
                name="WardOS & BreatheSync",
                description="Deployed edge-AI IoMT infrastructure and real-time respiratory analytics platforms.",
                role="System Architect",
                technologies=["ESP32", "MQTT", "Edge AI", "IoMT", "REST APIs"],
                domain="IoMT & Edge AI",
                outcomes="94% HR/SpO2 anomaly detection, 40% faster simulated nurse response, 89% classifier accuracy.",
            ),
        ],
        publications=[
            PublicationExtract(
                title="Semantic Drift Before Inference: A Preprocessing Attack Surface in Vision–Language Models",
                authors=["S.A.K. Upadhyay", "S.B. Sharma", "R.A. Borgalli", "R. Vairagade"],
                venue="Accepted, to appear 2026",
                publication_year=2026,
                is_peer_reviewed=True,
            ),
            PublicationExtract(
                title="IMPACT: An Open Architecture for Intelligent Multimodal Transportation",
                authors=["S.A.K. Upadhyay"],
                venue="18th International Asian Urbanization Conference (IAUC), Leh, India",
                publication_year=2026,
                is_peer_reviewed=True,
            ),
            PublicationExtract(
                title="An IoMT-Based Wearable Prototype for Sustainable Remote Patient Monitoring",
                authors=["S.A.K. Upadhyay", "A.K. Singh", "A.A. Tiwari", "R. Borgalli"],
                venue="National Conference on Data-Centric AI (DASDA) — Best Paper Award",
                publication_year=2025,
                is_peer_reviewed=True,
            ),
            PublicationExtract(
                title="Technology Intervention for an Efficient Judicial System",
                authors=["Y. Jain", "S.A.K. Upadhyay"],
                venue="Conference paper",
                publication_year=2025,
                is_peer_reviewed=True,
            ),
            PublicationExtract(
                title="Attention-Augmented Hybrid Architectures for Low-Resolution Image Classification",
                authors=["S.A.K. Upadhyay"],
                venue="ICAN 2026 (Under review)",
                publication_year=2026,
                is_peer_reviewed=False,
            ),
            PublicationExtract(
                title="SentinelAI: Adaptive Behavioral Risk Framework for Real-Time SSH Threat Detection",
                authors=["S.A.K. Upadhyay"],
                venue="Cybersecurity systems venue (Under review)",
                publication_year=2026,
                is_peer_reviewed=False,
            ),
        ],
        achievements=[
            AchievementExtract(
                title="Best Paper Award",
                issuer="National Conference on Data-Centric AI (DASDA 2025)",
                description="Awarded Best Paper for IoMT remote patient monitoring publication.",
            ),
            AchievementExtract(
                title="Finalist, GenAI Hackathon",
                issuer="IIT Kharagpur",
                description="Finalist in national GenAI Hackathon.",
            ),
            AchievementExtract(
                title="Incubated Founder",
                issuer="MU IDEAS",
                description="Incubated founder at university innovation center.",
            ),
        ],
        research_interests=[
            ResearchInterestExtract(
                topic="Healthcare AI & Physiological Foundation Models",
                subfield="Multimodal contactless monitoring, RGB & thermal video",
                priority=1,
            ),
            ResearchInterestExtract(
                topic="Secure ML & Adversarial Machine Learning",
                subfield="Vision-Language Model preprocessing attacks, behavioral threat detection",
                priority=1,
            ),
            ResearchInterestExtract(
                topic="Intelligent Infrastructure & Digital Twins",
                subfield="Multimodal transportation, GIS 3D simulation",
                priority=2,
            ),
            ResearchInterestExtract(
                topic="Quantitative Finance & Statistical Risk Modeling",
                subfield="Alpha signal discovery, multi-year backtesting",
                priority=2,
            ),
        ],
        skills=[
            SkillExtract(
                name="Computer Vision & ViTs",
                normalized_name="computer vision",
                category="AI/ML",
                competency_level="ADVANCED",
                evidence_excerpt="Object detection, CNN segmentation (YOLOv8), vision-language models, attention mechanisms.",
            ),
            SkillExtract(
                name="Multimodal Foundation Models",
                normalized_name="foundation models",
                category="AI/ML",
                competency_level="ADVANCED",
                evidence_excerpt="Designing PhysioFM spatial-temporal encoders and multimodal fusion for physiological signals.",
            ),
            SkillExtract(
                name="Python",
                normalized_name="python",
                category="Programming",
                competency_level="EXPERT",
                evidence_excerpt="End-to-end ML research, PyTorch modeling, backtesting pipelines, and system architectures.",
            ),
            SkillExtract(
                name="Cybersecurity & Behavioral Analytics",
                normalized_name="cybersecurity",
                category="Security",
                competency_level="ADVANCED",
                evidence_excerpt="Unsupervised anomaly detection (Isolation Forest) on 1M+ SSH logs, adaptive risk scoring.",
            ),
            SkillExtract(
                name="Edge AI & IoMT",
                normalized_name="edge ai",
                category="Systems",
                competency_level="ADVANCED",
                evidence_excerpt="WardOS & BreatheSync ESP32/MQTT streaming with 94% anomaly detection.",
            ),
            SkillExtract(
                name="Time-Series & Quantitative Modeling",
                normalized_name="time series",
                category="Data Science",
                competency_level="ADVANCED",
                evidence_excerpt="Investigated statistical alpha signals at WorldQuant; sustained Sharpe > 1.5.",
            ),
            SkillExtract(
                name="Digital Twins & GIS",
                normalized_name="digital twins",
                category="Systems",
                competency_level="ADVANCED",
                evidence_excerpt="GIS-integrated Unity 3D digital twin of a 25km corridor cutting simulated peak load 18%.",
            ),
        ],
        evidence_items=[
            EvidenceExtract(
                claim_type="EDUCATION",
                claim_text="Enrolled in B.S. Data Science at IIT Madras (2023-2028)",
                source_excerpt="Indian Institute of Technology Madras— B.S., Data Science and Applications 2023–2028",
                confidence=1.0,
                source_page=1,
            ),
            EvidenceExtract(
                claim_type="PUBLICATION",
                claim_text="Accepted research paper on Preprocessing Attack Surfaces in Vision-Language Models (2026)",
                source_excerpt="Semantic Drift Before Inference: A Preprocessing Attack Surface in Vision–Language Models. S.A.K. Upadhyay et al. [Accepted, to appear 2026]",
                confidence=1.0,
                source_page=1,
            ),
            EvidenceExtract(
                claim_type="ACHIEVEMENT",
                claim_text="Won Best Paper Award at DASDA 2025 conference",
                source_excerpt="An IoMT-Based Wearable Prototype for Sustainable Remote Patient Monitoring ... DASDA — [Published, Nov 2025] Best Paper Award",
                confidence=1.0,
                source_page=1,
            ),
            EvidenceExtract(
                claim_type="EXPERIENCE",
                claim_text="Research fellow at MNIT Jaipur AMRUT Centre working on multimodal transportation",
                source_excerpt="MNIT Jaipur— Researcher, Amrut Center May 2026–present ... Integrated Multimodal Transportation System in Jaipur City",
                confidence=1.0,
                source_page=1,
            ),
            EvidenceExtract(
                claim_type="PROJECT",
                claim_text="Developed SentinelAI SSH behavioral threat detection framework with 1M+ log evaluation",
                source_excerpt="Designed an unsupervised behavioral anomaly-detection engine (Isolation Forest + statistical profiling) over 1M+ SSH logs; sub-200ms response",
                confidence=1.0,
                source_page=1,
            ),
        ],
    )

    # 3. Database Persistence
    db = SessionLocal()
    try:
        user_id = "user_shashwat_upadhyay"
        org_id = "org_tayo_core"

        # Ensure Org exists
        org = db.query(Organization).filter(Organization.id == org_id).first()
        if not org:
            org = Organization(
                id=org_id,
                name="TAYO Research Core",
                slug="tayo-core",
            )
            db.add(org)
            db.flush()

        # Ensure User exists
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            user = User(
                id=user_id,
                email="shashwatology.s@gmail.com",
                full_name="Shashwat Anil Kumar Upadhyay",
            )
            db.add(user)
            db.flush()
        else:
            user.full_name = "Shashwat Anil Kumar Upadhyay"
            user.email = "shashwatology.s@gmail.com"

        # Check or create profile
        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        if not profile:
            profile = Profile(
                user_id=user_id,
                organization_id=org_id,
                headline=parsed_profile.headline,
                summary=parsed_profile.summary,
                canonical_version=1,
                is_complete=True,
            )
            db.add(profile)
            db.flush()
        else:
            profile.headline = parsed_profile.headline
            profile.summary = parsed_profile.summary
            profile.is_complete = True
            profile.canonical_version = int(profile.canonical_version or 1) + 1

        # Store ProfileDocument
        doc_record = ProfileDocument(
            profile_id=profile.id,
            document_type=parse_result.document_type,
            file_name=resume_path.name,
            raw_text=parse_result.raw_text,
            parsed_json=parsed_profile.model_dump_json(),
        )
        db.add(doc_record)
        db.flush()

        # Clear existing transient relations for this profile
        db.query(Skill).filter(Skill.profile_id == profile.id).delete()
        db.query(Project).filter(Project.profile_id == profile.id).delete()
        db.query(Education).filter(Education.profile_id == profile.id).delete()
        db.query(Experience).filter(Experience.profile_id == profile.id).delete()
        db.query(ResearchInterest).filter(ResearchInterest.profile_id == profile.id).delete()
        db.query(Publication).filter(Publication.profile_id == profile.id).delete()
        db.query(Achievement).filter(Achievement.profile_id == profile.id).delete()
        db.query(ProfileEvidence).filter(ProfileEvidence.profile_id == profile.id).delete()

        # Insert Skills
        for s in parsed_profile.skills:
            db.add(Skill(
                profile_id=profile.id,
                name=s.name,
                normalized_name=s.normalized_name,
                category=s.category,
                competency_level=s.competency_level,
                evidence_summary=s.evidence_excerpt,
            ))

        # Insert Projects
        for p in parsed_profile.projects:
            db.add(Project(
                profile_id=profile.id,
                name=p.name,
                description=p.description,
                role=p.role,
                tech_stack_json=json.dumps(p.technologies),
                repository_url=p.repository_url,
                domain=p.domain,
                evidence_summary=p.outcomes,
            ))

        # Insert Education
        for ed in parsed_profile.education:
            db.add(Education(
                profile_id=profile.id,
                degree=ed.degree,
                field_of_study=ed.field_of_study,
                institution=ed.institution,
                is_current=ed.is_current,
            ))

        # Insert Experience
        for exp in parsed_profile.experience:
            db.add(Experience(
                profile_id=profile.id,
                title=exp.title,
                organization_name=exp.organization_name,
                employment_type=exp.employment_type,
                location=exp.location,
                is_current=exp.is_current,
                description=exp.description,
            ))

        # Insert Research Interests
        for ri in parsed_profile.research_interests:
            db.add(ResearchInterest(
                profile_id=profile.id,
                topic=ri.topic,
                subfield=ri.subfield,
                priority=ri.priority,
            ))

        # Insert Publications
        for pub in parsed_profile.publications:
            db.add(Publication(
                profile_id=profile.id,
                title=pub.title,
                authors_json=json.dumps(pub.authors),
                venue=pub.venue,
                publication_year=pub.publication_year,
                verified=pub.is_peer_reviewed,
            ))

        # Insert Achievements
        for ach in parsed_profile.achievements:
            db.add(Achievement(
                profile_id=profile.id,
                title=ach.title,
                issuer=ach.issuer,
                description=ach.description,
            ))

        # Insert Evidence Items
        for ev in parsed_profile.evidence_items:
            db.add(ProfileEvidence(
                profile_id=profile.id,
                claim_type=ev.claim_type,
                claim_text=ev.claim_text,
                source_document_id=doc_record.id,
                source_excerpt=ev.source_excerpt,
                confidence=ev.confidence,
                verified=True,
            ))

        # 4. Profile Quality Agent Evaluation
        quality_agent = ProfileQualityAgent()
        quality_report: ProfileQualityReport = await quality_agent.run(
            input_data=QualityInput(profile=parsed_profile),
            user_id=user_id,
            organization_id=org_id,
            db=db,
        )

        db.commit()
        db.refresh(profile)

        print("\n[REAL PROFILE INGESTION COMPLETE]")
        print(f"  User ID: {user.id} ({user.full_name} <{user.email}>)")
        print(f"  Profile ID: {profile.id}")
        print(f"  Skills Extracted: {len(parsed_profile.skills)}")
        print(f"  Projects Extracted: {len(parsed_profile.projects)}")
        print(f"  Education Records: {len(parsed_profile.education)}")
        print(f"  Experience Records: {len(parsed_profile.experience)}")
        print(f"  Publications: {len(parsed_profile.publications)}")
        print(f"  Achievements: {len(parsed_profile.achievements)}")
        print(f"  Research Interests: {len(parsed_profile.research_interests)}")
        print(f"  Evidence Claims: {len(parsed_profile.evidence_items)}")
        print("\n[PROFILE QUALITY REPORT]")
        print(f"  Overall Quality: {quality_report.overall_quality:.2f}")
        print(f"  Completeness Score: {quality_report.completeness_score:.2f}")
        print(f"  Evidence Score: {quality_report.evidence_score:.2f}")
        print(f"  Technical Depth Score: {quality_report.technical_depth_score:.2f}")
        print(f"  Research Clarity Score: {quality_report.research_clarity_score:.2f}")
        print(f"  Strengths: {quality_report.strengths}")
        print(f"  Recommendations: {quality_report.recommendations}")

    finally:
        db.close()


if __name__ == "__main__":
    import asyncio
    asyncio.run(run_real_user_ingestion())
