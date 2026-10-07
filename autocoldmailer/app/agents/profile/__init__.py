"""
TAYO Profile Intelligence Subsystem
Provides multi-format document ingestion, semantic parsing, project understanding,
grounded skill extraction, research profiling, and explainable quality scoring.
"""

from .manager import ProfileManager
from .parser import DocumentParser, DocumentParseResult
from .schemas import (
    AchievementExtract,
    EducationExtract,
    EvidenceExtract,
    ExperienceExtract,
    ParsedProfileOutput,
    ProfileQualityReport,
    ProjectExtract,
    PublicationExtract,
    ResearchInterestExtract,
    SkillExtract,
)

__all__ = [
    "DocumentParser",
    "DocumentParseResult",
    "ParsedProfileOutput",
    "ProfileQualityReport",
    "SkillExtract",
    "ProjectExtract",
    "EducationExtract",
    "ExperienceExtract",
    "ResearchInterestExtract",
    "PublicationExtract",
    "AchievementExtract",
    "EvidenceExtract",
    "ProfileManager",
]
