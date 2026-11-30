"""
TAYO Gap Analysis Agent
Identifies candidate deficiencies and actionable bridging recommendations.
Never claims a requirement is missing unless explicitly grounded in opportunity requirements or source evidence.
"""

from __future__ import annotations

import json
from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import GapAnalysis, Match, Profile, Requirement
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import GapBreakdown, GapInput


class GapAnalysisAgent(BaseAgent):
    """Analyzes differences between candidate profile and opportunity prerequisites."""

    def __init__(self):
        super().__init__(
            name="GapAnalysisAgent",
            version="1.0.0",
            group="MATCHING",
            model_requirement="REASONING",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return GapInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return GapBreakdown

    @property
    def capabilities(self) -> list[str]:
        return [
            "missing_skills_audit",
            "prerequisite_mapping",
            "actionable_bridge_generation",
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

        match_id = getattr(inp, "match_id", None)
        if not match_id:
            raise AgentExecutionError("Missing required 'match_id' in inputs.")

        if not db:
            raise AgentExecutionError("Database session required for GapAnalysisAgent.")

        match = db.query(Match).filter(Match.id == match_id).first()
        if not match:
            raise AgentExecutionError(f"Match with ID '{match_id}' not found.")

        # When the run is made for a named user, the match must be theirs.
        acting_user_id = getattr(context, "user_id", None) if context else None
        if acting_user_id and match.user_id != acting_user_id:
            raise AgentExecutionError(f"Match with ID '{match_id}' not found.")

        profile = db.query(Profile).filter(Profile.user_id == match.user_id).first()
        user_skills = (
            [s.name for s in profile.skills] +
            [s.normalized_name for s in profile.skills if s.normalized_name]
        ) if profile else []
        user_skills_lower = [s.lower() for s in user_skills]

        # Fetch explicitly declared opportunity requirements
        reqs = db.query(Requirement).filter(Requirement.opportunity_id == match.opportunity_id).all()
        required_items: list[str] = []
        optional_items: list[str] = []

        for r in reqs:
            item_text = r.skill_or_credential or r.description or ""
            if r.requirement_type == "REQUIRED":
                required_items.append(item_text)
            else:
                optional_items.append(item_text)

        # Compare user skills with requirements
        user_has: list[str] = []
        user_missing: list[str] = []

        for req in required_items:
            req_l = req.lower()
            matched = any(s in req_l for s in user_skills_lower)
            if matched:
                user_has.append(req)
            else:
                user_missing.append(req)

        # Generate evidence-grounded bridging recommendations
        recommendations: list[str] = []
        if user_missing:
            for missing in user_missing:
                recommendations.append(f"Add demonstrable project evidence or coursework covering: '{missing}'.")
        else:
            recommendations.append("Candidate satisfies all primary declared technical requirements. Highlight top portfolio projects in application.")

        # Persist GapAnalysis record
        gap_record = GapAnalysis(
            match_id=match.id,
            user_has_json=json.dumps(user_has),
            user_missing_json=json.dumps(user_missing),
            required_json=json.dumps(required_items),
            optional_json=json.dumps(optional_items),
            actionable_recommendations_json=json.dumps(recommendations),
        )
        db.add(gap_record)
        db.commit()
        db.refresh(gap_record)

        return GapBreakdown(
            match_id=match.id,
            gap_analysis_id=gap_record.id,
            user_has=user_has,
            user_missing=user_missing,
            required=required_items,
            optional=optional_items,
            actionable_recommendations=recommendations,
        )
