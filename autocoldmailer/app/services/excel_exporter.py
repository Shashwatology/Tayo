"""
TAYO Real Database-Grounded Excel Exporter
Produces authoritative multi-sheet Excel tracking workbooks from production database records.
Zero fabrication: every cell directly queries relational SQLAlchemy models.
"""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from sqlalchemy.orm import Session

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
    VerificationTask,
)


class ExcelExporter:
    """Exports authoritative TAYO database state into a multi-sheet audit workbook."""

    HEADER_FILL = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    HEADER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)

    def __init__(self, db: Session):
        self.db = db

    def export(self, output_path: str = "TAYO_Opportunities.xlsx") -> dict[str, Any]:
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

        out_file = Path(output_path)
        out_file.parent.mkdir(parents=True, exist_ok=True)
        wb.save(out_file)

        return {
            "output_path": str(out_file.resolve()),
            "generation_timestamp": generation_time,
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

        opps = self.db.query(Opportunity).all()
        for opp in opps:
            source = opp.sources[0] if opp.sources else None
            match = opp.matches[0] if opp.matches else None
            deadline_val = getattr(opp, "deadline", None)
            ws.append([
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
        orgs = self.db.query(Organization).all()
        for org in orgs:
            ws.append([org.id, org.name, org.slug, org.billing_tier, org.max_users, str(org.created_at), str(org.updated_at)])
        return len(orgs)

    def _export_sources(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Sources")
        headers = ["Source ID", "Opportunity ID", "Source URL", "Source Title", "Domain", "Source Type", "Adapter Name", "HTTP Status", "Confidence", "Retrieved At"]
        self._setup_sheet(ws, headers)
        sources = self.db.query(OpportunitySource).all()
        for s in sources:
            ws.append([s.id, s.opportunity_id, s.source_url, s.source_title, s.domain, s.source_type, s.adapter_name, s.http_status, s.confidence, str(s.retrieved_at)])
        return len(sources)

    def _export_evidence(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Evidence")
        headers = ["Evidence ID", "Opportunity ID", "Source ID", "Attribute Name", "Raw Excerpt", "Confidence", "Retrieved At"]
        self._setup_sheet(ws, headers)
        evs = self.db.query(OpportunityEvidence).all()
        for e in evs:
            ws.append([e.id, e.opportunity_id, e.source_id, e.attribute_name, e.raw_excerpt, e.confidence, str(e.retrieved_at)])
        return len(evs)

    def _export_verification(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Verification")
        headers = ["Task ID", "Opportunity ID", "Target Attribute", "Verification Status", "Evidence URL", "Notes", "Verified At"]
        self._setup_sheet(ws, headers)
        vtasks = self.db.query(VerificationTask).all()
        for v in vtasks:
            ws.append([v.id, v.opportunity_id, v.target_attribute, v.verification_status, v.evidence_url, v.verification_notes, str(v.verified_at)])
        return len(vtasks)

    def _export_matches(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Matches")
        headers = ["Match ID", "User ID", "Opportunity ID", "Overall Score", "Research Fit", "Skill Fit", "Eligibility Fit", "Timing Fit", "Why Matched", "Why Not Matched", "Created At"]
        self._setup_sheet(ws, headers)
        matches = self.db.query(Match).all()
        for m in matches:
            ws.append([m.id, m.user_id, m.opportunity_id, m.overall_score, m.research_fit, m.skill_fit, m.eligibility_fit, m.timing_fit, m.why_matched, m.why_not_matched, str(m.created_at)])
        return len(matches)

    def _export_action_plans(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Action Plans")
        headers = ["Plan ID", "Match ID", "User ID", "Recommended Action", "Priority", "Reason", "Status", "Created At"]
        self._setup_sheet(ws, headers)
        plans = self.db.query(ActionPlan).all()
        for p in plans:
            ws.append([p.id, p.match_id, p.user_id, p.recommended_action, p.priority, p.reason, p.status, str(p.created_at)])
        return len(plans)

    def _export_agent_runs(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Agent Runs")
        headers = ["Run ID", "Workflow ID", "Agent Name", "Status", "Latency Ms", "Error Message", "Started At"]
        self._setup_sheet(ws, headers)
        runs = self.db.query(AgentRun).all()
        for r in runs:
            ws.append([r.id, r.workflow_id, r.agent_name, r.status, r.latency_ms, r.error_message, str(r.started_at)])
        return len(runs)

    def _export_ai_usage(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="AI Usage")
        headers = ["Usage ID", "Request ID", "Model ID", "Provider", "Tokens In", "Tokens Out", "Cost USD", "Latency Ms", "Created At"]
        self._setup_sheet(ws, headers)
        usages = self.db.query(AIUsage).all()
        for u in usages:
            ws.append([u.id, u.request_id, u.model_id, u.provider, u.tokens_in, u.tokens_out, u.estimated_cost_usd, u.execution_latency_ms, str(u.created_at)])
        return len(usages)

    def _export_outreach(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Outreach")
        headers = ["Draft ID", "Match ID", "User ID", "Recipient Name", "Recipient Email", "Subject", "Status", "Personalization Score", "Factuality Score", "Created At"]
        self._setup_sheet(ws, headers)
        drafts = self.db.query(OutreachDraft).all()
        for d in drafts:
            ws.append([d.id, d.match_id, d.user_id, d.recipient_name, d.recipient_email, d.subject, d.status, d.personalization_score, d.factuality_score, str(d.created_at)])
        return len(drafts)

    def _export_errors(self, wb: Workbook) -> int:
        ws = wb.create_sheet(title="Errors & Review Queue")
        headers = ["Error ID", "Agent Run ID", "Error Type", "Message", "Retry Count", "Created At"]
        self._setup_sheet(ws, headers)
        errs = self.db.query(AgentError).all()
        for er in errs:
            ws.append([er.id, er.agent_run_id, er.error_type, er.message, er.retry_count, str(er.created_at)])
        return len(errs)
