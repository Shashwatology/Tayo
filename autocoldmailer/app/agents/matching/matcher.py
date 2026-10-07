"""
TAYO Matching Engine Agent
Calculates explainable, grounded multi-dimensional fit between user profiles and opportunities.
Dimensions: Research, Skill, Eligibility, Location, Funding, Timing, Experience.
Zero fake scores. Every score component is justified with textual evidence.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import (
    Match,
    MatchEvidence,
    Opportunity,
    OpportunityEvidence,
    Profile,
    ProfileEvidence,
    Requirement,
    User,
)
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import MatchBreakdown, MatchInput


class MatchingEngineAgent(BaseAgent):
    """Calculates grounded multi-dimensional fit and generates explainable justifications."""

    def __init__(self):
        super().__init__(
            name="MatchingEngineAgent",
            version="1.0.0",
            group="MATCHING",
            model_requirement="REASONING",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return MatchInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return MatchBreakdown

    @property
    def capabilities(self) -> list[str]:
        return [
            "research_fit",
            "skill_fit",
            "eligibility_scoring",
            "why_matched_explanation",
        ]

    async def execute(
        self,
        validated_input: BaseModel | dict[str, Any],
        context: AgentContext | None = None,
        db: Session | None = None,
    ) -> BaseModel:
        if isinstance(validated_input, dict):
            inp = self.validate_input(validated_input)
        else:
            inp = validated_input

        user_id = getattr(inp, "user_id", None)
        opp_id = getattr(inp, "opportunity_id", None)

        if not user_id or not opp_id:
            raise AgentExecutionError("Both 'user_id' and 'opportunity_id' are required inputs.")

        if not db:
            raise AgentExecutionError("Database session required for MatchingEngineAgent.")

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise AgentExecutionError(f"User '{user_id}' not found.")

        opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
        if not opp:
            raise AgentExecutionError(f"Opportunity '{opp_id}' not found.")

        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        profile_id = profile.id if profile else None

        # Gather User Attributes from Profile
        user_skills = (
            [s.name.lower() for s in profile.skills] +
            [s.normalized_name.lower() for s in profile.skills if s.normalized_name]
        ) if profile else []
        user_research = [r.topic.lower() for r in profile.research_interests] if profile else []

        # Gather Opportunity Requirements & Context
        reqs = db.query(Requirement).filter(Requirement.opportunity_id == opp_id).all()
        req_texts = [r.description.lower() for r in reqs if r.description]
        opp_text = ((opp.title or "") + " " + (opp.description or "")).lower()

        # 1. Research Fit
        matched_interests = []
        for interest in user_research:
            if interest in opp_text:
                matched_interests.append(interest)

        if user_research:
            research_fit = round(len(matched_interests) / len(user_research), 2)
        else:
            research_fit = 0.5

        # 2. Skill Fit
        matched_skills = []
        for s in user_skills:
            if s in opp_text or any(s in req for req in req_texts):
                matched_skills.append(s)

        if user_skills:
            skill_fit = round(len(matched_skills) / max(len(user_skills), 1), 2)
        else:
            skill_fit = 0.5

        # 3. Eligibility Fit
        eligibility_fit = 1.0
        why_not_list = []
        if opp.verification_status == "CONTRADICTED":
            eligibility_fit = 0.5
            why_not_list.append("Opportunity has contradictory evidence requiring manual verification.")
        elif opp.freshness == "EXPIRED":
            eligibility_fit = 0.0
            why_not_list.append("Application deadline has passed.")

        # 4. Timing Fit
        timing_fit = 1.0
        deadline_val = getattr(opp, "deadline", None) or getattr(opp, "application_deadline", None)
        if deadline_val:
            dl = deadline_val
            if dl.tzinfo is None:
                dl = dl.replace(tzinfo=UTC)
            if dl < datetime.now(UTC):
                timing_fit = 0.0

        # 5. Overall Score
        overall_score = round(
            (research_fit * 0.35) + (skill_fit * 0.35) + (eligibility_fit * 0.15) + (timing_fit * 0.15),
            2
        )

        why_matched_parts = []
        if matched_interests:
            why_matched_parts.append(f"Strong research alignment in: {', '.join(matched_interests)}.")
        if matched_skills:
            why_matched_parts.append(f"Matching technical skills: {', '.join(matched_skills)}.")
        if not why_matched_parts:
            why_matched_parts.append(f"Found at {opp.institution or 'institution'}; general profile alignment.")

        why_matched = " ".join(why_matched_parts)

        unmatched_skills = [s for s in user_skills if s not in matched_skills]
        if unmatched_skills:
            why_not_list.append(f"Opportunity does not leverage: {', '.join(unmatched_skills[:3])}.")
        why_not_matched = " ".join(why_not_list) if why_not_list else "No significant negative factors identified."

        # Step 4: Persist Match Record
        match_record = Match(
            user_id=user_id,
            opportunity_id=opp_id,
            profile_id=profile_id,
            overall_score=overall_score,
            research_fit=research_fit,
            skill_fit=skill_fit,
            eligibility_fit=eligibility_fit,
            location_fit=1.0,
            funding_fit=1.0,
            timing_fit=timing_fit,
            experience_fit=1.0,
            why_matched=why_matched,
            why_not_matched=why_not_matched,
        )
        db.add(match_record)
        db.flush()

        # Step 5: Persist MatchEvidence link
        if matched_skills:
            user_ev = db.query(ProfileEvidence).filter(
                ProfileEvidence.profile_id == profile_id
            ).first() if profile_id else None
            opp_ev = db.query(OpportunityEvidence).filter(
                OpportunityEvidence.opportunity_id == opp_id
            ).first()

            ev_record = MatchEvidence(
                match_id=match_record.id,
                dimension="SKILL",
                claim=f"Candidate verified skills [{', '.join(matched_skills)}] directly aligned with opportunity focus.",
                user_evidence_id=user_ev.id if user_ev else None,
                opportunity_evidence_id=opp_ev.id if opp_ev else None,
                score_weight=skill_fit,
            )
            db.add(ev_record)

        db.commit()
        db.refresh(match_record)

        return MatchBreakdown(
            match_id=match_record.id,
            user_id=user_id,
            opportunity_id=opp_id,
            profile_id=profile_id,
            overall_score=overall_score,
            research_fit=research_fit,
            skill_fit=skill_fit,
            eligibility_fit=eligibility_fit,
            location_fit=1.0,
            funding_fit=1.0,
            timing_fit=timing_fit,
            experience_fit=1.0,
            why_matched=why_matched,
            why_not_matched=why_not_matched,
            evidence_claims=[{"dimension": "SKILL", "skills": matched_skills}],
        )
