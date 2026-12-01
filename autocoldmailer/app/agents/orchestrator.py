"""
TAYO Master Orchestrator Agent
Supervises end-to-end multi-agent execution across the entire intelligence lifecycle:
PROFILE → DISCOVER → RESEARCH → VERIFY → MATCH → GAP → PLAN → OUTREACH → HUMAN APPROVAL.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..models import Opportunity, User
from .base import AgentContext, AgentExecutionError, BaseAgent
from .matching import ActionPlannerAgent, GapAnalysisAgent, MatchingEngineAgent
from .opportunity.manager import OpportunityManager
from .outreach import OutreachDraftAgent
from .profile.manager import ProfileManager
from .research import OpportunityResearchAgent, VerificationAgent


class OrchestratorInput(BaseModel):
    user_id: str
    target_opportunity_id: int | None = None
    document_text: str | None = None
    filename: str = "resume.txt"


class OrchestratorSummary(BaseModel):
    user_id: str
    opportunity_id: int | None = None
    profile_status: str = "PENDING"
    discovery_status: str = "PENDING"
    research_status: str = "PENDING"
    verification_status: str = "PENDING"
    match_status: str = "PENDING"
    overall_match_score: float = 0.0
    action_plans_count: int = 0
    outreach_draft_id: str | None = None
    human_approval_required: bool = True


class TAYOOrchestrator(BaseAgent):
    """Master workflow supervisor executing the complete TAYO opportunity intelligence lifecycle."""

    def __init__(self):
        super().__init__(
            name="TAYOOrchestrator",
            version="1.0.0",
            group="ORCHESTRATION",
            model_requirement="REASONING",
            max_retries=1,
            timeout_seconds=120,
        )
        self.profile_manager = ProfileManager()
        self.opportunity_manager = OpportunityManager()
        self.research_agent = OpportunityResearchAgent()
        self.verification_agent = VerificationAgent()
        self.matching_agent = MatchingEngineAgent()
        self.gap_agent = GapAnalysisAgent()
        self.action_planner = ActionPlannerAgent()
        self.outreach_agent = OutreachDraftAgent()

    @property
    def input_schema(self) -> type[BaseModel]:
        return OrchestratorInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return OrchestratorSummary

    @property
    def capabilities(self) -> list[str]:
        return [
            "execution_planning",
            "agent_delegation",
            "budget_enforcement",
            "human_gate_supervision",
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

        if not db:
            raise AgentExecutionError("Database session required for TAYOOrchestrator execution.")

        user_id = getattr(inp, "user_id", None)
        if not user_id:
            raise AgentExecutionError("Missing required 'user_id' in orchestrator inputs.")

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise AgentExecutionError(f"User '{user_id}' not found.")

        # Stage 1: Document & Profile Ingestion
        document_text = getattr(inp, "document_text", None)
        filename = getattr(inp, "filename", "resume.txt")
        profile_status = "SKIPPED"
        if document_text:
            await self.profile_manager.ingest_document(
                file_bytes=document_text.encode("utf-8"),
                filename=filename,
                user_id=user.id,
                organization_id=None,
                db=db,
            )
            profile_status = "COMPLETED"

        # Stage 2: Opportunity Discovery
        discovery_summary = await self.opportunity_manager.run_discovery(db=db)
        discovery_status = "COMPLETED"

        # Stage 3: Research & Verify Discovered Opportunities
        opp_id = getattr(inp, "target_opportunity_id", None)
        if not opp_id and discovery_summary.candidates_stored > 0:
            # The run above feeds the shared catalog: pick from it, never from another workspace.
            first_opp = (
                db.query(Opportunity)
                .filter(Opportunity.organization_id.is_(None))
                .order_by(Opportunity.id.desc())
                .first()
            )
            if first_opp:
                opp_id = first_opp.id

        if not opp_id:
            return OrchestratorSummary(
                user_id=user.id,
                opportunity_id=None,
                profile_status=profile_status,
                discovery_status=discovery_status,
                research_status="SKIPPED",
                verification_status="SKIPPED",
                match_status="SKIPPED",
            )

        # Execute Research Agent
        await self.research_agent.run(
            {"opportunity_id": opp_id},
            user_id=user.id,
            db=db,
        )

        # Execute Verification Agent
        await self.verification_agent.run(
            {"opportunity_id": opp_id},
            user_id=user.id,
            db=db,
        )

        # Stage 4: Matching Engine
        match_breakdown: Any = await self.matching_agent.run(
            {"user_id": user.id, "opportunity_id": opp_id},
            user_id=user.id,
            db=db,
        )
        match_id = match_breakdown.match_id
        overall_score = match_breakdown.overall_score

        # Stage 5: Gap Analysis
        await self.gap_agent.run(
            {"match_id": match_id},
            user_id=user.id,
            db=db,
        )

        # Stage 6: Action Planning
        action_summary: Any = await self.action_planner.run(
            {"match_id": match_id, "user_id": user.id},
            user_id=user.id,
            db=db,
        )
        actions_count = len(action_summary.actions)

        # Stage 7: Outreach Drafting (Strictly Human-Gated)
        outreach_res: Any = await self.outreach_agent.run(
            {"match_id": match_id, "user_id": user.id},
            user_id=user.id,
            db=db,
        )
        draft_id = outreach_res.draft_id

        return OrchestratorSummary(
            user_id=user.id,
            opportunity_id=opp_id,
            profile_status=profile_status,
            discovery_status=discovery_status,
            research_status="COMPLETED",
            verification_status="COMPLETED",
            match_status="COMPLETED",
            overall_match_score=overall_score,
            action_plans_count=actions_count,
            outreach_draft_id=draft_id,
            human_approval_required=True,
        )
