"""
TAYO Pydantic Schemas v3.0

Provides high-fidelity, validated schemas for:
- Legacy Contacts, Opportunities, and EmailQueue
- Tenancy (Users, Organizations, Memberships, AuditLogs)
- Profile Intelligence (Profiles, Skills, Projects, Evidence)
- Opportunity Intelligence & Fact Grounding (Sources, Evidence, Requirements, Funding)
- Matching & Decision (Matches, GapAnalyses, ActionPlans)
- Human-in-the-Loop Outreach (Drafts, Approvals)
- Agent Execution Runtime & Tracing (AgentRuns, AgentSteps)
- Cost & Usage Tracking (AIUsage, Budgets)
- System Diagnostics & Health
"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

# ==============================================================================
# BASE SCHEMA CONFIGURATION
# ==============================================================================

class TAYOBaseSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ==============================================================================
# LEGACY SCHEMAS (BACKWARD COMPATIBLE)
# ==============================================================================

class ContactBase(TAYOBaseSchema):
    name: str
    designation: str | None = None
    institution: str | None = None
    department: str | None = None
    email: str
    email_source_url: str | None = None
    contact_type: str | None = "Professor"
    research_area: str | None = None


class ContactCreate(ContactBase):
    pass


class Contact(ContactBase):
    id: int
    verified: bool = False
    verification_timestamp: datetime | None = None
    created_at: datetime | None = None


class OpportunityBase(TAYOBaseSchema):
    title: str
    institution: str | None = None
    description: str | None = None
    url: str | None = None


class OpportunityCreate(OpportunityBase):
    department: str | None = None
    deadline: datetime | None = None
    research_area: str | None = None
    opportunity_type: str | None = "INTERNSHIP"


class Opportunity(OpportunityBase):
    id: int
    uuid: str | None = None
    discovered_at: datetime
    status: str | None = "DISCOVERED"


class EmailQueueBase(TAYOBaseSchema):
    contact_id: int | None = None
    organization: str | None = None
    category: str | None = None
    email: str
    subject: str
    body: str
    attachment: str | None = None
    source_urls: str | None = None
    scheduled_at: datetime | None = None
    status: str = "DRAFTED"


class EmailQueueCreate(EmailQueueBase):
    pass


class EmailQueue(EmailQueueBase):
    id: int
    created_at: datetime


# ==============================================================================
# TENANCY & IDENTITY SCHEMAS
# ==============================================================================

class UserBase(TAYOBaseSchema):
    email: str
    full_name: str
    role: str = "MEMBER"


class UserCreate(UserBase):
    password: str | None = None


class UserResponse(UserBase):
    id: str
    is_active: bool
    is_verified: bool
    created_at: datetime


class LoginRequest(TAYOBaseSchema):
    email: str
    password: str


class AuthTokenResponse(TAYOBaseSchema):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int = 3600
    user: UserResponse
    organization_id: str | None = None


class RefreshTokenRequest(TAYOBaseSchema):
    refresh_token: str


class LogoutRequest(TAYOBaseSchema):
    refresh_token: str | None = None


class OrganizationBase(TAYOBaseSchema):
    name: str
    slug: str
    billing_tier: str = "FREE"


class OrganizationCreate(OrganizationBase):
    max_users: int = 5


class OrganizationResponse(OrganizationBase):
    id: str
    max_users: int
    created_at: datetime


class AuditLogResponse(TAYOBaseSchema):
    id: str
    organization_id: str | None = None
    user_id: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    payload_json: str | None = None
    created_at: datetime


# ==============================================================================
# PROFILE INTELLIGENCE SCHEMAS
# ==============================================================================

class SkillBase(TAYOBaseSchema):
    name: str
    normalized_name: str
    category: str | None = None
    competency_level: str = "INTERMEDIATE"
    years_experience: float | None = None
    evidence_summary: str | None = None


class SkillCreate(SkillBase):
    pass


class SkillResponse(SkillBase):
    id: str
    profile_id: str
    created_at: datetime


class ProjectBase(TAYOBaseSchema):
    name: str
    description: str | None = None
    role: str | None = None
    tech_stack_json: str | None = None
    repository_url: str | None = None
    live_url: str | None = None
    domain: str | None = None
    evidence_summary: str | None = None


class ProjectCreate(ProjectBase):
    pass


class ProjectResponse(ProjectBase):
    id: str
    profile_id: str
    created_at: datetime


class ProfileEvidenceResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    claim_type: str
    claim_text: str
    source_document_id: str | None = None
    source_excerpt: str | None = None
    confidence: float
    verified: bool
    created_at: datetime


class EducationResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    degree: str
    field_of_study: str | None = None
    institution: str
    start_date: datetime | None = None
    end_date: datetime | None = None
    gpa: str | None = None
    is_current: bool = False
    created_at: datetime


class ExperienceResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    title: str
    organization_name: str
    employment_type: str | None = None
    location: str | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None
    is_current: bool = False
    description: str | None = None
    created_at: datetime


class ResearchInterestResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    topic: str
    subfield: str | None = None
    priority: int = 1
    created_at: datetime


class PublicationResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    title: str
    authors_json: str | None = None
    venue: str | None = None
    publication_year: int | None = None
    doi_or_url: str | None = None
    abstract: str | None = None
    verified: bool = False
    created_at: datetime


class AchievementResponse(TAYOBaseSchema):
    id: str
    profile_id: str
    title: str
    issuer: str | None = None
    issue_date: datetime | None = None
    description: str | None = None
    created_at: datetime


class ProfileResponse(TAYOBaseSchema):
    id: str
    user_id: str
    headline: str | None = None
    summary: str | None = None
    canonical_version: int
    is_complete: bool
    created_at: datetime
    skills: list[SkillResponse] = []
    projects: list[ProjectResponse] = []
    education: list[EducationResponse] = []
    experience: list[ExperienceResponse] = []
    research_interests: list[ResearchInterestResponse] = []
    publications: list[PublicationResponse] = []
    achievements: list[AchievementResponse] = []
    evidence: list[ProfileEvidenceResponse] = []


class ProfileQualityReportSchema(TAYOBaseSchema):
    overall_quality: float
    completeness_score: float
    evidence_score: float
    technical_depth_score: float
    research_clarity_score: float
    strengths: list[str] = []
    gaps: list[str] = []
    recommendations: list[str] = []
    evaluation_metadata: dict[str, Any] = {}


# ==============================================================================
# OPPORTUNITY INTELLIGENCE & FACT GROUNDING
# ==============================================================================

class OpportunitySourceResponse(TAYOBaseSchema):
    id: str
    opportunity_id: int
    source_url: str
    source_title: str | None = None
    domain: str
    adapter_name: str | None = None
    content_hash: str | None = None
    http_status: int | None = None
    retrieved_at: datetime
    source_type: str
    confidence: float
    raw_excerpt: str | None = None
    status: str


class OpportunityEvidenceResponse(TAYOBaseSchema):
    id: str
    opportunity_id: int
    source_id: str | None = None
    attribute_name: str
    raw_excerpt: str
    confidence: float
    retrieved_at: datetime


class RequirementResponse(TAYOBaseSchema):
    id: str
    opportunity_id: int
    requirement_type: str
    skill_or_credential: str
    description: str | None = None
    importance_weight: float


class FundingInformationResponse(TAYOBaseSchema):
    id: str
    opportunity_id: int
    is_funded: bool
    funding_type: str
    currency: str
    amount_min: float | None = None
    amount_max: float | None = None
    source_url: str | None = None
    verified: bool


class OpportunityListItem(TAYOBaseSchema):
    id: int
    uuid: str
    title: str
    institution: str | None = None
    institution_name: str | None = None
    department: str | None = None
    opportunity_type: str
    status: str
    verification_status: str
    freshness: str
    deadline: datetime | None = None
    research_area: str | None = None
    location_text: str | None = None
    is_remote: bool = False
    url: str | None = None
    discovered_at: datetime
    last_seen_at: datetime


class OpportunityListResponse(TAYOBaseSchema):
    total: int
    page: int
    page_size: int
    opportunities: list[OpportunityListItem] = []


class OpportunitySearchResponse(TAYOBaseSchema):
    query: str
    total: int
    results: list[OpportunityListItem] = []


class OpportunityDetailedResponse(TAYOBaseSchema):
    id: int
    uuid: str
    title: str
    institution: str | None = None
    institution_name: str | None = None
    department: str | None = None
    description: str | None = None
    url: str | None = None
    deadline: datetime | None = None
    research_area: str | None = None
    opportunity_type: str
    status: str
    verification_status: str
    freshness: str
    external_id: str | None = None
    location_text: str | None = None
    is_remote: bool = False
    confidence: float = 1.0
    discovered_at: datetime
    last_seen_at: datetime
    updated_at: datetime
    sources: list[OpportunitySourceResponse] = []
    evidence: list[OpportunityEvidenceResponse] = []
    requirements: list[RequirementResponse] = []
    funding_records: list[FundingInformationResponse] = []


# ==============================================================================
# MATCHING & ACTION PLANNING SCHEMAS
# ==============================================================================

class MatchResponse(TAYOBaseSchema):
    id: str
    user_id: str
    opportunity_id: int
    overall_score: float
    research_fit: float
    skill_fit: float
    eligibility_fit: float
    location_fit: float
    funding_fit: float
    timing_fit: float
    experience_fit: float
    why_matched: str
    why_not_matched: str
    created_at: datetime


class GapAnalysisResponse(TAYOBaseSchema):
    id: str
    match_id: str
    user_has_json: str
    user_missing_json: str
    required_json: str
    optional_json: str
    actionable_recommendations_json: str
    created_at: datetime


class ActionPlanResponse(TAYOBaseSchema):
    id: str
    match_id: str
    user_id: str
    recommended_action: str
    priority: str
    reason: str
    status: str
    created_at: datetime


# ==============================================================================
# HUMAN-IN-THE-LOOP OUTREACH SCHEMAS
# ==============================================================================

class OutreachDraftCreate(TAYOBaseSchema):
    user_id: str
    match_id: str | None = None
    contact_id: int | None = None
    recipient_email: str
    recipient_name: str
    subject: str
    body: str
    outreach_type: str = "PROFESSOR"
    personalization_score: float = 0.0
    factuality_score: float = 0.0
    spam_risk_score: float = 0.0
    evidence_score: float = 0.0
    evidence_citations_json: str | None = None


class OutreachDraftResponse(TAYOBaseSchema):
    id: str
    user_id: str
    match_id: str | None = None
    contact_id: int | None = None
    recipient_email: str
    recipient_name: str
    subject: str
    body: str
    outreach_type: str
    personalization_score: float
    factuality_score: float
    spam_risk_score: float
    evidence_score: float
    evidence_citations_json: str | None = None
    status: str
    created_at: datetime


class OutreachApprovalRequest(TAYOBaseSchema):
    decision: str = Field(..., description="APPROVED, REJECTED, or MODIFIED")
    user_notes: str | None = None


class OutreachApprovalResponse(TAYOBaseSchema):
    id: str
    draft_id: str
    user_id: str
    decision: str
    user_notes: str | None = None
    decided_at: datetime | None = None
    created_at: datetime


# ==============================================================================
# AGENT EXECUTION & TRACING SCHEMAS
# ==============================================================================

class AgentRunCreate(TAYOBaseSchema):
    workflow_id: str
    organization_id: str | None = None
    user_id: str | None = None
    agent_name: str
    agent_version: str = "1.0.0"
    input_payload_json: str | None = None


class AgentRunResponse(TAYOBaseSchema):
    id: str  # execution_id
    workflow_id: str
    organization_id: str | None = None
    user_id: str | None = None
    agent_name: str
    agent_version: str
    status: str
    input_payload_json: str | None = None
    output_payload_json: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
    latency_ms: int | None = None
    error_message: str | None = None


class AgentStatusInfo(TAYOBaseSchema):
    name: str
    role: str
    status: str
    capabilities: list[str]
    model_requirement: str


class AgentHierarchyStatusResponse(TAYOBaseSchema):
    orchestrator_status: str
    active_runs_count: int
    registered_agents: list[AgentStatusInfo]
    system_time: datetime


# ==============================================================================
# COST TRACKING & RESOURCE USAGE SCHEMAS
# ==============================================================================

class AIUsageCreate(TAYOBaseSchema):
    organization_id: str | None = None
    user_id: str | None = None
    agent_run_id: str | None = None
    request_id: str
    model_id: str
    provider: str = "bedrock"
    tokens_in: int
    tokens_out: int
    estimated_cost_usd: float
    execution_latency_ms: int


class AIUsageResponse(AIUsageCreate):
    id: str
    created_at: datetime


class BudgetResponse(TAYOBaseSchema):
    id: str
    organization_id: str | None = None
    user_id: str | None = None
    max_daily_cost_usd: float
    max_monthly_cost_usd: float
    current_daily_spend_usd: float
    current_monthly_spend_usd: float
    is_throttled: bool
    kill_switch_active: bool
    updated_at: datetime


class UsageStatusResponse(TAYOBaseSchema):
    daily_spend_usd: float
    monthly_spend_usd: float
    max_daily_cost_usd: float
    max_monthly_cost_usd: float
    is_throttled: bool
    kill_switch_active: bool
    total_tokens_consumed_today: int
    total_inference_requests_today: int
    active_provider: str


# ==============================================================================
# SYSTEM HEALTH & OBSERVABILITY SCHEMAS
# ==============================================================================

class HealthCheckResponse(TAYOBaseSchema):
    status: str
    timestamp: datetime
    version: str = "3.0.0"
    services: dict[str, Any]


# ==============================================================================
# OUTCOME TRACKING SCHEMAS (V16.0)
# ==============================================================================

class ApplicationOutcomeCreate(TAYOBaseSchema):
    opportunity_id: int | None = None
    outcome_status: str  # APPLIED, INTERVIEW, OFFER, REJECTED, NO_REPLY
    organization_name: str | None = None
    role_title: str | None = None
    notes: str | None = None
    applied_at: datetime | None = None


class ApplicationOutcomeResponse(TAYOBaseSchema):
    id: str
    user_id: str
    opportunity_id: int | None = None
    outcome_status: str
    organization_name: str | None = None
    role_title: str | None = None
    notes: str | None = None
    applied_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
