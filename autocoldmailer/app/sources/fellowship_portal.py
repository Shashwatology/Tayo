"""
TAYO Fellowship & National Research Portal Adapter
Extracts competitive undergraduate/graduate fellowships and research program openings
(such as NSF REU sites and university research fellowships) with provenance citations.
"""

import logging
import re
from datetime import UTC, datetime
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from ..agents.opportunity.schemas import (
    CandidateEvidence,
    CandidateFunding,
    CandidateRequirement,
    OpportunityCandidate,
)
from .base import SourceAdapter, SourceResult

logger = logging.getLogger("tayo.sources.fellowship_portal")


class FellowshipPortalAdapter(SourceAdapter):
    """Adapter for official fellowship directories and competitive student research portals."""

    def __init__(
        self,
        name: str = "NSF REU Research Sites",
        domain: str = "nsf.gov",
        base_url: str = "https://new.nsf.gov/funding/opportunities/research-experiences-undergraduates-reu",
        sponsor: str = "National Science Foundation",
    ):
        super().__init__(
            name=name,
            domain=domain,
            source_type="FELLOWSHIP_PORTAL",
            base_url=base_url,
            timeout_seconds=15.0,
            rate_limit_delay_seconds=0.5,
        )
        self.sponsor = sponsor

    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        """
        Parses fellowship program listings with fact grounding.
        Extracts award amount, host university, academic discipline, and deadline.
        """
        if not result.content_text:
            return []

        soup = BeautifulSoup(result.content_text, "html.parser")
        candidates: list[OpportunityCandidate] = []

        # Find program cards / rows / table records
        cards = soup.find_all(class_=re.compile(r"(program|fellowship|award|grant-item|card|listing|reu-site)", re.I))
        if not cards:
            cards = soup.find_all(["article", "section", "tr"])

        for idx, card in enumerate(cards):
            # Extract program title
            title_node = card.find(["h2", "h3", "h4", "td", "strong"])
            if not title_node:
                continue
            title = title_node.get_text(strip=True)
            if len(title) < 8 or any(w in title.lower() for w in ["navigation", "contact us", "menu", "header"]):
                continue

            # Extract URL
            link = card.find("a", href=True)
            application_url = None
            if link:
                raw_href = link["href"]
                href_str = raw_href[0] if isinstance(raw_href, list) else str(raw_href)
                application_url = urljoin(result.final_url, href_str)

            # Extract host institution / organization
            org_match = card.find(class_=re.compile(r"(institution|org|university|host|sponsor)", re.I))
            host_org = org_match.get_text(strip=True) if org_match else self.sponsor

            # Description / Scope
            desc_node = card.find(class_=re.compile(r"(desc|summary|abstract|details)", re.I))
            description = desc_node.get_text(strip=True) if desc_node else card.get_text(separator=" ", strip=True)

            evidence: list[CandidateEvidence] = []
            requirements: list[CandidateRequirement] = []
            eligibility_list: list[str] = []

            # Ground title
            evidence.append(
                CandidateEvidence(
                    attribute_name="title",
                    raw_excerpt=title,
                    confidence=1.0,
                )
            )

            # Deadline detection
            deadline_dt = None
            text_corpus = card.get_text(separator=" ", strip=True)
            deadline_match = re.search(
                r"(?:deadline|closing date|due date)[:\s]+([A-Za-z]+ \d{1,2},? \d{4}|\d{4}-\d{2}-\d{2})",
                text_corpus,
                re.IGNORECASE,
            )
            if deadline_match:
                deadline_str = deadline_match.group(1).replace(",", "")
                for fmt in ("%B %d %Y", "%Y-%m-%d"):
                    try:
                        deadline_dt = datetime.strptime(deadline_str, fmt).replace(tzinfo=UTC)
                        break
                    except ValueError:
                        continue
                evidence.append(
                    CandidateEvidence(
                        attribute_name="deadline",
                        raw_excerpt=deadline_match.group(0),
                        confidence=0.98,
                    )
                )

            # Funding / Award detection
            funding_obj = None
            funding_match = re.search(
                r"(?:stipend|award|grant|allowance)[:\s]+([^.\n;]+(?:summer|month|week|\$|€)[^.\n;]*)",
                text_corpus,
                re.IGNORECASE,
            )
            if funding_match:
                funding_text = funding_match.group(0).strip()
                funding_obj = CandidateFunding(
                    is_funded=True,
                    funding_type="FELLOWSHIP",
                    source_url=result.final_url,
                    raw_excerpt=funding_text,
                )
                amt_match = re.search(r"\$([0-9,]+)", funding_text)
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

            # Eligibility detection
            if "us citizen" in text_corpus.lower() or "permanent resident" in text_corpus.lower():
                elig_text = "Must be a US Citizen or Permanent Resident"
                eligibility_list.append(elig_text)
                evidence.append(
                    CandidateEvidence(
                        attribute_name="eligibility",
                        raw_excerpt=elig_text,
                        confidence=0.95,
                    )
                )

            if "undergraduate" in text_corpus.lower():
                elig_text = "Enrolled undergraduate student standing"
                eligibility_list.append(elig_text)
                evidence.append(
                    CandidateEvidence(
                        attribute_name="eligibility",
                        raw_excerpt=elig_text,
                        confidence=0.9,
                    )
                )

            candidate = OpportunityCandidate(
                external_id=f"FELLOWSHIP-NSF-{idx + 1}",
                title=title,
                organization=host_org,
                institution=host_org,
                opportunity_type="FELLOWSHIP",
                description=description[:1500],
                url=application_url or result.final_url,
                application_url=application_url,
                deadline=deadline_dt,
                research_area="Computing and Information Science",
                location_text=host_org,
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
