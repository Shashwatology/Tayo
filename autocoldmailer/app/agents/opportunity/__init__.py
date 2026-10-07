"""
TAYO Opportunity Intelligence Subsystem
"""

from .classifiers import OpportunityClassifier
from .deduplication import OpportunityDeduplicator, normalize_text_key, normalize_url
from .discovery import DiscoveryManagerAgent
from .manager import OpportunityManager
from .schemas import (
    CandidateEvidence,
    CandidateFunding,
    CandidateRequirement,
    ClassificationResult,
    DiscoveryRunSummary,
    DiscoveryTriggerRequest,
    OpportunityCandidate,
    OpportunityFilterParams,
)

__all__ = [
    "OpportunityManager",
    "DiscoveryManagerAgent",
    "OpportunityClassifier",
    "OpportunityDeduplicator",
    "normalize_url",
    "normalize_text_key",
    "OpportunityCandidate",
    "CandidateEvidence",
    "CandidateFunding",
    "CandidateRequirement",
    "ClassificationResult",
    "DiscoveryRunSummary",
    "DiscoveryTriggerRequest",
    "OpportunityFilterParams",
]
