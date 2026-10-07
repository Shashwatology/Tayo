"""
TAYO Opportunity Research Agent
Performs deep evidence synthesis on laboratories, PIs, and opportunities.
Zero fabrication: unknown facts remain explicitly UNKNOWN.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import Opportunity, OpportunityEvidence, ResearchTask
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import ResearchFindings, ResearchInput


class OpportunityResearchAgent(BaseAgent):
    """Researches opportunity context, lab focus, and PI details grounded in evidence."""

    def __init__(self):
        super().__init__(
            name="OpportunityResearchAgent",
            version="1.0.0",
            group="RESEARCH",
            model_requirement="RESEARCH",
            max_retries=1,
            timeout_seconds=45,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return ResearchInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return ResearchFindings

    @property
    def capabilities(self) -> list[str]:
        return [
            "lab_synthesis",
            "publication_indexing",
            "conflict_detection",
            "uncertainty_flagging",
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

        opp_id = getattr(inp, "opportunity_id", None)
        if not opp_id:
            raise AgentExecutionError("Missing required 'opportunity_id' in inputs.")

        if not db:
            raise AgentExecutionError("Database session required for OpportunityResearchAgent.")

        opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
        if not opp:
            raise AgentExecutionError(f"Opportunity with ID {opp_id} not found.")

        # Step 1: Query all attached evidence for this opportunity
        evidence_list = db.query(OpportunityEvidence).filter(
            OpportunityEvidence.opportunity_id == opp_id
        ).all()

        evidence_texts = [e.raw_excerpt for e in evidence_list]
        combined_text = (opp.description or "") + "\n" + "\n".join(evidence_texts)

        # Step 2: Evidence-grounded synthesis (AI when Bedrock active, deterministic fallback)
        from ...ai.routing import AIRouter
        from ...ai.schemas import GenerationRequest, PromptMessage

        router = AIRouter()
        findings: ResearchFindings | None = None

        if router.default_provider_name == "bedrock":
            prompt = (
                f"You are an academic research intelligence specialist. Synthesize the laboratory and opportunity context "
                f"from the following verified source evidence. All claims MUST be grounded strictly in the provided evidence.\n\n"
                f"OPPORTUNITY TITLE: {opp.title}\n"
                f"INSTITUTION: {opp.institution}\n"
                f"DESCRIPTION:\n{opp.description}\n\n"
                f"EVIDENCE EXCERPTS:\n" + "\n".join(f"- [{e.attribute_name}]: {e.raw_excerpt}" for e in evidence_list) + "\n\n"
                "INSTRUCTIONS:\n"
                "1. Extract research_topics as a list of specific research domains mentioned.\n"
                "2. Set pi_name ONLY if a professor or PI is explicitly mentioned, else null.\n"
                "3. Set lab_name ONLY if an explicit lab or center is named, else null.\n"
                "4. If multiple conflicting deadlines or dates appear in excerpts, record them in detected_contradictions.\n"
                "5. Flag any missing details in uncertainties."
            )
            req = GenerationRequest(
                messages=[PromptMessage(role="user", content=prompt)],
                max_tokens=2048,
                temperature=0.0,
                user_id=getattr(context, "user_id", None) if context else None,
                organization_id=getattr(context, "organization_id", None) if context else None,
                agent_id=self.name,
            )
            try:
                ai_resp = await router.generate_structured(
                    request=req,
                    response_model=ResearchFindings,
                    task_type=router.TASK_RESEARCH,
                    db=db,
                )
                findings = ai_resp.parsed
                findings.opportunity_id = opp.id
            except Exception:
                # Fall back to deterministic extraction
                findings = None

        if findings is None:
            topics: list[str] = []
            topic_keywords = [
                "computer vision", "machine learning", "artificial intelligence",
                "robotics", "nlp", "natural language processing", "reinforcement learning",
                "bioinformatics", "quantum computing", "data science", "neuroscience",
                "embodied ai", "deep learning"
            ]
            lower_text = combined_text.lower()
            for kw in topic_keywords:
                if kw in lower_text:
                    topics.append(kw.title())

            # Check for PI / Professor mentions in evidence
            pi_name: str | None = None
            uncertainties: list[str] = []
            for line in combined_text.splitlines():
                clean = line.strip()
                if "prof" in clean.lower() or "pi:" in clean.lower() or "faculty:" in clean.lower():
                    pi_name = clean
                    break

            if not pi_name:
                uncertainties.append("Principal Investigator (PI) not explicitly named in primary source.")

            lab_name: str | None = None
            if "lab" in (opp.institution or "").lower() or "lab" in opp.title.lower():
                lab_name = opp.institution or opp.title
            else:
                uncertainties.append("Specific laboratory unit unspecified in primary source.")

            # Check for conflicts in evidence
            contradictions: list[str] = []
            dates_found = set()
            for ev in evidence_list:
                if ev.attribute_name == "deadline":
                    dates_found.add(ev.raw_excerpt)
            if len(dates_found) > 1:
                contradictions.append(f"Multiple differing deadlines reported: {list(dates_found)}")

            findings = ResearchFindings(
                opportunity_id=opp.id,
                organization_name=opp.institution or "Unknown Institution",
                lab_name=lab_name,
                pi_name=pi_name,
                research_topics=topics,
                recent_publications=[],
                funding_sources=[],
                findings_summary=(
                    f"Synthesized research context for '{opp.title}' at {opp.institution or 'Unknown'}. "
                    f"Identified {len(topics)} core research focus areas: {', '.join(topics) if topics else 'General Research'}."
                ),
                uncertainties=uncertainties,
                contradictions=contradictions,
                confidence=0.95 if not contradictions else 0.70,
            )

        # Step 3: Persist ResearchTask record
        task_record = ResearchTask(
            opportunity_id=opp.id,
            agent_execution_id=self.name,
            status="COMPLETED",
            findings_json=json.dumps(findings.model_dump(), default=str),
            uncertainties_json=json.dumps(uncertainties),
            contradictions_json=json.dumps(contradictions),
            completed_at=datetime.now(UTC),
        )
        db.add(task_record)
        db.commit()
        db.refresh(task_record)

        return findings
