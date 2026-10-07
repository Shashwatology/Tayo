"""
TAYO Agent Hierarchy & Registry
Manages agent metadata, capability descriptors, and status monitoring.
"""

from datetime import UTC, datetime

from pydantic import BaseModel

from ..schemas import AgentHierarchyStatusResponse, AgentStatusInfo


class AgentDescriptor(BaseModel):
    name: str
    role: str
    group: str  # PROFILE, DISCOVERY, RESEARCH, MATCHING, ACTION
    status: str = "READY"
    capabilities: list[str]
    model_requirement: str  # FAST, REASONING, EXTRACTION, RESEARCH


class AgentRegistry:
    """Central registry of all agents in the TAYO organization."""

    def __init__(self):
        self._agents: dict[str, AgentDescriptor] = {}
        self._active_runs_count: int = 0
        self._register_default_agents()

    def _register_default_agents(self):
        # 0. Orchestrator
        self.register(
            AgentDescriptor(
                name="TAYOOrchestrator",
                role="Master Workflow Supervisor & Resource Allocator",
                group="ORCHESTRATION",
                capabilities=["execution_planning", "agent_delegation", "budget_enforcement", "human_gate_supervision"],
                model_requirement="REASONING",
            )
        )

        # 1. Profile Intelligence
        self.register(
            AgentDescriptor(
                name="ProfileManagerAgent",
                role="Candidate Profile & Evidence Ingestion",
                group="PROFILE",
                capabilities=["resume_parsing", "skills_extraction", "evidence_normalization", "quality_scoring"],
                model_requirement="EXTRACTION",
            )
        )

        # 2. Opportunity Discovery
        self.register(
            AgentDescriptor(
                name="DiscoveryManagerAgent",
                role="Multi-Source Opportunity Discovery & Deduplication",
                group="DISCOVERY",
                capabilities=["source_adaptation", "normalization", "deduplication", "classification"],
                model_requirement="FAST",
            )
        )

        # 3. Research
        self.register(
            AgentDescriptor(
                name="OpportunityResearchAgent",
                role="Laboratory & PI Deep Fact Synthesis",
                group="RESEARCH",
                capabilities=["lab_synthesis", "publication_indexing", "conflict_detection", "uncertainty_flagging"],
                model_requirement="RESEARCH",
            )
        )

        # 4. Verification
        self.register(
            AgentDescriptor(
                name="VerificationAgent",
                role="Fact-checking & Official Source Verification",
                group="RESEARCH",
                capabilities=["deadline_verification", "eligibility_audit", "funding_verification", "official_url_check"],
                model_requirement="FAST",
            )
        )

        # 5. Matching & Gap Analysis
        self.register(
            AgentDescriptor(
                name="MatchingEngineAgent",
                role="Multi-Dimensional Explainable Fit Calculator",
                group="MATCHING",
                capabilities=["research_fit", "skill_fit", "eligibility_scoring", "why_matched_explanation"],
                model_requirement="REASONING",
            )
        )
        self.register(
            AgentDescriptor(
                name="GapAnalysisAgent",
                role="Candidate Deficiencies & Actionable Bridging Planner",
                group="MATCHING",
                capabilities=["missing_skills_audit", "prerequisite_mapping", "actionable_bridge_generation"],
                model_requirement="REASONING",
            )
        )

        # 6. Action & Outreach
        self.register(
            AgentDescriptor(
                name="ActionPlannerAgent",
                role="Tactical Next-Steps Recommender",
                group="ACTION",
                capabilities=["action_prioritization", "reasoning_generation", "timeline_planning"],
                model_requirement="FAST",
            )
        )
        self.register(
            AgentDescriptor(
                name="OutreachDraftAgent",
                role="Evidence-Grounded Correspondence Generator (Human-Gated)",
                group="ACTION",
                capabilities=["professor_outreach", "personalization_scoring", "factuality_checking", "spam_risk_scoring"],
                model_requirement="REASONING",
            )
        )

    def register(self, descriptor: AgentDescriptor):
        self._agents[descriptor.name] = descriptor

    def get_agent(self, name: str) -> AgentDescriptor | None:
        return self._agents.get(name)

    def list_agents(self, group: str | None = None) -> list[AgentDescriptor]:
        agents = list(self._agents.values())
        if group:
            agents = [a for a in agents if a.group == group]
        return agents

    def get_hierarchy_status(self) -> AgentHierarchyStatusResponse:
        agent_infos = [
            AgentStatusInfo(
                name=a.name,
                role=a.role,
                status=a.status,
                capabilities=a.capabilities,
                model_requirement=a.model_requirement,
            )
            for a in self._agents.values()
        ]
        return AgentHierarchyStatusResponse(
            orchestrator_status="OPERATIONAL",
            active_runs_count=self._active_runs_count,
            registered_agents=agent_infos,
            system_time=datetime.now(UTC),
        )


# Global singleton instance
agent_registry = AgentRegistry()
