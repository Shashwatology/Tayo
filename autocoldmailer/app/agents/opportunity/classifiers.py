"""
TAYO Opportunity Classifier
Implements two-tier classification:
Stage 1: Deterministic rules and domain heuristics (zero AI token cost).
Stage 2: Centralized AI Gateway fallback via AIRouter for ambiguous candidates.
"""

import logging
import re

from ...ai.cost_tracker import cost_tracker
from ...ai.routing import AIRouter
from .schemas import ClassificationResult, OpportunityCandidate

logger = logging.getLogger("tayo.agents.opportunity.classifier")

VALID_CATEGORIES = [
    "RESEARCH_INTERNSHIP",
    "RESEARCH_ASSISTANT",
    "INTERNSHIP",
    "FELLOWSHIP",
    "SCHOLARSHIP",
    "HACKATHON",
    "OPEN_SOURCE",
    "CONFERENCE",
    "COMPETITION",
    "STUDENT_PROGRAM",
    "GRANT",
    "OTHER",
    "UNKNOWN",
]

# Rule patterns prioritized by specificity
RULE_PATTERNS: list[tuple[str, list[re.Pattern]]] = [
    (
        "RESEARCH_ASSISTANT",
        [
            re.compile(r"\b(?:research assistant|graduate research assistant|undergraduate research assistant|postdoctoral researcher|postdoc|visiting scholar)\b", re.I),
        ],
    ),
    (
        "FELLOWSHIP",
        [
            re.compile(r"\b(?:fellowship|predoctoral fellow|postdoctoral fellow|visiting fellow|reu site|research experiences for undergraduates)\b", re.I),
        ],
    ),
    (
        "RESEARCH_INTERNSHIP",
        [
            re.compile(r"\b(?:research intern|research internship|summer research|visiting student|lab intern|visiting researcher intern)\b", re.I),
        ],
    ),
    (
        "SCHOLARSHIP",
        [
            re.compile(r"\b(?:scholarship|merit award|tuition award|travel stipend|travel award)\b", re.I),
        ],
    ),
    (
        "HACKATHON",
        [
            re.compile(r"\b(?:hackathon|datathon|codefest|makeathon)\b", re.I),
        ],
    ),
    (
        "OPEN_SOURCE",
        [
            re.compile(r"\b(?:open source|google summer of code|gsoc|outreachy|lfx mentorship)\b", re.I),
        ],
    ),
    (
        "CONFERENCE",
        [
            re.compile(r"\b(?:conference|symposium|workshop paper|call for papers|doctoral consortium)\b", re.I),
        ],
    ),
    (
        "INTERNSHIP",
        [
            re.compile(r"\b(?:software engineering intern|swe intern|ml intern|data science intern|summer intern|analyst intern|internship)\b", re.I),
        ],
    ),
    (
        "GRANT",
        [
            re.compile(r"\b(?:research grant|seed grant|travel grant|project grant|fellowship grant)\b", re.I),
        ],
    ),
    (
        "STUDENT_PROGRAM",
        [
            re.compile(r"\b(?:summer program|mentorship program|student program|immersion program)\b", re.I),
        ],
    ),
]


class OpportunityClassifier:
    """Classifies opportunities into canonical categories with evidence citations."""

    def __init__(self, ai_router: AIRouter | None = None):
        self.ai_router = ai_router or AIRouter()

    def classify_deterministic(self, title: str, description: str = "") -> ClassificationResult | None:
        """
        Stage 1: Fast deterministic heuristic matching against title and description.
        Returns ClassificationResult if strong match, or None if ambiguous.
        """
        text = f"{title} {description}".strip()

        # Check title first (highest precision)
        for category, patterns in RULE_PATTERNS:
            for pattern in patterns:
                match = pattern.search(title)
                if match:
                    return ClassificationResult(
                        category=category,
                        confidence=0.95,
                        reasoning=f"Matched keyword pattern '{match.group(0)}' in title",
                        evidence_excerpt=match.group(0),
                    )

        # Check description next
        for category, patterns in RULE_PATTERNS:
            for pattern in patterns:
                match = pattern.search(text)
                if match:
                    return ClassificationResult(
                        category=category,
                        confidence=0.85,
                        reasoning=f"Matched keyword pattern '{match.group(0)}' in listing text",
                        evidence_excerpt=match.group(0),
                    )

        return None

    async def classify(self, candidate: OpportunityCandidate) -> ClassificationResult:
        """
        Orchestrates classification:
        1. Attempt zero-cost deterministic rule matching.
        2. If ambiguous, invoke AIRouter using structured generation with budget checks.
        3. Fallback to UNKNOWN if AI is throttled or fails.
        """
        # 1. Deterministic heuristic check
        rule_result = self.classify_deterministic(candidate.title, candidate.description or "")
        if rule_result:
            return rule_result

        # 2. AI Fallback via Centralized Gateway
        from ...ai.exceptions import BudgetExceededError, KillSwitchActiveError
        from ...ai.schemas import GenerationRequest, PromptMessage

        if cost_tracker.is_kill_switch_active:
            logger.warning(f"AI classification bypassed due to kill switch for '{candidate.title}'")
            return ClassificationResult(
                category="UNKNOWN",
                confidence=0.5,
                reasoning="Ambiguous opportunity text and AI kill switch active",
                evidence_excerpt=None,
            )

        prompt = (
            f"Classify the following opportunity into exactly one of: {', '.join(VALID_CATEGORIES)}.\n\n"
            f"Title: {candidate.title}\n"
            f"Organization: {candidate.organization}\n"
            f"Description: {candidate.description[:800] if candidate.description else 'N/A'}\n"
            f"Source Type: {candidate.source_type}\n\n"
            f"Requirements:\n"
            f"- Return category, confidence (0.0 to 1.0), reasoning, and evidence_excerpt verbatim from text.\n"
            f"- Never invent facts not in the provided text.\n"
            f"- If truly uncertain, return category 'UNKNOWN'."
        )

        try:
            req = GenerationRequest(
                messages=[PromptMessage(role="user", content=prompt)],
                temperature=0.0,
                max_tokens=500,
            )
            structured_res = await self.ai_router.generate_structured(
                request=req,
                response_model=ClassificationResult,
                task_type=AIRouter.TASK_CLASSIFICATION,
            )
            ai_result = structured_res.parsed
            if ai_result.category not in VALID_CATEGORIES:
                ai_result.category = "UNKNOWN"
            return ai_result
        except (KillSwitchActiveError, BudgetExceededError) as cost_err:
            logger.warning(f"Cost control blocked AI classification for '{candidate.title}': {cost_err}")
            return ClassificationResult(
                category="UNKNOWN",
                confidence=0.4,
                reasoning=f"Classification throttled by cost controls: {cost_err}",
                evidence_excerpt=None,
            )
        except Exception as e:
            logger.warning(f"AI classification failed for '{candidate.title}': {e}. Falling back to UNKNOWN.")
            return ClassificationResult(
                category="UNKNOWN",
                confidence=0.3,
                reasoning=f"Classification failed with error: {e}",
                evidence_excerpt=None,
            )
