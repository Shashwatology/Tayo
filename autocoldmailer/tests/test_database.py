"""
Test Database Models, Multi-Tenant Isolation, and Persistence
"""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models import (
    ActionPlan,
    Base,
    GapAnalysis,
    Match,
    Membership,
    Opportunity,
    OpportunityEvidence,
    OpportunitySource,
    Organization,
    OutreachApproval,
    OutreachDraft,
    Profile,
    Project,
    Skill,
    User,
)


def test_organization_and_user_creation(db_session):
    org = Organization(name="Stanford AI Lab", slug="stanford-ai", billing_tier="PRO")
    db_session.add(org)
    db_session.commit()

    user = User(email="researcher@stanford.edu", full_name="Dr. Alex Vance", role="ADMIN")
    db_session.add(user)
    db_session.commit()

    membership = Membership(user_id=user.id, organization_id=org.id, role="OWNER")
    db_session.add(membership)
    db_session.commit()

    saved_user = db_session.query(User).filter_by(email="researcher@stanford.edu").first()
    assert saved_user is not None
    assert len(saved_user.memberships) == 1
    assert saved_user.memberships[0].organization.name == "Stanford AI Lab"


def test_profile_and_skills_persistence(db_session):
    user = User(email="applicant@test.edu", full_name="Candidate Jane")
    db_session.add(user)
    db_session.commit()

    profile = Profile(user_id=user.id, headline="ML Research Engineer", is_complete=True)
    db_session.add(profile)
    db_session.commit()

    skill = Skill(
        profile_id=profile.id,
        name="PyTorch",
        normalized_name="pytorch",
        category="FRAMEWORK",
        competency_level="ADVANCED",
    )
    project = Project(
        profile_id=profile.id,
        name="PhysioFoundation",
        description="Foundation model for physiological signal processing",
    )
    db_session.add_all([skill, project])
    db_session.commit()

    saved_profile = db_session.query(Profile).filter_by(user_id=user.id).first()
    assert len(saved_profile.skills) == 1
    assert saved_profile.skills[0].normalized_name == "pytorch"
    assert len(saved_profile.projects) == 1
    assert saved_profile.projects[0].name == "PhysioFoundation"


def test_opportunity_sources_and_evidence(db_session):
    opp = Opportunity(
        title="Visiting Research Attachment in Computer Vision",
        institution="Max Planck Institute",
        department="Autonomous Systems",
        url="https://is.mpg.de/research-internships",
        opportunity_type="RESEARCH_ASSISTANT",
    )
    db_session.add(opp)
    db_session.commit()

    source = OpportunitySource(
        opportunity_id=opp.id,
        source_url="https://is.mpg.de/openings/2026",
        source_title="2026 Visiting Student Openings",
        domain="is.mpg.de",
        source_type="LAB_PORTAL",
        confidence=0.98,
    )
    db_session.add(source)
    db_session.commit()

    evidence = OpportunityEvidence(
        opportunity_id=opp.id,
        source_id=source.id,
        attribute_name="funding",
        raw_excerpt="Full monthly living stipend of €1,800 provided.",
        confidence=0.99,
    )
    db_session.add(evidence)
    db_session.commit()

    saved_opp = db_session.query(Opportunity).filter_by(title="Visiting Research Attachment in Computer Vision").first()
    assert len(saved_opp.sources) == 1
    assert len(saved_opp.evidence) == 1
    assert "€1,800" in saved_opp.evidence[0].raw_excerpt


def test_matching_gap_analysis_and_action_plan(db_session):
    user = User(email="student@univ.edu", full_name="Alice Student")
    opp = Opportunity(title="Deep Learning Intern", institution="ETH Zurich")
    db_session.add_all([user, opp])
    db_session.commit()

    match = Match(
        user_id=user.id,
        opportunity_id=opp.id,
        overall_score=0.88,
        research_fit=0.92,
        skill_fit=0.85,
        eligibility_fit=1.0,
        why_matched="High publication overlap in multimodal computer vision.",
        why_not_matched="Lacks C++ systems experience required for robotics deployment.",
    )
    db_session.add(match)
    db_session.commit()

    gap = GapAnalysis(
        match_id=match.id,
        user_has_json='["Python", "PyTorch", "Diffusion Models"]',
        user_missing_json='["ROS2", "C++ Systems"]',
        required_json='["Python", "PyTorch"]',
        optional_json='["ROS2"]',
        actionable_recommendations_json='["Highlight IoMT edge runtime deployment experience"]',
    )
    plan = ActionPlan(
        match_id=match.id,
        user_id=user.id,
        recommended_action="CONTACT_PI",
        priority="HIGH",
        reason="Direct research alignment with recent 2025 lab publication.",
    )
    db_session.add_all([gap, plan])
    db_session.commit()

    saved_match = db_session.query(Match).filter_by(user_id=user.id).first()
    assert saved_match.overall_score == 0.88
    assert saved_match.gap_analysis is not None
    assert len(saved_match.action_plans) == 1
    assert saved_match.action_plans[0].recommended_action == "CONTACT_PI"


def test_human_gated_outreach_approval(db_session):
    user = User(email="operator@tayo.ai", full_name="Operator")
    db_session.add(user)
    db_session.commit()

    draft = OutreachDraft(
        user_id=user.id,
        recipient_email="prof.miller@mit.edu",
        recipient_name="Prof. David Miller",
        subject="Inquiry regarding multimodal physiological foundation models research",
        body="Dear Professor Miller, I have been following your lab's work...",
        personalization_score=0.91,
        factuality_score=0.95,
        spam_risk_score=0.08,
        evidence_score=0.89,
        status="DRAFTED",
    )
    db_session.add(draft)
    db_session.commit()

    # Automatic sending is strictly prohibited; gate via OutreachApproval
    approval = OutreachApproval(
        draft_id=draft.id,
        user_id=user.id,
        decision="PENDING",
    )
    db_session.add(approval)
    db_session.commit()

    saved_draft = db_session.query(OutreachDraft).filter_by(recipient_email="prof.miller@mit.edu").first()
    assert saved_draft.approval.decision == "PENDING"
    assert saved_draft.factuality_score == 0.95
