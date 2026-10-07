"""
TAYO Profile Intelligence Specialist Agents
Concrete specialist agents implementing the profile intelligence organization.
"""

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...ai.prompt_manager import prompt_manager
from ...ai.routing import router
from ...ai.schemas import GenerationRequest, PromptMessage
from ..base import AgentContext, BaseAgent
from .schemas import (
    EvidenceExtract,
    ParsedProfileOutput,
    ProfileQualityReport,
)


class IngestionInput(BaseModel):
    raw_text: str
    filename: str
    document_type: str = "RESUME"


class IngestionOutput(BaseModel):
    parsed_profile: ParsedProfileOutput
    extraction_success: bool = True
    char_count: int = 0


class PortfolioIngestionAgent(BaseAgent):
    """Parses raw resume/CV/portfolio text into canonical structured representations."""

    def __init__(self):
        super().__init__(
            name="PortfolioIngestionAgent",
            version="1.0.0",
            group="PROFILE_INTELLIGENCE",
            model_requirement="EXTRACTION",
            max_retries=2,
            timeout_seconds=45,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return IngestionInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return IngestionOutput

    @property
    def capabilities(self) -> list[str]:
        return ["document_parsing", "structured_extraction", "profile_normalization"]

    async def execute(self, validated_input: BaseModel, context: AgentContext, db: Session | None = None) -> BaseModel:
        assert isinstance(validated_input, IngestionInput)

        template = prompt_manager.get_prompt("profile_skills_extractor")
        system_prompt = (
            f"{template.system_prompt}\n"
            f"You are ingesting a candidate {validated_input.document_type} file. Extract the full canonical profile."
        )

        user_content = (
            f"Analyze the following {validated_input.document_type} from file '{validated_input.filename}' and extract "
            f"a complete, evidence-grounded candidate profile in structured JSON format.\n\n"
            f"DOCUMENT CONTENT:\n{validated_input.raw_text}"
        )

        req = GenerationRequest(
            messages=[PromptMessage(role="user", content=user_content)],
            system_prompt=system_prompt,
            max_tokens=4096,
            temperature=0.0,
            user_id=context.user_id,
            organization_id=context.organization_id,
            agent_id=self.name,
        )

        structured_response = await router.generate_structured(
            request=req,
            response_model=ParsedProfileOutput,
            task_type=router.TASK_EXTRACTION,
            db=db,
        )

        parsed_profile: ParsedProfileOutput = structured_response.parsed

        # Ensure every extracted skill and project has a corresponding evidence item
        if not parsed_profile.evidence_items:
            for skill in parsed_profile.skills:
                parsed_profile.evidence_items.append(
                    EvidenceExtract(
                        claim_type="SKILL",
                        claim_text=f"Demonstrates proficiency in {skill.name} ({skill.competency_level})",
                        source_excerpt=skill.evidence_excerpt or f"Listed in skills section: {skill.name}",
                        confidence=skill.confidence,
                    )
                )
            for proj in parsed_profile.projects:
                parsed_profile.evidence_items.append(
                    EvidenceExtract(
                        claim_type="PROJECT",
                        claim_text=f"Built project: {proj.name}",
                        source_excerpt=proj.evidence_excerpt or (proj.description[:200] if proj.description else proj.name),
                        confidence=0.95,
                    )
                )

        return IngestionOutput(
            parsed_profile=parsed_profile,
            extraction_success=True,
            char_count=len(validated_input.raw_text),
        )


class QualityInput(BaseModel):
    profile: ParsedProfileOutput


class ProfileQualityAgent(BaseAgent):
    """Evaluates applicant profile completeness, evidence grounding, depth, and research clarity."""

    def __init__(self):
        super().__init__(
            name="ProfileQualityAgent",
            version="1.0.0",
            group="PROFILE_INTELLIGENCE",
            model_requirement="REASONING",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return QualityInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return ProfileQualityReport

    @property
    def capabilities(self) -> list[str]:
        return ["quality_scoring", "gap_detection", "recommendation_generation"]

    async def execute(self, validated_input: BaseModel, context: AgentContext, db: Session | None = None) -> BaseModel:
        assert isinstance(validated_input, QualityInput)
        profile = validated_input.profile

        # 1. Deterministic Completeness Score
        completeness_checks = [
            bool(profile.headline),
            bool(profile.summary),
            len(profile.education) > 0,
            len(profile.skills) >= 3,
            len(profile.projects) >= 1,
            len(profile.experience) >= 1,
            len(profile.research_interests) >= 1,
        ]
        completeness_score = round(sum(completeness_checks) / len(completeness_checks), 2)

        # 2. Evidence Grounding Score
        total_claims = len(profile.skills) + len(profile.projects)
        if total_claims > 0:
            grounded_claims = sum(
                1 for s in profile.skills if s.evidence_excerpt
            ) + sum(
                1 for p in profile.projects if p.evidence_excerpt
            )
            evidence_score = round(grounded_claims / total_claims, 2)
        else:
            evidence_score = 0.50

        # 3. Technical Depth Score
        projects_with_outcomes = sum(1 for p in profile.projects if p.outcomes or (p.description and len(p.description) > 100))
        depth_score = round(min(1.0, 0.4 + (projects_with_outcomes * 0.2) + (len(profile.skills) * 0.04)), 2)

        # 4. Research Clarity Score
        has_research = len(profile.research_interests) > 0 or len(profile.publications) > 0
        research_clarity = 0.90 if has_research else 0.40

        # Overall composite quality
        overall = round(
            (completeness_score * 0.35)
            + (evidence_score * 0.25)
            + (depth_score * 0.25)
            + (research_clarity * 0.15),
            2,
        )

        # Explainable Strengths, Gaps, and Actionable Recommendations
        strengths: list[str] = []
        gaps: list[str] = []
        recommendations: list[str] = []

        if len(profile.skills) >= 5:
            strengths.append(f"Broad technical skill base with {len(profile.skills)} identified competencies.")
        if len(profile.projects) >= 2:
            strengths.append(f"Demonstrated project portfolio with {len(profile.projects)} built systems.")
        if len(profile.publications) > 0:
            strengths.append(f"Academic publication track record with {len(profile.publications)} papers.")
        if not strengths:
            strengths.append("Structured educational background established.")

        if not profile.summary:
            gaps.append("Missing professional/research executive summary.")
            recommendations.append("Add a 2-3 sentence executive summary highlighting your research direction and core engineering strengths.")
        if len(profile.projects) < 2:
            gaps.append("Portfolio contains fewer than 2 documented projects.")
            recommendations.append("Document at least 2 in-depth projects detailing the problem, technical architecture, and measurable outcomes.")
        if not profile.research_interests:
            gaps.append("No explicit research interests or subfields defined.")
            recommendations.append("Specify 2-3 target research subfields (e.g. Distributed Systems, Generative AI, Robotics) to enable precise opportunity matching.")
        if evidence_score < 0.70:
            gaps.append("Several technical skills lack verifiable evidence in project or experience descriptions.")
            recommendations.append("Provide concrete code links or project examples demonstrating where your advanced skills were applied.")

        if not recommendations:
            recommendations.append("Profile is well-grounded and ready for high-fidelity opportunity matching.")

        return ProfileQualityReport(
            overall_quality=overall,
            completeness_score=completeness_score,
            evidence_score=evidence_score,
            technical_depth_score=depth_score,
            research_clarity_score=research_clarity,
            strengths=strengths,
            gaps=gaps,
            recommendations=recommendations,
            evaluation_metadata={
                "skills_count": len(profile.skills),
                "projects_count": len(profile.projects),
                "publications_count": len(profile.publications),
                "experience_count": len(profile.experience),
            },
        )
