"""
TAYO Profile Intelligence Extraction Schemas
Structured schemas for AI generation, parsing, fact grounding, and quality scoring.
"""

from typing import Any

from pydantic import BaseModel, Field


class EducationExtract(BaseModel):
    degree: str
    field_of_study: str | None = None
    institution: str
    start_date: str | None = None
    end_date: str | None = None
    gpa: str | None = None
    is_current: bool = False


class ExperienceExtract(BaseModel):
    title: str
    organization_name: str
    employment_type: str | None = "Full-time"
    location: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    is_current: bool = False
    description: str | None = None
    technologies: list[str] = Field(default_factory=list)


class SkillExtract(BaseModel):
    name: str
    normalized_name: str
    category: str | None = "Technical"
    competency_level: str = "INTERMEDIATE"  # BEGINNER, INTERMEDIATE, ADVANCED, EXPERT
    years_experience: float | None = None
    evidence_excerpt: str | None = None
    confidence: float = 1.0


class ProjectExtract(BaseModel):
    name: str
    description: str | None = None
    role: str | None = None
    technologies: list[str] = Field(default_factory=list)
    repository_url: str | None = None
    live_url: str | None = None
    domain: str | None = None
    evidence_excerpt: str | None = None
    outcomes: str | None = None


class ResearchInterestExtract(BaseModel):
    topic: str
    subfield: str | None = None
    priority: int = 1
    evidence_excerpt: str | None = None


class PublicationExtract(BaseModel):
    title: str
    authors: list[str] = Field(default_factory=list)
    venue: str | None = None
    publication_year: int | None = None
    doi_or_url: str | None = None
    abstract: str | None = None
    is_peer_reviewed: bool = False


class AchievementExtract(BaseModel):
    title: str
    issuer: str | None = None
    date: str | None = None
    description: str | None = None


class EvidenceExtract(BaseModel):
    claim_type: str  # SKILL, PROJECT, EDUCATION, EXPERIENCE, PUBLICATION, RESEARCH
    claim_text: str
    source_excerpt: str
    confidence: float = 1.0
    source_page: int | None = None


class ParsedProfileOutput(BaseModel):
    """Complete canonical profile structured output extracted from candidate documents."""
    headline: str | None = None
    summary: str | None = None
    personal_info: dict[str, str | None] = Field(default_factory=dict)
    education: list[EducationExtract] = Field(default_factory=list)
    experience: list[ExperienceExtract] = Field(default_factory=list)
    skills: list[SkillExtract] = Field(default_factory=list)
    projects: list[ProjectExtract] = Field(default_factory=list)
    research_interests: list[ResearchInterestExtract] = Field(default_factory=list)
    publications: list[PublicationExtract] = Field(default_factory=list)
    achievements: list[AchievementExtract] = Field(default_factory=list)
    evidence_items: list[EvidenceExtract] = Field(default_factory=list)


class ProfileQualityReport(BaseModel):
    """Explainable multidimensional quality evaluation of an applicant's profile."""
    overall_quality: float = Field(..., ge=0.0, le=1.0)
    completeness_score: float = Field(..., ge=0.0, le=1.0)
    evidence_score: float = Field(..., ge=0.0, le=1.0)
    technical_depth_score: float = Field(..., ge=0.0, le=1.0)
    research_clarity_score: float = Field(..., ge=0.0, le=1.0)
    strengths: list[str] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    evaluation_metadata: dict[str, Any] = Field(default_factory=dict)
