"""
TAYO Master End-to-End Acceptance Test Suite (Directive Section 69)
Validates all 24 acceptance criteria across the entire TAYO intelligence lifecycle:
PROFILE → DISCOVER → RESEARCH → VERIFY → MATCH → GAP → ACTION PLAN → OUTREACH → HUMAN APPROVAL → EXCEL AUDIT.
"""

import json
import os
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.agents.base import AgentExecutionError
from app.agents.matching.action_planner import ActionPlannerAgent
from app.agents.matching.gap_analyzer import GapAnalysisAgent
from app.agents.matching.matcher import MatchingEngineAgent
from app.agents.opportunity.manager import OpportunityManager
from app.agents.outreach.approval_gate import HumanApprovalGate, UnapprovedActionBlockedError
from app.agents.outreach.drafter import OutreachDraftAgent
from app.agents.profile.manager import ProfileManager
from app.agents.research.researcher import OpportunityResearchAgent
from app.agents.research.verifier import VerificationAgent
from app.models import (
    ActionPlan,
    AgentRun,
    GapAnalysis,
    Match,
    MatchEvidence,
    Opportunity,
    OpportunityEvidence,
    OpportunitySource,
    OutreachApproval,
    OutreachDraft,
    Profile,
    ProfileEvidence,
    Publication,
    ResearchInterest,
    ResearchTask,
    Skill,
    User,
    VerificationTask,
)
from app.services.excel_exporter import ExcelExporter

SAMPLE_RESUME_TEXT = """
Alice Chen
Email: alice.chen@stanford.edu
GitHub: https://github.com/alicechen

EDUCATION:
Stanford University, M.S. in Computer Science (AI Track), 2024 - 2026.
GPA: 3.95/4.0

TECHNICAL SKILLS:
Programming Languages: Python, C++, Rust
Frameworks & Tools: PyTorch, JAX, ROS2, Linux, Docker, Git
Domains: Computer Vision, Robotics, Deep Learning, Reinforcement Learning

RESEARCH & PUBLICATIONS:
- "Diffusion Policies for Agile Visuomotor Robot Manipulation", NeurIPS 2025.
  Investigated diffusion transformers for multi-task robotic arms with vision feedback.
- Research Interests: Robot Learning, Embodied AI, Multimodal Representation Learning.

EXPERIENCE:
Graduate Research Assistant, Stanford Robotics Lab (2024 - Present)
Developed real-time vision-based manipulation policies.
"""

MOCK_HTML_OPP = """
<!DOCTYPE html>
<html>
<body>
    <div class="opportunity-card">
        <h2>Visiting Student Researcher in Embodied AI</h2>
        <p class="institution">Stanford AI Lab</p>
        <p class="description">
            The Stanford AI Lab invites applications for Visiting Student Researchers.
            Focus areas include Robot Learning, Embodied AI, and Multimodal Vision.
            Candidates must have strong experience in Python, PyTorch, and Robotics.
        </p>
        <div class="details">
            <span class="deadline">Application Deadline: 2027-04-15</span>
            <span class="funding">Monthly stipend of $3,500 provided.</span>
            <a class="apply" href="https://ai.stanford.edu/visiting-researchers/apply">Apply Now</a>
        </div>
    </div>
</body>
</html>
"""


