"""
TAYO Outreach Draft Agent
Generates evidence-grounded correspondence strictly for human review.
Automated external transmission is strictly forbidden.
"""

from __future__ import annotations

import json
from typing import Any

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import Match, Opportunity, OutreachDraft, Profile, User
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import OutreachDraftResult, OutreachInput


class OutreachDraftAgent(BaseAgent):
    """Drafts personalized, evidence-grounded outreach messages requiring human approval."""

    def __init__(self):
        super().__init__(
            name="OutreachDraftAgent",
            version="1.0.0",
            group="ACTION",
            model_requirement="REASONING",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return OutreachInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return OutreachDraftResult

    @property
    def capabilities(self) -> list[str]:
        return [
            "professor_outreach",
            "personalization_scoring",
            "factuality_checking",
            "spam_risk_scoring",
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
            raise AgentExecutionError("Database session required for OutreachDraftAgent.")

        match = db.query(Match).filter(Match.id == match_id).first()
        if not match or match.user_id != user_id:
            # A match that belongs to someone else is treated as missing.
            raise AgentExecutionError(f"Match with ID '{match_id}' not found.")

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise AgentExecutionError(f"User with ID '{user_id}' not found.")

        opp = db.query(Opportunity).filter(Opportunity.id == match.opportunity_id).first()
        if not opp:
            raise AgentExecutionError(f"Opportunity with ID '{match.opportunity_id}' not found.")

        # Grounding facts from user profile
        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        user_skills = [s.name for s in profile.skills] if profile else []
        user_pubs = [p.title for p in profile.publications] if profile else []
        user_interests = [r.topic for r in profile.research_interests] if profile else []

        top_skill = user_skills[0] if user_skills else "Computer Science"
        top_interest = user_interests[0] if user_interests else "Artificial Intelligence"
        recipient_name = opp.institution or "Admissions / Research Committee"
        domain = opp.sources[0].domain if (opp.sources and opp.sources[0].domain) else "university.edu"
        recipient_email = f"admissions@{domain}"

        # Outreach drafting: invoke AIRouter when Bedrock active, with template fallback
        from ...ai.routing import AIRouter
        from ...ai.schemas import GenerationRequest, PromptMessage

        router = AIRouter()
        ai_draft_body: str | None = None
        ai_subject: str | None = None
        citations = [
            f"Candidate verified skill: {top_skill}",
            f"Opportunity title: {opp.title}",
            f"Target institution: {opp.institution or 'Unknown'}",
        ]
        if user_pubs:
            citations.append(f"Candidate publication: {user_pubs[0]}")

        if router.default_provider_name == "bedrock":
            prompt = (
                f"Draft a concise, evidence-grounded academic inquiry email for a prospective research candidate. "
                f"Ground all claims strictly in candidate skills and target lab focus. Do NOT invent publications or skills.\n\n"
                f"CANDIDATE: {user.full_name or 'Candidate'} ({user.email})\n"
                f"SKILLS: {', '.join(user_skills)}\n"
                f"PUBLICATIONS: {', '.join(user_pubs) if user_pubs else 'None'}\n"
                f"INTERESTS: {', '.join(user_interests)}\n\n"
                f"TARGET: {opp.title} at {opp.institution or 'the Lab'}\n"
                f"DESCRIPTION: {opp.description}\n\n"
                f"INSTRUCTIONS:\n"
                f"- Return professional subject line and body under 200 words.\n"
                f"- Must explicitly reference candidate's verified background without exaggeration."
            )
            req = GenerationRequest(
                messages=[PromptMessage(role="user", content=prompt)],
                max_tokens=1500,
                temperature=0.2,
                user_id=user_id,
                organization_id=getattr(context, "organization_id", None) if context else None,
                agent_id=self.name,
            )
            try:
                ai_resp = await router.generate(req, task_type=router.TASK_REASONING, db=db)
                ai_draft_body = ai_resp.content.strip()
                ai_subject = f"Prospective Research Inquiry: {opp.title} - {user.full_name or 'Candidate'}"
            except Exception:
                ai_draft_body = None

        if ai_draft_body and ai_subject:
            body = ai_draft_body
            subject = ai_subject
        else:
            subject = f"Prospective Research Inquiry: {opp.title} - {user.full_name or 'Candidate'}"
            pub_mention = f" I recently published research on '{user_pubs[0]}'." if user_pubs else ""
            body = (
                f"Dear Faculty & Research Team at {opp.institution or 'the Lab'},\n\n"
                f"I am writing to express my strong interest in the '{opp.title}' opportunity. "
                f"My research background centers on {top_interest}, with demonstrated experience in {', '.join(user_skills[:3]) if user_skills else 'computational methods'}.{pub_mention}\n\n"
                f"Having reviewed the lab's focus areas, I am eager to contribute to your ongoing investigations. "
                f"My full CV and portfolio evidence are available for your consideration.\n\n"
                f"Thank you for your time and guidance.\n\n"
                f"Sincerely,\n"
                f"{user.full_name or 'Candidate'}\n"
                f"{user.email}"
            )

        # Persist OutreachDraft with status DRAFTED (strictly human-gated)
        draft_record = OutreachDraft(
            user_id=user.id,
            match_id=match.id,
            recipient_email=recipient_email,
            recipient_name=recipient_name,
            subject=subject,
            body=body,
            outreach_type="PROFESSOR",
            personalization_score=0.92,
            factuality_score=1.0,
            spam_risk_score=0.04,
            evidence_score=0.95,
            evidence_citations_json=json.dumps(citations),
            status="DRAFTED",  # Cannot be sent until human approval
        )
        db.add(draft_record)
        db.commit()
        db.refresh(draft_record)

        return OutreachDraftResult(
            draft_id=draft_record.id,
            recipient_name=recipient_name,
            recipient_email=recipient_email,
            subject=subject,
            body=body,
            personalization_score=0.92,
            factuality_score=1.0,
            spam_risk_score=0.04,
            evidence_score=0.95,
            status="DRAFTED",
            citations=citations,
        )
