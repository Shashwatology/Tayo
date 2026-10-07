"""
TAYO Profile Intelligence Manager
Coordinates document ingestion, specialist agent execution, fact grounding,
quality evaluation, and transactional database persistence.
"""

import json
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from ...models import (
    Achievement,
    Education,
    Experience,
    Profile,
    ProfileDocument,
    ProfileEvidence,
    Project,
    Publication,
    ResearchInterest,
    Skill,
    User,
)
from .parser import DocumentParser, DocumentParseResult
from .schemas import (
    EducationExtract,
    ExperienceExtract,
    ParsedProfileOutput,
    ProfileQualityReport,
    ProjectExtract,
    PublicationExtract,
    ResearchInterestExtract,
    SkillExtract,
)
from .specialists import (
    IngestionInput,
    PortfolioIngestionAgent,
    ProfileQualityAgent,
    QualityInput,
)


class ProfileManager:
    """Orchestrator for candidate profile intelligence and evidence management."""

    def __init__(self):
        self.ingestion_agent = PortfolioIngestionAgent()
        self.quality_agent = ProfileQualityAgent()

    async def ingest_document(
        self,
        file_bytes: bytes,
        filename: str,
        user_id: str,
        organization_id: str | None,
        db: Session,
    ) -> dict[str, Any]:
        """
        End-to-end ingestion workflow:
        Parse -> Ingest & Extract -> Ground Evidence -> Evaluate Quality -> Persist -> Return
        """
        # 1. Parse document into clean text with page anchors
        parse_result: DocumentParseResult = DocumentParser.parse(file_bytes, filename)

        # 2. Ensure User and Profile root record exist
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            user = User(
                id=user_id,
                email=f"user_{user_id[:8]}@tayo.internal",
                full_name="TAYO Candidate",
            )
            db.add(user)
            db.flush()

        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        if not profile:
            profile = Profile(
                user_id=user_id,
                organization_id=organization_id,
                headline="Candidate Profile",
                canonical_version=1,
                is_complete=False,
            )
            db.add(profile)
            db.flush()

        # 3. Store raw ProfileDocument artifact
        doc_record = ProfileDocument(
            profile_id=profile.id,
            document_type=parse_result.document_type,
            file_name=filename,
            raw_text=parse_result.raw_text,
            parsed_json=None,
        )
        db.add(doc_record)
        db.flush()

        # 4. Run Portfolio Ingestion Agent
        agent_input = IngestionInput(
            raw_text=parse_result.raw_text,
            filename=filename,
            document_type=parse_result.document_type,
        )
        agent_output: Any = await self.ingestion_agent.run(
            input_data=agent_input,
            user_id=user_id,
            organization_id=organization_id,
            db=db,
        )
        parsed_data: ParsedProfileOutput = agent_output.parsed_profile

        # Update doc parsed_json
        doc_record.parsed_json = parsed_data.model_dump_json()  # type: ignore[assignment]

        # 5. Persist canonical extracted profile fields
        if parsed_data.headline:
            profile.headline = parsed_data.headline  # type: ignore[assignment]
        if parsed_data.summary:
            profile.summary = parsed_data.summary  # type: ignore[assignment]
        profile.canonical_version = int(profile.canonical_version or 1) + 1  # type: ignore[assignment]
        profile.updated_at = datetime.now(UTC)  # type: ignore[assignment]

        # Clear existing transient relations to replace with freshly parsed canonical data
        db.query(Skill).filter(Skill.profile_id == profile.id).delete()
        db.query(Project).filter(Project.profile_id == profile.id).delete()
        db.query(Education).filter(Education.profile_id == profile.id).delete()
        db.query(Experience).filter(Experience.profile_id == profile.id).delete()
        db.query(ResearchInterest).filter(ResearchInterest.profile_id == profile.id).delete()
        db.query(Publication).filter(Publication.profile_id == profile.id).delete()
        db.query(Achievement).filter(Achievement.profile_id == profile.id).delete()
        db.query(ProfileEvidence).filter(ProfileEvidence.profile_id == profile.id).delete()

        # Persist Skills
        for s in parsed_data.skills:
            skill_obj = Skill(
                profile_id=profile.id,
                name=s.name,
                normalized_name=s.normalized_name.lower().strip(),
                category=s.category,
                competency_level=s.competency_level.upper(),
                years_experience=s.years_experience,
                evidence_summary=s.evidence_excerpt,
            )
            db.add(skill_obj)

        # Persist Projects
        for p in parsed_data.projects:
            proj_obj = Project(
                profile_id=profile.id,
                name=p.name,
                description=p.description,
                role=p.role,
                tech_stack_json=json.dumps(p.technologies) if p.technologies else None,
                repository_url=p.repository_url,
                live_url=p.live_url,
                domain=p.domain,
                evidence_summary=p.evidence_excerpt or p.outcomes,
            )
            db.add(proj_obj)

        # Persist Education
        for ed in parsed_data.education:
            edu_obj = Education(
                profile_id=profile.id,
                degree=ed.degree,
                field_of_study=ed.field_of_study,
                institution=ed.institution,
                gpa=ed.gpa,
                is_current=ed.is_current,
            )
            db.add(edu_obj)

        # Persist Experience
        for exp in parsed_data.experience:
            exp_obj = Experience(
                profile_id=profile.id,
                title=exp.title,
                organization_name=exp.organization_name,
                employment_type=exp.employment_type,
                location=exp.location,
                is_current=exp.is_current,
                description=exp.description,
            )
            db.add(exp_obj)

        # Persist Research Interests
        for ri in parsed_data.research_interests:
            ri_obj = ResearchInterest(
                profile_id=profile.id,
                topic=ri.topic,
                subfield=ri.subfield,
                priority=ri.priority,
            )
            db.add(ri_obj)

        # Persist Publications
        for pub in parsed_data.publications:
            pub_obj = Publication(
                profile_id=profile.id,
                title=pub.title,
                authors_json=json.dumps(pub.authors) if pub.authors else None,
                venue=pub.venue,
                publication_year=pub.publication_year,
                doi_or_url=pub.doi_or_url,
                abstract=pub.abstract,
                verified=pub.is_peer_reviewed,
            )
            db.add(pub_obj)

        # Persist Achievements
        for ach in parsed_data.achievements:
            ach_obj = Achievement(
                profile_id=profile.id,
                title=ach.title,
                issuer=ach.issuer,
                description=ach.description,
            )
            db.add(ach_obj)

        # Persist Grounding Evidence
        for ev in parsed_data.evidence_items:
            ev_obj = ProfileEvidence(
                profile_id=profile.id,
                claim_type=ev.claim_type,
                claim_text=ev.claim_text,
                source_document_id=doc_record.id,
                source_excerpt=ev.source_excerpt,
                confidence=ev.confidence,
                verified=True,
            )
            db.add(ev_obj)

        # 6. Evaluate Profile Quality
        quality_res: Any = await self.quality_agent.run(
            input_data=QualityInput(profile=parsed_data),
            user_id=user_id,
            organization_id=organization_id,
            db=db,
        )
        quality_report: ProfileQualityReport = quality_res

        profile.is_complete = True  # type: ignore[assignment]
        db.commit()
        db.refresh(profile)

        return {
            "status": "success",
            "profile_id": profile.id,
            "user_id": user_id,
            "document_id": doc_record.id,
            "filename": filename,
            "document_type": parse_result.document_type,
            "char_count": parse_result.char_count,
            "skills_extracted": len(parsed_data.skills),
            "projects_extracted": len(parsed_data.projects),
            "education_extracted": len(parsed_data.education),
            "experience_extracted": len(parsed_data.experience),
            "evidence_count": len(parsed_data.evidence_items),
            "quality_report": quality_report.model_dump(),
        }

    async def get_profile(self, user_id: str, db: Session) -> Profile | None:
        """Fetch canonical profile with all children."""
        return db.query(Profile).filter(Profile.user_id == user_id).first()

    async def get_quality_report(self, user_id: str, db: Session) -> ProfileQualityReport:
        """Generate real-time explainable quality report for a user's stored profile."""
        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        if not profile:
            return ProfileQualityReport(
                overall_quality=0.0,
                completeness_score=0.0,
                evidence_score=0.0,
                technical_depth_score=0.0,
                research_clarity_score=0.0,
                strengths=[],
                gaps=["No profile exists for this user."],
                recommendations=["Upload a resume or CV document to initialize your profile."],
            )

        # Reconstruct ParsedProfileOutput from relational DB
        parsed_skills = [
            SkillExtract(
                name=s.name,
                normalized_name=s.normalized_name,
                category=s.category,
                competency_level=s.competency_level,
                years_experience=s.years_experience,
                evidence_excerpt=s.evidence_summary,
            )
            for s in profile.skills
        ]

        parsed_projects = [
            ProjectExtract(
                name=p.name,
                description=p.description,
                role=p.role,
                technologies=json.loads(p.tech_stack_json) if p.tech_stack_json else [],
                repository_url=p.repository_url,
                live_url=p.live_url,
                domain=p.domain,
                evidence_excerpt=p.evidence_summary,
            )
            for p in profile.projects
        ]

        parsed_education = [
            EducationExtract(
                degree=e.degree,
                field_of_study=e.field_of_study,
                institution=e.institution,
                gpa=e.gpa,
                is_current=e.is_current,
            )
            for e in profile.education
        ]

        parsed_experience = [
            ExperienceExtract(
                title=exp.title,
                organization_name=exp.organization_name,
                employment_type=exp.employment_type,
                location=exp.location,
                is_current=exp.is_current,
                description=exp.description,
            )
            for exp in profile.experience
        ]

        parsed_research = [
            ResearchInterestExtract(
                topic=r.topic,
                subfield=r.subfield,
                priority=r.priority,
            )
            for r in profile.research_interests
        ]

        parsed_publications = [
            PublicationExtract(
                title=pub.title,
                authors=json.loads(pub.authors_json) if pub.authors_json else [],
                venue=pub.venue,
                publication_year=pub.publication_year,
                doi_or_url=pub.doi_or_url,
                abstract=pub.abstract,
                is_peer_reviewed=pub.verified,
            )
            for pub in profile.publications
        ]

        parsed_output = ParsedProfileOutput(
            headline=str(profile.headline) if profile.headline is not None else None,
            summary=str(profile.summary) if profile.summary is not None else None,
            education=parsed_education,
            experience=parsed_experience,
            skills=parsed_skills,
            projects=parsed_projects,
            research_interests=parsed_research,
            publications=parsed_publications,
        )

        quality_report_output: Any = await self.quality_agent.run(
            input_data=QualityInput(profile=parsed_output),
            user_id=user_id,
            db=db,
        )
        return quality_report_output


# Global singleton instance
profile_manager = ProfileManager()