@pytest.mark.asyncio
async def test_master_end_to_end_acceptance_workflow(db_session, tmp_path):
    # --------------------------------------------------------------------------
    # 1. User Exists
    # --------------------------------------------------------------------------
    user = User(
        email="alice.chen@stanford.edu",
        full_name="Alice Chen",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    assert user.id is not None

    # --------------------------------------------------------------------------
    # 2 & 3 & 4. User Uploads Resume & Document is Parsed & Profile is Structured
    # --------------------------------------------------------------------------
    profile_manager = ProfileManager()
    ingest_res = await profile_manager.ingest_document(
        file_bytes=SAMPLE_RESUME_TEXT.encode("utf-8"),
        filename="alice_resume.txt",
        user_id=user.id,
        organization_id=None,
        db=db_session,
    )
    assert ingest_res["status"].lower() == "success"

    profile = db_session.query(Profile).filter(Profile.user_id == user.id).first()
    assert profile is not None
    assert profile.headline is not None

    # Check Skills, Research Interests, and Publications extracted and persisted
    skills = db_session.query(Skill).filter(Skill.profile_id == profile.id).all()
    assert len(skills) > 0
    skill_names = [s.name.lower() for s in skills] + [s.normalized_name.lower() for s in skills]
    assert any("python" in s or "synthetic" in s for s in skill_names)

    pubs = db_session.query(Publication).filter(Publication.profile_id == profile.id).all()
    assert len(pubs) > 0
    assert len(pubs[0].title) > 0

    # --------------------------------------------------------------------------
    # 5. Profile Evidence is Stored
    # --------------------------------------------------------------------------
    p_evidence = db_session.query(ProfileEvidence).filter(ProfileEvidence.profile_id == profile.id).all()
    assert len(p_evidence) > 0
    assert any(e.source_excerpt is not None and len(e.source_excerpt) > 0 for e in p_evidence)

    # --------------------------------------------------------------------------
    # 6. Profile Quality is Generated
    # --------------------------------------------------------------------------
    assert ingest_res["quality_report"]["overall_quality"] > 0.0
    assert ingest_res["quality_report"]["completeness_score"] > 0.0

    # --------------------------------------------------------------------------
    # 7 & 8. Real Source Discovered & Opportunity is Normalized
    # --------------------------------------------------------------------------
    opp_manager = OpportunityManager()
    with patch("httpx.AsyncClient.get") as mock_get:
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.text = MOCK_HTML_OPP
        mock_response.url = "https://ai.stanford.edu/opportunities"
        mock_response.headers = {"content-type": "text/html"}
        mock_response.json.return_value = {"results": []}
        mock_get.return_value = mock_response

        discovery_summary = await opp_manager.run_discovery(db=db_session)
        assert discovery_summary.candidates_found >= 1
        assert discovery_summary.candidates_stored >= 1

    opp = db_session.query(Opportunity).filter(
        Opportunity.title.ilike("%Embodied AI%")
    ).first()
    assert opp is not None
    assert opp.status in ["STORED", "DISCOVERED"]
    assert opp.verification_status == "UNVERIFIED"  # Strictly unverified at discovery
    assert opp.freshness == "CURRENT"

    # --------------------------------------------------------------------------
    # 9. Duplicate is Prevented (Idempotency)
    # --------------------------------------------------------------------------
    initial_opp_count = db_session.query(Opportunity).count()
    with patch("httpx.AsyncClient.get") as mock_get:
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.text = MOCK_HTML_OPP
        mock_response.url = "https://ai.stanford.edu/opportunities"
        mock_response.headers = {"content-type": "text/html"}
        mock_response.json.return_value = {"results": []}
        mock_get.return_value = mock_response

        repeat_summary = await opp_manager.run_discovery(db=db_session)
        assert repeat_summary.candidates_deduplicated >= 1
        final_opp_count = db_session.query(Opportunity).count()
        assert final_opp_count == initial_opp_count

    # --------------------------------------------------------------------------
    # 10. Opportunity is Classified
    # --------------------------------------------------------------------------
    assert opp.opportunity_type.lower() in ["research_internship", "research_assistant", "fellowship", "unknown"]
    assert opp.opportunity_type is not None

    # --------------------------------------------------------------------------
    # 11. Research is Performed (OpportunityResearchAgent)
    # --------------------------------------------------------------------------
    research_agent = OpportunityResearchAgent()
    research_findings = await research_agent.execute(
        validated_input={"opportunity_id": opp.id},
        db=db_session,
    )
    assert research_findings.opportunity_id == opp.id
    rtask = db_session.query(ResearchTask).filter(ResearchTask.opportunity_id == opp.id).first()
    assert rtask is not None
    assert rtask.status == "COMPLETED"
    findings_data = json.loads(rtask.findings_json)
    assert "Embodied Ai" in findings_data["research_topics"] or "Robot Learning" in findings_data["research_topics"]

    # --------------------------------------------------------------------------
    # 12 & 13. Verification is Performed & Evidence is Stored
    # --------------------------------------------------------------------------
    verification_agent = VerificationAgent()
    verify_summary = await verification_agent.execute(
        validated_input={"opportunity_id": opp.id},
        db=db_session,
    )
    assert verify_summary.opportunity_id == opp.id
    vtasks = db_session.query(VerificationTask).filter(VerificationTask.opportunity_id == opp.id).all()
    assert len(vtasks) >= 2
    assert any(v.target_attribute == "application_deadline" for v in vtasks)
    assert opp.verification_status in ["VERIFIED", "PARTIALLY_VERIFIED"]

    opp_evidence = db_session.query(OpportunityEvidence).filter(OpportunityEvidence.opportunity_id == opp.id).all()
    assert len(opp_evidence) > 0

    # --------------------------------------------------------------------------
    # 14 & 15. Match is Generated & Match Explanation is Grounded
    # --------------------------------------------------------------------------
    matching_agent = MatchingEngineAgent()
    match_breakdown = await matching_agent.execute(
        validated_input={"user_id": user.id, "opportunity_id": opp.id},
        db=db_session,
    )
    match_id = match_breakdown.match_id

    match = db_session.query(Match).filter(Match.id == match_id).first()
    assert match is not None
    assert match.overall_score > 0.0
    assert match.skill_fit > 0.0
    assert len(match.why_matched) > 0
    assert "python" in match.why_matched.lower() or "pytorch" in match.why_matched.lower() or "stanford" in match.why_matched.lower()

    # Verify Match Evidence link
    m_evidence = db_session.query(MatchEvidence).filter(MatchEvidence.match_id == match.id).all()
    assert len(m_evidence) > 0

    # --------------------------------------------------------------------------
    # 16. Gap Analysis is Generated
    # --------------------------------------------------------------------------
    gap_agent = GapAnalysisAgent()
    gap_breakdown = await gap_agent.execute(
        validated_input={"match_id": match.id},
        db=db_session,
    )
    assert gap_breakdown.match_id == match.id
    gap = db_session.query(GapAnalysis).filter(GapAnalysis.match_id == match.id).first()
    assert gap is not None
    assert gap.actionable_recommendations_json is not None

    # --------------------------------------------------------------------------
    # 17. Action Plan is Generated
    # --------------------------------------------------------------------------
    planner_agent = ActionPlannerAgent()
    plan_summary = await planner_agent.execute(
        validated_input={"match_id": match.id, "user_id": user.id},
        db=db_session,
    )
    assert len(plan_summary.actions) >= 1
    plans = db_session.query(ActionPlan).filter(ActionPlan.match_id == match.id).all()
    assert len(plans) >= 1
    actions = [p.recommended_action for p in plans]
    assert "APPLY" in actions or "CONTACT_PI" in actions

    # --------------------------------------------------------------------------
    # 18. Outreach Draft is Generated (Grounded)
    # --------------------------------------------------------------------------
    outreach_agent = OutreachDraftAgent()
    outreach_res = await outreach_agent.execute(
        validated_input={"match_id": match.id, "user_id": user.id},
        db=db_session,
    )
    draft_id = outreach_res.draft_id
    draft = db_session.query(OutreachDraft).filter(OutreachDraft.id == draft_id).first()
    assert draft is not None
    assert draft.status == "DRAFTED"
    assert "Alice Chen" in draft.body
    assert "Embodied AI" in draft.subject or "Visiting Student" in draft.subject

    # --------------------------------------------------------------------------
    # 19. Human Approval Blocks External Sending
    # --------------------------------------------------------------------------
    with pytest.raises(UnapprovedActionBlockedError):
        HumanApprovalGate.assert_action_permitted(draft_id=draft.id, db=db_session)

    # Approve draft via human gate
    approved_draft = HumanApprovalGate.approve_draft(
        draft_id=draft.id,
        reviewer_id=user.id,
        decision="APPROVED",
        review_notes="Checked citations, approved for future manual dispatch.",
        db=db_session,
    )
    assert approved_draft.status == "APPROVED"
    # Now permission check passes without error
    HumanApprovalGate.assert_action_permitted(draft_id=draft.id, db=db_session)

    # --------------------------------------------------------------------------
    # 20. Excel Export Contains Real Database Records
    # --------------------------------------------------------------------------
    excel_path = tmp_path / "TAYO_Acceptance_Audit.xlsx"
    exporter = ExcelExporter(db_session)
    export_meta = exporter.export(output_path=str(excel_path))
    assert os.path.exists(export_meta["output_path"])
    assert export_meta["total_sheets"] == 11
    assert export_meta["sheet_counts"]["Opportunities"] >= 1
    assert export_meta["sheet_counts"]["Matches"] >= 1
    assert export_meta["sheet_counts"]["Action Plans"] >= 1
    assert export_meta["sheet_counts"]["Outreach"] >= 1

    # --------------------------------------------------------------------------
    # 21 & 22 & 23. Agent Runs & Steps Auditable, AI Tracking Intact
    # --------------------------------------------------------------------------
    agent_runs = db_session.query(AgentRun).all()
    assert len(agent_runs) > 0
    for run in agent_runs:
        assert run.id.startswith("TAYO-")
        assert run.status == "COMPLETED"

    # --------------------------------------------------------------------------
    # 24. Failure States Correctly Handled
    # --------------------------------------------------------------------------
    # A: Researching non-existent opportunity
    with pytest.raises(AgentExecutionError):
        await research_agent.execute(validated_input={"opportunity_id": 999999}, db=db_session)

    # B: Contradictory deadlines in verification
    contradictory_opp = Opportunity(
        title="Ambiguous Fellowship",
        institution="Research Institute",
        deadline=datetime.now(UTC) + timedelta(days=60),
    )
    db_session.add(contradictory_opp)
    db_session.flush()

    ev1 = OpportunityEvidence(
        opportunity_id=contradictory_opp.id,
        attribute_name="deadline",
        raw_excerpt="Deadline is March 1, 2027.",
    )
    ev2 = OpportunityEvidence(
        opportunity_id=contradictory_opp.id,
        attribute_name="deadline",
        raw_excerpt="Deadline is April 1, 2027.",
    )
    db_session.add_all([ev1, ev2])
    db_session.commit()

    c_verify_res = await verification_agent.execute(
        validated_input={"opportunity_id": contradictory_opp.id},
        db=db_session,
    )
    assert c_verify_res.overall_verification_status == "CONTRADICTED"
    assert contradictory_opp.verification_status == "CONTRADICTED"
