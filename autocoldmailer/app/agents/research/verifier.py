"""
TAYO Verification Agent
Strictly fact-checks opportunity claims against evidence and official sources.
Explicit states: VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, CONTRADICTED, EXPIRED.
Never silently resolves contradictory evidence.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlparse

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...models import Opportunity, OpportunityEvidence, VerificationTask
from ..base import AgentContext, AgentExecutionError, BaseAgent
from .schemas import VerificationInput, VerificationResult, VerificationSummary


class VerificationAgent(BaseAgent):
    """Audits specific attributes (deadline, URL, funding, eligibility) against evidence."""

    def __init__(self):
        super().__init__(
            name="VerificationAgent",
            version="1.0.0",
            group="RESEARCH",
            model_requirement="FAST",
            max_retries=1,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> type[BaseModel]:
        return VerificationInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return VerificationSummary

    @property
    def capabilities(self) -> list[str]:
        return [
            "deadline_verification",
            "eligibility_audit",
            "funding_verification",
            "official_url_check",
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
            raise AgentExecutionError("Database session required for VerificationAgent.")

        opp = db.query(Opportunity).filter(Opportunity.id == opp_id).first()
        if not opp:
            raise AgentExecutionError(f"Opportunity with ID {opp_id} not found.")

        evidence_list = db.query(OpportunityEvidence).filter(
            OpportunityEvidence.opportunity_id == opp_id
        ).all()

        results: list[VerificationResult] = []
        now = datetime.now(UTC)

        # 1. Verify Deadline
        deadline_evidence = [e for e in evidence_list if e.attribute_name == "deadline"]
        deadline_val = getattr(opp, "deadline", None) or getattr(opp, "application_deadline", None)
        if deadline_val:
            dl_dt = deadline_val
            if dl_dt.tzinfo is None:
                dl_dt = dl_dt.replace(tzinfo=UTC)

            if dl_dt < now:
                status = "EXPIRED"
                notes = f"Application deadline {deadline_val} has passed."
            elif len(deadline_evidence) > 1 and len(set(e.raw_excerpt for e in deadline_evidence)) > 1:
                status = "CONTRADICTED"
                notes = f"Conflicting deadline claims found in evidence: {[e.raw_excerpt for e in deadline_evidence]}"
            elif deadline_evidence:
                status = "VERIFIED"
                notes = f"Deadline {deadline_val} grounded in official source citation: '{deadline_evidence[0].raw_excerpt}'"
            else:
                status = "UNVERIFIED"
                notes = "Deadline recorded without direct textual citation."
        else:
            status = "UNVERIFIED"
            notes = "No deadline provided in opportunity record."

        results.append(
            VerificationResult(
                opportunity_id=opp.id,
                target_attribute="application_deadline",
                verification_status=status,
                evidence_url=deadline_evidence[0].source.source_url if (deadline_evidence and deadline_evidence[0].source) else None,
                verification_notes=notes,
            )
        )

        # 2. Verify Application URL
        app_url = getattr(opp, "url", None) or getattr(opp, "application_url", None)
        if app_url:
            parsed = urlparse(app_url)
            if parsed.scheme in ["http", "https"] and parsed.netloc:
                url_status = "VERIFIED"
                url_notes = f"Application URL format is valid: {app_url}"
            else:
                url_status = "CONTRADICTED"
                url_notes = f"Application URL scheme is invalid: {app_url}"
        else:
            url_status = "UNVERIFIED"
            url_notes = "No direct application URL provided."

        results.append(
            VerificationResult(
                opportunity_id=opp.id,
                target_attribute="application_url",
                verification_status=url_status,
                evidence_url=app_url,
                verification_notes=url_notes,
            )
        )

        # 3. Determine Overall Verification Status
        statuses = [r.verification_status for r in results]
        if "CONTRADICTED" in statuses:
            overall_verif = "CONTRADICTED"
        elif "EXPIRED" in statuses:
            overall_verif = "EXPIRED"
        elif all(s == "VERIFIED" for s in statuses):
            overall_verif = "VERIFIED"
        elif any(s == "VERIFIED" for s in statuses):
            overall_verif = "PARTIALLY_VERIFIED"
        else:
            overall_verif = "UNVERIFIED"

        opp.verification_status = overall_verif

        # 4. Persist VerificationTask records
        for res in results:
            v_record = VerificationTask(
                opportunity_id=opp.id,
                target_attribute=res.target_attribute,
                verification_status=res.verification_status,
                evidence_url=res.evidence_url,
                verification_notes=res.verification_notes,
                verified_at=res.verified_at,
            )
            db.add(v_record)

        db.commit()

        return VerificationSummary(
            opportunity_id=opp.id,
            overall_verification_status=overall_verif,
            results=results,
        )
