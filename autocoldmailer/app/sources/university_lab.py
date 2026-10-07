"""
TAYO University Lab Research Source Adapter
Extracts research internships, lab visitor attachments, and open assistant positions
from official university laboratory portals with fact grounding and citation provenance.
"""

import logging
import re
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from ..agents.opportunity.schemas import (
    CandidateEvidence,
    CandidateFunding,
    CandidateRequirement,
    OpportunityCandidate,
)
from .base import SourceAdapter, SourceResult

logger = logging.getLogger("tayo.sources.university_lab")


class UniversityLabAdapter(SourceAdapter):
    """Adapter for official university research laboratories and AI institute opening portals."""

    def __init__(
        self,
        name: str = "Stanford AI Lab Openings",
        domain: str = "ai.stanford.edu",
        base_url: str = "https://ai.stanford.edu/",
        institution: str = "Stanford University",
        department: str = "Department of Computer Science",
    ):
        super().__init__(
            name=name,
            domain=domain,
            source_type="LAB_PORTAL",
            base_url=base_url,
            timeout_seconds=15.0,
            rate_limit_delay_seconds=0.5,
        )
        self.institution = institution
        self.department = department

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        """
        Parses lab opening listings with evidence grounding.
        Extracts title, research area, eligibility, deadline, and funding when present.
        """
        if not result.content_text:
            return []

        soup = BeautifulSoup(result.content_text, "html.parser")
        candidates: list[OpportunityCandidate] = []

        # Find opening containers (cards, articles, or listings)
        items: list[Any] = list(soup.find_all(class_=re.compile(r"(opening|position|opportunity|job-item|listing|research-item)", re.I)))
        if not items:
            # Fallback to article tags or semantic section cards, or divs with headings
            items = list(soup.find_all(["article", "section"]))
            if not items:
                items = [d for d in soup.find_all("div") if d.find(["h2", "h3", "h4"])]
        for idx, item in enumerate(items):
            # Extract title
            title_elem = item.find(["h2", "h3", "h4", "strong"])
            if not title_elem:
                continue
            title = title_elem.get_text(strip=True)
            if len(title) < 5 or title.lower().strip() in ("filter", "search", "search openings", "navigation", "menu"):
                continue

            # Extract link / application URL
            link_elem = item.find("a", href=True)
            application_url = None
            if link_elem:
                raw_href = link_elem["href"]
                href_str = raw_href[0] if isinstance(raw_href, list) else str(raw_href)
                application_url = urljoin(result.final_url, href_str)

            # Extract description / summary
            desc_elem = item.find(["p", "div", "span"], class_=re.compile(r"(desc|summary|details|body)", re.I))
            description = desc_elem.get_text(strip=True) if desc_elem else item.get_text(separator=" ", strip=True)

            # Fact grounding collections
            evidence: list[CandidateEvidence] = []
            requirements: list[CandidateRequirement] = []
            eligibility_list: list[str] = []

            # 1. Title provenance
            evidence.append(
                CandidateEvidence(
                    attribute_name="title",
                    raw_excerpt=title,
                    confidence=1.0,
                )
            )

            # 2. Extract Deadline if present in text
            deadline_dt = None
            deadline_match = re.search(
                r"(?:deadline|apply by|applications close|closing date)[:\s]+([A-Za-z]+ \d{1,2},? \d{4}|\d{4}-\d{2}-\d{2})",
                item.get_text(separator=" ", strip=True),
                re.IGNORECASE,
            )
            if deadline_match:
                deadline_str = deadline_match.group(1)
                for fmt in ("%B %d, %Y", "%B %d %Y", "%Y-%m-%d"):
                    try:
                        clean_date = deadline_str.replace(",", "")
                        deadline_dt = datetime.strptime(clean_date, fmt.replace(",", "")).replace(tzinfo=UTC)
                        break
                    except ValueError:
                        continue
                evidence.append(
                    CandidateEvidence(
                        attribute_name="deadline",
                        raw_excerpt=deadline_match.group(0),
                        confidence=0.95,
                    )
                )

            # 3. Extract Funding details
            funding_obj = None
            funding_match = re.search(
                r"(?:stipend|salary|funded|compensation|hourly|allowance)[:\s]+([^.\n;]+(?:month|hour|year|summer|\$|€|£)[^.\n;]*)",
                item.get_text(separator=" ", strip=True),
                re.IGNORECASE,
            )
            if funding_match:
                funding_text = funding_match.group(0).strip()
                funding_obj = CandidateFunding(
                    is_funded=True,
                    funding_type="STIPEND",
                    source_url=result.final_url,
                    raw_excerpt=funding_text,
                )
                # Attempt to extract dollar/numeric amount
                amt_match = re.search(r"[\$€£](\d[\d,]*(?:\.\d{2})?)", funding_text)
                if amt_match:
                    try:
                        funding_obj.amount_min = float(amt_match.group(1).replace(",", ""))
                    except ValueError:
                        pass
                evidence.append(
                    CandidateEvidence(
                        attribute_name="funding",
                        raw_excerpt=funding_text,
                        confidence=0.95,
                    )
                )

            # 4. Extract Eligibility / Prerequisites
            for bullet in item.find_all("li"):
                bullet_text = bullet.get_text(strip=True)
                if any(k in bullet_text.lower() for k in ["undergrad", "master", "phd", "student", "degree", "enrolled"]):
                    eligibility_list.append(bullet_text)
                    evidence.append(
                        CandidateEvidence(
                            attribute_name="eligibility",
                            raw_excerpt=bullet_text,
                            confidence=0.9,
                        )
                    )
                elif any(k in bullet_text.lower() for k in ["python", "pytorch", "experience", "required", "proficient"]):
                    requirements.append(
                        CandidateRequirement(
                            requirement_type="REQUIRED",
                            skill_or_credential=bullet_text[:100],
                            description=bullet_text,
                            importance_weight=1.0,
                        )
                    )

            # Research area detection
            area_match = re.search(
                r"(?:research area|focus|field|topics?)[:\s]+([^.\n;]+)",
                item.get_text(separator=" ", strip=True),
                re.IGNORECASE,
            )
            research_area = area_match.group(1).strip() if area_match else "Artificial Intelligence"

            candidate = OpportunityCandidate(
                external_id=f"STANFORD-SAIL-{idx + 1}",
                title=title,
                organization=self.institution,
                institution=self.institution,
                department=self.department,
                opportunity_type="RESEARCH_INTERNSHIP",
                description=description[:1500],
                url=application_url or result.final_url,
                application_url=application_url,
                deadline=deadline_dt,
                research_area=research_area,
                location_text=f"{self.institution}, CA",
                is_remote=False,
                eligibility=eligibility_list,
                funding=funding_obj,
                requirements=requirements,
                evidence=evidence,
                source_url=result.final_url,
                source_title=self.name,
                source_domain=self.domain,
                source_type=self.source_type,
                confidence=1.0,
            )
            candidates.append(candidate)

        return candidates
