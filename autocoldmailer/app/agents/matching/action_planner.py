"""
TAYO Action Planner Agent
Generates prioritized, tactical next steps for candidates based on match and gap analysis.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import ActionPlan, GapAnalysis, Match, Opportunity
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import ActionItem, ActionPlanInput, ActionPlanSummary


class ActionPlannerAgent(BaseAgent):
    """Recommends specific, prioritized actions (APPLY, CONTACT_PI, PREPARE_PROJECT)."""

    def __init__(self):
        super().__init__(
            name="ActionPlannerAgent",
            version="1.0.0",
            group="ACTION",
            model_requirement="FAST",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return ActionPlanInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return ActionPlanSummary

    @property
    def capabilities(self) -> list[str]:
        return [
            "action_prioritization",
            "reasoning_generation",
            "timeline_planning",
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
        user_id = getattr(inp, "user_id", None)

        if not match_id or not user_id:
            raise AgentExecutionError("Both 'match_id' and 'user_id' are required inputs.")

        if not db:
            raise AgentExecutionError("Database session required for ActionPlannerAgent.")

        match = db.query(Match).filter(Match.id == match_id).first()
        if not match or match.user_id != user_id:
            # A match that belongs to someone else is treated as missing.
            raise AgentExecutionError(f"Match with ID '{match_id}' not found.")

        opp = db.query(Opportunity).filter(Opportunity.id == match.opportunity_id).first()
        gap = db.query(GapAnalysis).filter(GapAnalysis.match_id == match.id).first()

        action_items: list[ActionItem] = []

        # Action 1: Application
        if match.overall_score >= 0.70:
            app_priority = "HIGH"
            app_reason = f"High fit score ({match.overall_score}) with strong alignment at {opp.institution if opp else 'target institution'}."
        else:
            app_priority = "MEDIUM"
            app_reason = f"Moderate fit score ({match.overall_score}). Review prerequisite gaps before formal submission."

        action_items.append(
            ActionItem(
                match_id=match.id,
                user_id=user_id,
                recommended_action="APPLY",
                priority=app_priority,
                reason=app_reason,
                status="PENDING",
            )
        )

        # Action 2: Contact PI / Lab outreach if research fit is high
        if match.research_fit >= 0.60:
            action_items.append(
                ActionItem(
                    match_id=match.id,
                    user_id=user_id,
                    recommended_action="CONTACT_PI",
                    priority="HIGH",
                    reason="Candidate research interests closely match lab topics. Send tailored outreach introducing past work.",
                    status="PENDING",
                )
            )

        # Action 3: Project preparation if gaps were identified
        if gap and gap.user_missing_json and gap.user_missing_json != "[]":
            action_items.append(
                ActionItem(
                    match_id=match.id,
                    user_id=user_id,
                    recommended_action="PREPARE_PROJECT",
                    priority="MEDIUM",
                    reason="Address missing prerequisite skills by packaging or publishing relevant code repositories.",
                    status="PENDING",
                )
            )

        # Persist ActionPlan records
        for item in action_items:
            plan_record = ActionPlan(
                match_id=item.match_id,
                user_id=item.user_id,
                recommended_action=item.recommended_action,
                priority=item.priority,
                reason=item.reason,
                status=item.status,
            )
            db.add(plan_record)

        db.commit()

        return ActionPlanSummary(
            match_id=match.id,
            user_id=user_id,
            actions=action_items,
        )
