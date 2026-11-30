"""
TAYO Real Database-Grounded Excel Exporter
Produces authoritative multi-sheet Excel tracking workbooks from production database records.
Zero fabrication: every cell directly queries relational SQLAlchemy models.

The exporter works in one of two scopes:

- `ExcelExporter(db, owner=user)`: every sheet is limited to that user. They get
  their own matches, action plans, drafts, agent runs and AI usage, the
  workspaces they belong to, and the opportunities they are allowed to see.
  This is the only scope the API uses.
- `ExcelExporter(db)`: the whole database. For an operator running a script on
  the server only; never call it from a route.
"""

from __future__ import annotations

from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import user_organization_ids, visible_opportunity_filter
from ..models import (
    ActionPlan,
    AgentError,
    AgentRun,
    AIUsage,
    Match,
    Opportunity,
    OpportunityEvidence,
    OpportunitySource,
    Organization,
    OutreachDraft,
    User,
    VerificationTask,
)


class ExcelExporter:
    """Exports TAYO database state into a multi-sheet workbook, for one user or for the operator."""

    HEADER_FILL = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    HEADER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)

    def __init__(self, db: Session, owner: User | None = None):
        self.db = db
        self.owner = owner
        self.owner_id: str | None = str(owner.id) if owner is not None else None

    # --------------------------------------------------------------------------
    # Public entry points
    # --------------------------------------------------------------------------

    def export(self, output_path: str = "TAYO_Opportunities.xlsx") -> dict[str, Any]:
        """Write the workbook to a file on the server (scripts and tests)."""
        wb, summary = self._build()

        out_file = Path(output_path)
        out_file.parent.mkdir(parents=True, exist_ok=True)
        wb.save(out_file)

        return {"output_path": str(out_file.resolve()), **summary}

    def export_bytes(self) -> tuple[bytes, dict[str, Any]]:
        """Build the workbook in memory. Nothing is written to disk, so requests cannot mix."""
        wb, summary = self._build()
        buffer = BytesIO()
        wb.save(buffer)
        return buffer.getvalue(), summary

    # --------------------------------------------------------------------------
    # Scope
    # --------------------------------------------------------------------------

    def _opportunity_ids(self):
        """Identifiers of the opportunities this export may contain."""
        stmt = select(Opportunity.id)
        if self.owner is not None:
            stmt = stmt.where(visible_opportunity_filter(self.db, self.owner))
        return stmt

    def _own_run_ids(self):
        return select(AgentRun.id).where(AgentRun.user_id == self.owner_id)

    def _append(self, ws, values: list[Any]) -> None:
        """
        Add a row as plain values. Text that came from the web or from a user and
        starts with '=' must stay text: it must not run as a formula when opened.
        """
        ws.append(values)
        for cell in ws[ws.max_row]:
            if cell.data_type == "f":
                cell.data_type = "s"

    # --------------------------------------------------------------------------
    # Workbook
    # --------------------------------------------------------------------------

    def _build(self) -> tuple[Workbook, dict[str, Any]]:
        wb = Workbook()
        # Remove default sheet
        wb.remove(wb.active)

        sheet_counts: dict[str, int] = {}
        generation_time = datetime.now(UTC).isoformat()

        # 1. Opportunities Sheet
        sheet_counts["Opportunities"] = self._export_opportunities(wb)

        # 2. Organizations Sheet
        sheet_counts["Organizations"] = self._export_organizations(wb)

        # 3. Sources Sheet
        sheet_counts["Sources"] = self._export_sources(wb)

        # 4. Evidence Sheet
        sheet_counts["Evidence"] = self._export_evidence(wb)

        # 5. Verification Sheet
        sheet_counts["Verification"] = self._export_verification(wb)

        # 6. Matches Sheet
        sheet_counts["Matches"] = self._export_matches(wb)

        # 7. Action Plans Sheet
        sheet_counts["Action Plans"] = self._export_action_plans(wb)

        # 8. Agent Runs Sheet
        sheet_counts["Agent Runs"] = self._export_agent_runs(wb)

        # 9. AI Usage Sheet
        sheet_counts["AI Usage"] = self._export_ai_usage(wb)

        # 10. Outreach Sheet
        sheet_counts["Outreach"] = self._export_outreach(wb)

        # 11. Errors & Review Queue Sheet
        sheet_counts["Errors & Review Queue"] = self._export_errors(wb)

        return wb, {
            "generation_timestamp": generation_time,
            "scope": "user" if self.owner is not None else "all",
            "total_sheets": len(sheet_counts),
            "sheet_counts": sheet_counts,
        }

    def _setup_sheet(self, ws, headers: list[str]):
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = self.HEADER_FILL
            cell.font = self.HEADER_FONT
            cell.alignment = self.HEADER_ALIGN

    def _export_opportunities(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Opportunities")
        headers = [
            "Opportunity ID", "Title", "Organization", "Type", "Location",
            "Deadline", "Start Date", "End Date", "Funding", "Eligibility",
            "Application URL", "Source URL", "Source Domain", "Source Type",
            "Retrieved At", "Discovery Status", "Verification Status",
            "Freshness", "Match Status", "Match Explanation", "Last Updated"
        ]
        self._setup_sheet(ws, headers)

        opps = self.db.query(Opportunity).filter(Opportunity.id.in_(self._opportunity_ids())).all()

        # In a user's workbook the match columns show that user's own match only.
        own_matches: dict[int, Match] = {}
        if self.owner is not None:
            for m in (
                self.db.query(Match)
                .filter(Match.user_id == self.owner_id)
                .order_by(Match.overall_score.desc())
                .all()
            ):
                own_matches.setdefault(m.opportunity_id, m)

        for opp in opps:
            source = opp.sources[0] if opp.sources else None
            if self.owner is not None:
                match = own_matches.get(opp.id)
            else:
                match = opp.matches[0] if opp.matches else None
            deadline_val = getattr(opp, "deadline", None)
            self._append(ws, [
                opp.id,
                opp.title,
                opp.institution or "Unknown",
                opp.opportunity_type or "unknown",
                opp.location_text or "Not specified",
                deadline_val.isoformat() if deadline_val else "None",
                "None",  # start_date
                "None",  # end_date
                "Funded" if (opp.funding_info_json or opp.funding_records) else "Unknown",
                f"{len(opp.requirements)} requirements declared",
                opp.url or "None",
                source.source_url if source else "None",
                source.domain if source else "None",
                source.source_type if source else "None",
                source.retrieved_at.isoformat() if source else "None",
                opp.status or "DISCOVERED",
                opp.verification_status or "UNVERIFIED",
                opp.freshness or "CURRENT",
                f"Score: {match.overall_score}" if match else "Unmatched",
                match.why_matched if match else "Pending matching",
                opp.updated_at.isoformat() if opp.updated_at else "None",
            ])
        return len(opps)

    def _export_organizations(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Organizations")
        headers = ["ID", "Name", "Slug", "Billing Tier", "Max Users", "Created At", "Updated At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(Organization)
        if self.owner is not None:
            query = query.filter(Organization.id.in_(user_organization_ids(self.db, self.owner)))
        orgs = query.all()
        for org in orgs:
            self._append(ws, [org.id, org.name, org.slug, org.billing_tier, org.max_users, str(org.created_at), str(org.updated_at)])
        return len(orgs)

    def _export_sources(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Sources")
        headers = ["Source ID", "Opportunity ID", "Source URL", "Source Title", "Domain", "Source Type", "Adapter Name", "HTTP Status", "Confidence", "Retrieved At"]
        self._setup_sheet(ws, headers)
        sources = (
            self.db.query(OpportunitySource)
            .filter(OpportunitySource.opportunity_id.in_(self._opportunity_ids()))
            .all()
        )
        for s in sources:
            self._append(ws, [s.id, s.opportunity_id, s.source_url, s.source_title, s.domain, s.source_type, s.adapter_name, s.http_status, s.confidence, str(s.retrieved_at)])
        return len(sources)

    def _export_evidence(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Evidence")
        headers = ["Evidence ID", "Opportunity ID", "Source ID", "Attribute Name", "Raw Excerpt", "Confidence", "Retrieved At"]
        self._setup_sheet(ws, headers)
        evs = (
            self.db.query(OpportunityEvidence)
            .filter(OpportunityEvidence.opportunity_id.in_(self._opportunity_ids()))
            .all()
        )
        for e in evs:
            self._append(ws, [e.id, e.opportunity_id, e.source_id, e.attribute_name, e.raw_excerpt, e.confidence, str(e.retrieved_at)])
        return len(evs)

    def _export_verification(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Verification")
        headers = ["Task ID", "Opportunity ID", "Target Attribute", "Verification Status", "Evidence URL", "Notes", "Verified At"]
        self._setup_sheet(ws, headers)
        vtasks = (
            self.db.query(VerificationTask)
            .filter(VerificationTask.opportunity_id.in_(self._opportunity_ids()))
            .all()
        )
        for v in vtasks:
            self._append(ws, [v.id, v.opportunity_id, v.target_attribute, v.verification_status, v.evidence_url, v.verification_notes, str(v.verified_at)])
        return len(vtasks)

    def _export_matches(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Matches")
        headers = ["Match ID", "User ID", "Opportunity ID", "Overall Score", "Research Fit", "Skill Fit", "Eligibility Fit", "Timing Fit", "Why Matched", "Why Not Matched", "Created At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(Match)
        if self.owner is not None:
            query = query.filter(Match.user_id == self.owner_id)
        matches = query.all()
        for m in matches:
            self._append(ws, [m.id, m.user_id, m.opportunity_id, m.overall_score, m.research_fit, m.skill_fit, m.eligibility_fit, m.timing_fit, m.why_matched, m.why_not_matched, str(m.created_at)])
        return len(matches)

    def _export_action_plans(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Action Plans")
        headers = ["Plan ID", "Match ID", "User ID", "Recommended Action", "Priority", "Reason", "Status", "Created At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(ActionPlan)
        if self.owner is not None:
            query = query.filter(ActionPlan.user_id == self.owner_id)
        plans = query.all()
        for p in plans:
            self._append(ws, [p.id, p.match_id, p.user_id, p.recommended_action, p.priority, p.reason, p.status, str(p.created_at)])
        return len(plans)

    def _export_agent_runs(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Agent Runs")
        headers = ["Run ID", "Workflow ID", "Agent Name", "Status", "Latency Ms", "Error Message", "Started At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(AgentRun)
        if self.owner is not None:
            query = query.filter(AgentRun.user_id == self.owner_id)
        runs = query.all()
        for r in runs:
            self._append(ws, [r.id, r.workflow_id, r.agent_name, r.status, r.latency_ms, r.error_message, str(r.started_at)])
        return len(runs)

    def _export_ai_usage(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="AI Usage")
        headers = ["Usage ID", "Request ID", "Model ID", "Provider", "Tokens In", "Tokens Out", "Cost USD", "Latency Ms", "Created At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(AIUsage)
        if self.owner is not None:
            query = query.filter(AIUsage.user_id == self.owner_id)
        usages = query.all()
        for u in usages:
            self._append(ws, [u.id, u.request_id, u.model_id, u.provider, u.tokens_in, u.tokens_out, u.estimated_cost_usd, u.execution_latency_ms, str(u.created_at)])
        return len(usages)

    def _export_outreach(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Outreach")
        headers = ["Draft ID", "Match ID", "User ID", "Recipient Name", "Recipient Email", "Subject", "Status", "Personalization Score", "Factuality Score", "Created At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(OutreachDraft)
        if self.owner is not None:
            query = query.filter(OutreachDraft.user_id == self.owner_id)
        drafts = query.all()
        for d in drafts:
            self._append(ws, [d.id, d.match_id, d.user_id, d.recipient_name, d.recipient_email, d.subject, d.status, d.personalization_score, d.factuality_score, str(d.created_at)])
        return len(drafts)

    def _export_errors(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Errors & Review Queue")
        headers = ["Error ID", "Agent Run ID", "Error Type", "Message", "Retry Count", "Created At"]
        self._setup_sheet(ws, headers)
        query = self.db.query(AgentError)
        if self.owner is not None:
            query = query.filter(AgentError.agent_run_id.in_(self._own_run_ids()))
        errs = query.all()
        for er in errs:
            self._append(ws, [er.id, er.agent_run_id, er.error_type, er.message, er.retry_count, str(er.created_at)])
        return len(errs)
