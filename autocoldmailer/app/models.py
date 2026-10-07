"""
TAYO Relational Database Models
Master Multi-Tenant Schema Specification v3.0

Provides complete support for:
- Multi-tenancy (Organizations, Users, Memberships, AuditLogs)
- Profile Intelligence (Profiles, Documents, Evidence, Skills, Projects, Publications, etc.)
- Opportunity Intelligence (Opportunities, Sources, Evidence, Contacts, Requirements, Funding)
- Research & Verification (ResearchTasks, VerificationTasks, EligibilityChecks)
- Matching Engine & Action Planner (Matches, MatchEvidence, GapAnalysis, ActionPlans)
- Human-in-the-loop Outreach (OutreachDrafts, OutreachApprovals, OutreachEvents, Followups)
- Agent Execution Runtime (AgentRuns, AgentSteps, AgentEvents, AgentOutputs, AgentErrors)
- Cost Control & Observability (AIUsage, Budgets, SystemSettings)
- Backwards Compatibility (Legacy Contact, Opportunity, EmailQueue APIs)
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from .database import Base


def utc_now() -> datetime:
    return datetime.now(UTC)



def generate_uuid() -> str:
    """Generate a standard UUID4 string."""
    return str(uuid.uuid4())


# ==============================================================================
# 1. TENANCY, IDENTITY & GOVERNANCE
# ==============================================================================

class Organization(Base):
    """Customer tenant or academic organization boundary."""
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, index=True, nullable=False)
    billing_tier = Column(String(50), default="FREE", nullable=False)
    max_users = Column(Integer, default=5, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    memberships = relationship("Membership", back_populates="organization", cascade="all, delete-orphan")
    profiles = relationship("Profile", back_populates="organization")
    opportunities = relationship("Opportunity", back_populates="organization")
    audit_logs = relationship("AuditLog", back_populates="organization")
    budgets = relationship("Budget", back_populates="organization", cascade="all, delete-orphan")
    ai_usages = relationship("AIUsage", back_populates="organization")


class User(Base):
    """Registered operator, researcher, or applicant."""
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=True)
    full_name = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    role = Column(String(50), default="MEMBER", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    memberships = relationship("Membership", back_populates="user", cascade="all, delete-orphan")
    profile = relationship("Profile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="user", cascade="all, delete-orphan")
    action_plans = relationship("ActionPlan", back_populates="user", cascade="all, delete-orphan")
    outreach_drafts = relationship("OutreachDraft", back_populates="user", cascade="all, delete-orphan")
    agent_runs = relationship("AgentRun", back_populates="user")
    eligibility_checks = relationship("EligibilityCheck", back_populates="user", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user")


class Membership(Base):
    """Associates a User with an Organization under an assigned role."""
    __tablename__ = "memberships"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), index=True, nullable=False)
    role = Column(String(50), default="MEMBER", nullable=False)  # OWNER, ADMIN, MEMBER, VIEWER
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="memberships")
    organization = relationship("Organization", back_populates="memberships")


class AuditLog(Base):
    """Immutable audit trail for compliance, security, and traceability."""
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(100), index=True, nullable=False)
    entity_type = Column(String(100), index=True, nullable=False)
    entity_id = Column(String(36), nullable=True)
    payload_json = Column(Text, nullable=True)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="audit_logs")
    user = relationship("User", back_populates="audit_logs")


class SystemSetting(Base):
    """Platform-level configuration key-value storage."""
    __tablename__ = "system_settings"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    key = Column(String(100), unique=True, index=True, nullable=False)
    value_json = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)


# ==============================================================================
# 2. PROFILE INTELLIGENCE SUBSYSTEM
# ==============================================================================

class Profile(Base):
    """Canonical applicant profile."""
    __tablename__ = "profiles"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    headline = Column(String(255), nullable=True)
    summary = Column(Text, nullable=True)
    canonical_version = Column(Integer, default=1, nullable=False)
    is_complete = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="profile")
    organization = relationship("Organization", back_populates="profiles")
    documents = relationship("ProfileDocument", back_populates="profile", cascade="all, delete-orphan")
    evidence = relationship("ProfileEvidence", back_populates="profile", cascade="all, delete-orphan")
    skills = relationship("Skill", back_populates="profile", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="profile", cascade="all, delete-orphan")
    research_interests = relationship("ResearchInterest", back_populates="profile", cascade="all, delete-orphan")
    publications = relationship("Publication", back_populates="profile", cascade="all, delete-orphan")
    achievements = relationship("Achievement", back_populates="profile", cascade="all, delete-orphan")
    education = relationship("Education", back_populates="profile", cascade="all, delete-orphan")
    experience = relationship("Experience", back_populates="profile", cascade="all, delete-orphan")
    preference = relationship("Preference", back_populates="profile", uselist=False, cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="profile", cascade="all, delete-orphan")


class ProfileDocument(Base):
    """Uploaded artifacts (Resume, CV, GitHub dumps, transcripts)."""
    __tablename__ = "profile_documents"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    document_type = Column(String(50), nullable=False)  # RESUME, CV, PORTFOLIO, TRANSCRIPT
    file_name = Column(String(255), nullable=False)
    file_url = Column(String(512), nullable=True)
    raw_text = Column(Text, nullable=True)
    parsed_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="documents")
    evidence_items = relationship("ProfileEvidence", back_populates="source_document")


class ProfileEvidence(Base):
    """Grounding evidence linking claims to source documents."""
    __tablename__ = "profile_evidence"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    claim_type = Column(String(50), index=True, nullable=False)  # SKILL, PROJECT, EDUCATION, PUBLICATION
    claim_text = Column(Text, nullable=False)
    source_document_id = Column(String(36), ForeignKey("profile_documents.id", ondelete="SET NULL"), nullable=True)
    source_excerpt = Column(Text, nullable=True)
    confidence = Column(Float, default=1.0, nullable=False)
    verified = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="evidence")
    source_document = relationship("ProfileDocument", back_populates="evidence_items")


class Skill(Base):
    """Normalized technical and research competencies."""
    __tablename__ = "skills"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(100), index=True, nullable=False)
    normalized_name = Column(String(100), index=True, nullable=False)
    category = Column(String(100), nullable=True)
    competency_level = Column(String(50), default="INTERMEDIATE", nullable=False)
    years_experience = Column(Float, nullable=True)
    evidence_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="skills")


class Project(Base):
    """Demonstrated portfolio projects."""
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    role = Column(String(100), nullable=True)
    tech_stack_json = Column(Text, nullable=True)
    repository_url = Column(String(512), nullable=True)
    live_url = Column(String(512), nullable=True)
    domain = Column(String(100), nullable=True)
    evidence_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="projects")


class ResearchInterest(Base):
    """Topics and academic domains of interest."""
    __tablename__ = "research_interests"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    topic = Column(String(255), index=True, nullable=False)
    subfield = Column(String(255), nullable=True)
    priority = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="research_interests")


class Publication(Base):
    """Academic papers, preprints, and conference publications."""
    __tablename__ = "publications"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(512), nullable=False)
    authors_json = Column(Text, nullable=True)
    venue = Column(String(255), nullable=True)
    publication_year = Column(Integer, nullable=True)
    doi_or_url = Column(String(512), nullable=True)
    abstract = Column(Text, nullable=True)
    verified = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="publications")


class Achievement(Base):
    """Awards, honors, and competitive rankings."""
    __tablename__ = "achievements"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(255), nullable=False)
    issuer = Column(String(255), nullable=True)
    issue_date = Column(DateTime, nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="achievements")


class Education(Base):
    """Academic degrees and enrollment history."""
    __tablename__ = "education"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    degree = Column(String(255), nullable=False)
    field_of_study = Column(String(255), nullable=True)
    institution = Column(String(255), nullable=False)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    gpa = Column(String(50), nullable=True)
    is_current = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="education")


class Experience(Base):
    """Professional, research, or teaching appointments."""
    __tablename__ = "experience"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(255), nullable=False)
    organization_name = Column(String(255), nullable=False)
    employment_type = Column(String(100), nullable=True)
    location = Column(String(255), nullable=True)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    is_current = Column(Boolean, default=False, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="experience")


class Preference(Base):
    """Candidate constraints, goals, and search parameters."""
    __tablename__ = "preferences"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    target_roles_json = Column(Text, nullable=True)
    preferred_locations_json = Column(Text, nullable=True)
    remote_preference = Column(String(50), default="ANY", nullable=False)
    min_funding = Column(Float, nullable=True)
    target_term = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    profile = relationship("Profile", back_populates="preference")


# ==============================================================================
# 3. OPPORTUNITY INTELLIGENCE SUBSYSTEM
# ==============================================================================

class Opportunity(Base):
    """Discovered research internships, attachments, and lab openings."""
    __tablename__ = "opportunities"

    # Retain Integer primary key for legacy compatibility with autocoldmailer
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    uuid = Column(String(36), unique=True, index=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    institution = Column(String(255), nullable=True, index=True)  # Legacy field
    institution_name = Column(String(255), nullable=True)
    department = Column(String(255), nullable=True)
    description = Column(Text, nullable=True)
    url = Column(String(512), nullable=True, index=True)
    deadline = Column(DateTime, nullable=True, index=True)
    eligibility_criteria_json = Column(Text, nullable=True)
    funding_info_json = Column(Text, nullable=True)
    research_area = Column(String(255), nullable=True, index=True)
    opportunity_type = Column(String(100), default="INTERNSHIP", index=True, nullable=False)
    status = Column(String(50), default="DISCOVERED", index=True, nullable=False)
    verification_status = Column(String(50), default="UNVERIFIED", index=True, nullable=False)
    freshness = Column(String(50), default="CURRENT", index=True, nullable=False)
    external_id = Column(String(255), nullable=True, index=True)
    location_text = Column(String(255), nullable=True)
    is_remote = Column(Boolean, default=False, nullable=False)
    confidence = Column(Float, default=1.0, nullable=False)
    raw_data_json = Column(Text, nullable=True)
    discovered_at = Column(DateTime, default=utc_now, index=True, nullable=False)
    last_seen_at = Column(DateTime, default=utc_now, index=True, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="opportunities")
    sources = relationship("OpportunitySource", back_populates="opportunity", cascade="all, delete-orphan")
    evidence = relationship("OpportunityEvidence", back_populates="opportunity", cascade="all, delete-orphan")
    contacts = relationship("Contact", back_populates="opportunity")
    requirements = relationship("Requirement", back_populates="opportunity", cascade="all, delete-orphan")
    funding_records = relationship("FundingInformation", back_populates="opportunity", cascade="all, delete-orphan")
    research_tasks = relationship("ResearchTask", back_populates="opportunity", cascade="all, delete-orphan")
    verification_tasks = relationship("VerificationTask", back_populates="opportunity", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="opportunity", cascade="all, delete-orphan")
    eligibility_checks = relationship("EligibilityCheck", back_populates="opportunity", cascade="all, delete-orphan")


class OpportunitySource(Base):
    """Web or portal origin tracking for discovered opportunities."""
    __tablename__ = "opportunity_sources"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    source_url = Column(String(512), nullable=False)
    source_title = Column(String(255), nullable=True)
    domain = Column(String(255), index=True, nullable=False)
    adapter_name = Column(String(100), nullable=True)
    content_hash = Column(String(64), nullable=True)
    http_status = Column(Integer, nullable=True)
    retrieved_at = Column(DateTime, default=utc_now, nullable=False)
    source_type = Column(String(100), nullable=False)  # FACULTY_PAGE, LAB_PORTAL, CAREER_SITE
    confidence = Column(Float, default=1.0, nullable=False)
    raw_excerpt = Column(Text, nullable=True)
    status = Column(String(50), default="ACTIVE", nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="sources")
    evidence_items = relationship("OpportunityEvidence", back_populates="source")


class OpportunityEvidence(Base):
    """Fact-level citation grounding attributes (deadline, funding, requirements)."""
    __tablename__ = "opportunity_evidence"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    source_id = Column(String(36), ForeignKey("opportunity_sources.id", ondelete="SET NULL"), nullable=True)
    attribute_name = Column(String(100), nullable=False)  # deadline, eligibility, funding
    raw_excerpt = Column(Text, nullable=False)
    confidence = Column(Float, default=1.0, nullable=False)
    retrieved_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="evidence")
    source = relationship("OpportunitySource", back_populates="evidence_items")


class Contact(Base):
    """Public faculty members, principal investigators, or recruiters."""
    __tablename__ = "contacts"

    # Retain Integer primary key for legacy compatibility
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    uuid = Column(String(36), unique=True, index=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(255), index=True, nullable=False)
    designation = Column(String(255), nullable=True)
    institution = Column(String(255), nullable=True)
    department = Column(String(255), nullable=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    email_source_url = Column(String(512), nullable=True)
    contact_type = Column(String(100), default="Professor")
    research_area = Column(String(255), nullable=True)
    verified = Column(Boolean, default=False, nullable=False)
    verification_timestamp = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="contacts")
    outreach_drafts = relationship("OutreachDraft", back_populates="contact")


class Requirement(Base):
    """Decomposed prerequisites for an opportunity."""
    __tablename__ = "requirements"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    requirement_type = Column(String(50), default="REQUIRED", nullable=False)  # REQUIRED, OPTIONAL
    skill_or_credential = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    importance_weight = Column(Float, default=1.0, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="requirements")


class FundingInformation(Base):
    """Structured stipend, grant, or financial coverage information."""
    __tablename__ = "funding_information"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    is_funded = Column(Boolean, default=False, nullable=False)
    funding_type = Column(String(100), default="STIPEND", nullable=False)  # STIPEND, TUITION, GRANT, UNPAID
    currency = Column(String(10), default="USD", nullable=False)
    amount_min = Column(Float, nullable=True)
    amount_max = Column(Float, nullable=True)
    source_url = Column(String(512), nullable=True)
    verified = Column(Boolean, default=False, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="funding_records")


# ==============================================================================
# 4. RESEARCH & VERIFICATION SUBSYSTEM
# ==============================================================================

class ResearchTask(Base):
    """Dossier prepared by Research Agent investigating a lab or opportunity."""
    __tablename__ = "research_tasks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    agent_execution_id = Column(String(36), index=True, nullable=False)
    status = Column(String(50), default="IN_PROGRESS", nullable=False)  # IN_PROGRESS, COMPLETED, FAILED
    findings_json = Column(Text, nullable=True)
    uncertainties_json = Column(Text, nullable=True)
    contradictions_json = Column(Text, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="research_tasks")


class VerificationTask(Base):
    """Verification audit on a specific claim (deadline, eligibility, funding)."""
    __tablename__ = "verification_tasks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    target_attribute = Column(String(100), nullable=False)
    verification_status = Column(String(50), index=True, nullable=False)  # VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, CONTRADICTED, EXPIRED
    evidence_url = Column(String(512), nullable=True)
    verification_notes = Column(Text, nullable=True)
    verified_at = Column(DateTime, default=utc_now, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    opportunity = relationship("Opportunity", back_populates="verification_tasks")


class EligibilityCheck(Base):
    """Strict evaluation of candidate eligibility against an opportunity."""
    __tablename__ = "eligibility_checks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    is_eligible = Column(Boolean, default=False, nullable=False)
    checks_detail_json = Column(Text, nullable=True)
    degree_match = Column(Boolean, default=True, nullable=False)
    year_match = Column(Boolean, default=True, nullable=False)
    citizenship_match = Column(Boolean, default=True, nullable=False)
    location_match = Column(Boolean, default=True, nullable=False)
    checked_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="eligibility_checks")
    opportunity = relationship("Opportunity", back_populates="eligibility_checks")


# ==============================================================================
# 5. MATCHING & ACTION PLANNING SUBSYSTEM
# ==============================================================================

class Match(Base):
    """Explainable multi-dimensional fit determination between user and opportunity."""
    __tablename__ = "matches"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), index=True, nullable=False)
    profile_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), index=True, nullable=True)
    overall_score = Column(Float, index=True, nullable=False)
    research_fit = Column(Float, default=0.0, nullable=False)
    skill_fit = Column(Float, default=0.0, nullable=False)
    eligibility_fit = Column(Float, default=0.0, nullable=False)
    location_fit = Column(Float, default=0.0, nullable=False)
    funding_fit = Column(Float, default=0.0, nullable=False)
    timing_fit = Column(Float, default=0.0, nullable=False)
    experience_fit = Column(Float, default=0.0, nullable=False)
    why_matched = Column(Text, nullable=False)
    why_not_matched = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="matches")
    profile = relationship("Profile", back_populates="matches")
    opportunity = relationship("Opportunity", back_populates="matches")
    evidence = relationship("MatchEvidence", back_populates="match", cascade="all, delete-orphan")
    gap_analysis = relationship("GapAnalysis", back_populates="match", uselist=False, cascade="all, delete-orphan")
    action_plans = relationship("ActionPlan", back_populates="match", cascade="all, delete-orphan")
    outreach_drafts = relationship("OutreachDraft", back_populates="match")


class MatchEvidence(Base):
    """Detailed justification grounding an individual score component."""
    __tablename__ = "match_evidence"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), index=True, nullable=False)
    dimension = Column(String(50), nullable=False)  # RESEARCH, SKILL, ELIGIBILITY
    claim = Column(Text, nullable=False)
    user_evidence_id = Column(String(36), ForeignKey("profile_evidence.id", ondelete="SET NULL"), nullable=True)
    opportunity_evidence_id = Column(String(36), ForeignKey("opportunity_evidence.id", ondelete="SET NULL"), nullable=True)
    score_weight = Column(Float, default=1.0, nullable=False)

    # Relationships
    match = relationship("Match", back_populates="evidence")


class GapAnalysis(Base):
    """Identifies missing skills, credentials, and actions to bridge gaps."""
    __tablename__ = "gap_analyses"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    user_has_json = Column(Text, nullable=False)
    user_missing_json = Column(Text, nullable=False)
    required_json = Column(Text, nullable=False)
    optional_json = Column(Text, nullable=False)
    actionable_recommendations_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    match = relationship("Match", back_populates="gap_analysis")


class ActionPlan(Base):
    """Actionable recommendations (APPLY, CONTACT_PI, PREPARE_PROJECT)."""
    __tablename__ = "action_plans"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    recommended_action = Column(String(100), nullable=False)  # APPLY, CONTACT_PI, PREPARE_PROJECT, WAIT
    priority = Column(String(50), default="MEDIUM", nullable=False)  # HIGH, MEDIUM, LOW
    reason = Column(Text, nullable=False)
    status = Column(String(50), default="PENDING", nullable=False)  # PENDING, IN_PROGRESS, COMPLETED, DISMISSED
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    match = relationship("Match", back_populates="action_plans")
    user = relationship("User", back_populates="action_plans")


# ==============================================================================
# 6. HUMAN-IN-THE-LOOP OUTREACH SUBSYSTEM
# ==============================================================================

class OutreachDraft(Base):
    """Pre-drafted correspondence requiring explicit human approval."""
    __tablename__ = "outreach_drafts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    match_id = Column(String(36), ForeignKey("matches.id", ondelete="SET NULL"), nullable=True, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True, index=True)
    recipient_email = Column(String(255), nullable=False)
    recipient_name = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    outreach_type = Column(String(100), default="PROFESSOR", nullable=False)  # PROFESSOR, PI, RECRUITER
    personalization_score = Column(Float, default=0.0, nullable=False)
    factuality_score = Column(Float, default=0.0, nullable=False)
    spam_risk_score = Column(Float, default=0.0, nullable=False)
    evidence_score = Column(Float, default=0.0, nullable=False)
    evidence_citations_json = Column(Text, nullable=True)
    status = Column(String(50), default="DRAFTED", index=True, nullable=False)  # DRAFTED, READY_FOR_REVIEW, APPROVED, REJECTED
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", back_populates="outreach_drafts")
    match = relationship("Match", back_populates="outreach_drafts")
    contact = relationship("Contact", back_populates="outreach_drafts")
    approval = relationship("OutreachApproval", back_populates="draft", uselist=False, cascade="all, delete-orphan")
    events = relationship("OutreachEvent", back_populates="draft", cascade="all, delete-orphan")
    followups = relationship("Followup", back_populates="draft", cascade="all, delete-orphan")


class OutreachApproval(Base):
    """Mandatory approval gate record. Automatic email sending is strictly prohibited."""
    __tablename__ = "outreach_approvals"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    draft_id = Column(String(36), ForeignKey("outreach_drafts.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    decision = Column(String(50), default="PENDING", index=True, nullable=False)  # PENDING, APPROVED, REJECTED, MODIFIED
    user_notes = Column(Text, nullable=True)
    decided_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    draft = relationship("OutreachDraft", back_populates="approval")


class OutreachEvent(Base):
    """Log of actions on a draft (generated, edited, approved, rejected)."""
    __tablename__ = "outreach_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    draft_id = Column(String(36), ForeignKey("outreach_drafts.id", ondelete="CASCADE"), index=True, nullable=False)
    event_type = Column(String(100), nullable=False)  # GENERATED, REVIEWED, APPROVED, REJECTED
    event_payload_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    draft = relationship("OutreachDraft", back_populates="events")


class Followup(Base):
    """Scheduled reminders and follow-up templates requiring approval."""
    __tablename__ = "followups"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    draft_id = Column(String(36), ForeignKey("outreach_drafts.id", ondelete="CASCADE"), index=True, nullable=False)
    followup_number = Column(Integer, default=1, nullable=False)
    delay_days = Column(Integer, default=5, nullable=False)
    scheduled_for = Column(DateTime, nullable=True)
    status = Column(String(50), default="SCHEDULED", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    draft = relationship("OutreachDraft", back_populates="followups")


class EmailQueue(Base):
    """Legacy draft queue table retained for existing scripts and routes."""
    __tablename__ = "email_queue"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    contact_id = Column(Integer, nullable=True)
    organization = Column(String(255), nullable=True)
    category = Column(String(255), nullable=True)
    email = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    attachment = Column(String(512), nullable=True)
    source_urls = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    scheduled_at = Column(DateTime, nullable=True)
    status = Column(String(50), default="DRAFTED", nullable=False)


# ==============================================================================
# 7. AGENT EXECUTION & TRACING SUBSYSTEM
# ==============================================================================

class AgentRun(Base):
    """Top-level record for an agent execution lifecycle."""
    __tablename__ = "agent_runs"

    id = Column(String(36), primary_key=True, default=generate_uuid)  # execution_id
    workflow_id = Column(String(36), index=True, nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    agent_name = Column(String(100), index=True, nullable=False)
    agent_version = Column(String(50), default="1.0.0", nullable=False)
    status = Column(String(50), default="QUEUED", index=True, nullable=False)  # QUEUED, PLANNING, RUNNING, COMPLETED, FAILED
    input_payload_json = Column(Text, nullable=True)
    output_payload_json = Column(Text, nullable=True)
    started_at = Column(DateTime, default=utc_now, nullable=False)
    completed_at = Column(DateTime, nullable=True)
    latency_ms = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", back_populates="agent_runs")
    steps = relationship("AgentStep", back_populates="agent_run", cascade="all, delete-orphan")
    events = relationship("AgentEvent", back_populates="agent_run", cascade="all, delete-orphan")
    outputs = relationship("AgentOutput", back_populates="agent_run", cascade="all, delete-orphan")
    errors = relationship("AgentError", back_populates="agent_run", cascade="all, delete-orphan")
    ai_usages = relationship("AIUsage", back_populates="agent_run")


class AgentStep(Base):
    """Sub-steps within an agent run."""
    __tablename__ = "agent_steps"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    agent_run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="CASCADE"), index=True, nullable=False)
    step_index = Column(Integer, nullable=False)
    step_name = Column(String(100), nullable=False)
    status = Column(String(50), default="RUNNING", nullable=False)
    input_state_json = Column(Text, nullable=True)
    output_state_json = Column(Text, nullable=True)
    started_at = Column(DateTime, default=utc_now, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    # Relationships
    agent_run = relationship("AgentRun", back_populates="steps")


class AgentEvent(Base):
    """Discrete state transition or metric event during execution."""
    __tablename__ = "agent_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    agent_run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="CASCADE"), index=True, nullable=False)
    event_name = Column(String(100), nullable=False)
    payload_json = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    agent_run = relationship("AgentRun", back_populates="events")


class AgentOutput(Base):
    """Validated structured output artifacts produced by an agent."""
    __tablename__ = "agent_outputs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    agent_run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="CASCADE"), index=True, nullable=False)
    output_schema_name = Column(String(100), nullable=False)
    output_data_json = Column(Text, nullable=False)
    is_valid = Column(Boolean, default=True, nullable=False)
    validation_errors_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    agent_run = relationship("AgentRun", back_populates="outputs")


class AgentError(Base):
    """Execution failures, exceptions, and retry histories."""
    __tablename__ = "agent_errors"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    agent_run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="CASCADE"), index=True, nullable=False)
    error_type = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    stack_trace = Column(Text, nullable=True)
    retry_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    agent_run = relationship("AgentRun", back_populates="errors")


# ==============================================================================
# 8. COST CONTROL & RESOURCE LIMITING SUBSYSTEM
# ==============================================================================

class AIUsage(Base):
    """Immutable ledger of every Bedrock/AI inference invocation."""
    __tablename__ = "ai_usage"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    agent_run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="SET NULL"), nullable=True, index=True)
    request_id = Column(String(64), index=True, nullable=False)
    model_id = Column(String(100), index=True, nullable=False)
    provider = Column(String(50), default="bedrock", nullable=False)
    tokens_in = Column(Integer, default=0, nullable=False)
    tokens_out = Column(Integer, default=0, nullable=False)
    estimated_cost_usd = Column(Float, default=0.0, nullable=False)
    execution_latency_ms = Column(Integer, default=0, nullable=False)
    cost_mode = Column(String(30), default="FREE_TIER", nullable=True)
    task = Column(String(50), nullable=True)
    capability = Column(String(50), nullable=True)
    status = Column(String(30), default="SUCCESS", nullable=True)
    fallback_used = Column(Boolean, default=False, nullable=True)
    validation_result = Column(String(50), nullable=True)
    error_message = Column(Text, nullable=True)
    data_destination = Column(String(100), default="external_cloud", nullable=True)
    data_leaves_machine = Column(Boolean, default=True, nullable=True)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="ai_usages")
    agent_run = relationship("AgentRun", back_populates="ai_usages")


class Budget(Base):
    """Spending limits and circuit-breaker kill switch."""
    __tablename__ = "budgets"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, unique=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    max_daily_cost_usd = Column(Float, default=10.0, nullable=False)
    max_monthly_cost_usd = Column(Float, default=100.0, nullable=False)
    current_daily_spend_usd = Column(Float, default=0.0, nullable=False)
    current_monthly_spend_usd = Column(Float, default=0.0, nullable=False)
    is_throttled = Column(Boolean, default=False, nullable=False)
    kill_switch_active = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="budgets")


# ==============================================================================
# 9. EXTERNAL INTEGRATION TELEMETRY & TRANSACTIONAL AUDIT (V13.0)
# ==============================================================================

class IntegrationUsage(Base):
    """Execution telemetry and credit tracking for external intelligence services."""
    __tablename__ = "integration_usage"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    provider = Column(String(50), nullable=False, index=True)
    service_category = Column(String(50), nullable=False, index=True)
    operation = Column(String(100), nullable=False)
    units = Column(Integer, default=1, nullable=False)
    latency_ms = Column(Integer, default=0, nullable=False)
    status_code = Column(Integer, default=200, nullable=False)
    cost_estimate_usd = Column(Float, default=0.0, nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)


class EmailDeliveryEvent(Base):
    """Audit ledger for transactional email dispatches and secondary failovers."""
    __tablename__ = "email_delivery_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    execution_id = Column(String(64), index=True, nullable=False)
    provider = Column(String(50), nullable=False, index=True)
    message_id = Column(String(100), nullable=True)
    recipient = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    status = Column(String(50), default="SENT", nullable=False)
    latency_ms = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)


# ==============================================================================
# 10. AUTHENTICATION SESSION REFRESH SUBSYSTEM (V16.0)
# ==============================================================================

class RefreshToken(Base):
    """Cryptographic refresh tokens with rotation and family-based replay protection."""
    __tablename__ = "refresh_tokens"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    family_id = Column(String(36), nullable=False, index=True)
    is_revoked = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)

    # Relationships
    user = relationship("User", backref="refresh_tokens")


# ==============================================================================
# 11. REAL-WORLD APPLICATION OUTCOME TRACKING (V16.0)
# ==============================================================================

class ApplicationOutcome(Base):
    """User-recorded application milestones and real-world outcomes."""
    __tablename__ = "application_outcomes"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="SET NULL"), nullable=True, index=True)
    outcome_status = Column(String(50), nullable=False)  # APPLIED, INTERVIEW, OFFER, REJECTED, NO_REPLY
    organization_name = Column(String(255), nullable=True)
    role_title = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    applied_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, index=True, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    user = relationship("User", backref="application_outcomes")
    opportunity = relationship("Opportunity", backref="outcomes")

