"""
TAYO Discovery Manager Agent
Integrates the Opportunity Discovery Foundation into the BaseAgent lifecycle runtime.
"""


from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..base import AgentContext, BaseAgent
from .manager import OpportunityManager
from .schemas import DiscoveryRunSummary, DiscoveryTriggerRequest


class DiscoveryManagerAgent(BaseAgent):
    """Agent executing public multi-source opportunity discovery runs."""

    def __init__(self, manager: OpportunityManager | None = None):
        super().__init__(
            name="DiscoveryManagerAgent",
            version="1.0.0",
            group="DISCOVERY",
            model_requirement="FAST",
            max_retries=1,
            timeout_seconds=60,
        )
        self.manager = manager or OpportunityManager()

    @property
    def input_schema(self) -> type[BaseModel]:
        return DiscoveryTriggerRequest

    @property
    def output_schema(self) -> type[BaseModel]:
        return DiscoveryRunSummary

    @property
    def capabilities(self) -> list[str]:
        return [
            "source_adaptation",
            "normalization",
            "deduplication",
            "classification",
            "provenance_grounding",
        ]

    async def execute(
        self,
        validated_input: BaseModel,
        context: AgentContext,
        db: Session | None = None,
    ) -> BaseModel:
        trigger_req: DiscoveryTriggerRequest = validated_input  # type: ignore[assignment]
        summary = await self.manager.run_discovery(
            source_ids=trigger_req.source_ids,
            db=db,
            user_id=context.user_id,
            organization_id=context.organization_id,
        )
        return summary
