"""
TAYO Opportunity Deduplication Engine
Detects duplicates across disparate public sources, normalizes URLs and canonical identities,
and prevents false merges while preserving full audit provenance.
"""

import hashlib
import logging
import re
from collections.abc import Sequence
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from sqlalchemy.orm import Session

from ...access import opportunity_scope
from ...models import Opportunity
from .schemas import OpportunityCandidate

logger = logging.getLogger("tayo.agents.opportunity.deduplication")

TRACKING_QUERY_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "ref",
    "source",
    "fbclid",
    "gclid",
}

STOP_WORDS = {
    "the", "a", "an", "and", "or", "in", "on", "at", "to", "for", "with", "by", "of",
    "program", "opportunity", "opening", "openings", "summer", "fall", "winter", "spring",
}


def normalize_url(url: str | None) -> str:
    """
    Normalizes a URL by removing scheme variances, trailing slashes,
    default ports, and tracking parameters (utm_*, ref, etc.).
    """
    if not url:
        return ""

    parsed = urlparse(url.strip())
    # Normalize scheme to https (if http/https) and lowercase netloc
    scheme = "https" if parsed.scheme in ("http", "https") else parsed.scheme.lower()
    netloc = parsed.netloc.lower()

    # Remove standard ports
    if netloc.endswith(":80") or netloc.endswith(":443"):
        netloc = netloc.split(":")[0]

    # Clean path (strip trailing slashes)
    path = parsed.path.rstrip("/")

    # Strip marketing and tracking query params
    filtered_queries = [
        (k, v) for k, v in parse_qsl(parsed.query) if k.lower() not in TRACKING_QUERY_PARAMS
    ]
    query = urlencode(filtered_queries)

    return urlunparse((scheme, netloc, path, parsed.params, query, ""))


def normalize_text_key(text: str | None) -> str:
    """
    Creates a normalized key from text by lowercasing, stripping punctuation,
    and removing common stopwords.
    """
    if not text:
        return ""

    # Replace punctuation with spaces and lowercase
    cleaned = re.sub(r"[^\w\s]", " ", text.lower())
    tokens = [w for w in cleaned.split() if w and w not in STOP_WORDS]
    return " ".join(tokens)


class OpportunityDeduplicator:
    """
    Deduplicates opportunity candidates against the existing database
    and across incoming candidate batches.
    """

    def __init__(self, db: Session | None = None):
        self.db = db

    def generate_fingerprint(self, candidate: OpportunityCandidate) -> str:
        """
        Generates a deterministic hash representing the canonical identity of the candidate.
        Uses canonical URL if present; otherwise normalized title + organization.
        """
        norm_url = normalize_url(candidate.url)
        if norm_url:
            return hashlib.sha256(f"url:{norm_url}".encode()).hexdigest()

        title_key = normalize_text_key(candidate.title)
        org_key = normalize_text_key(candidate.organization)
        dept_key = normalize_text_key(candidate.department or "")
        return hashlib.sha256(f"text:{title_key}|{org_key}|{dept_key}".encode()).hexdigest()

    def deduplicate_batch(
        self, candidates: list[OpportunityCandidate]
    ) -> tuple[list[OpportunityCandidate], int]:
        """
        Deduplicates an in-memory batch of candidates from one or multiple sources.
        Merges evidence when identical opportunities are discovered.
        Returns: (unique_candidates, duplicate_count)
        """
        seen_fingerprints: dict[str, OpportunityCandidate] = {}
        duplicates_count = 0

        for candidate in candidates:
            fp = self.generate_fingerprint(candidate)
            if fp in seen_fingerprints:
                existing = seen_fingerprints[fp]
                duplicates_count += 1
                # Merge evidence citations without duplicating
                existing_evidence_texts = {e.raw_excerpt for e in existing.evidence}
                for ev in candidate.evidence:
                    if ev.raw_excerpt not in existing_evidence_texts:
                        existing.evidence.append(ev)
                        existing_evidence_texts.add(ev.raw_excerpt)

                # Merge requirements
                existing_reqs = {r.skill_or_credential for r in existing.requirements}
                for req in candidate.requirements:
                    if req.skill_or_credential not in existing_reqs:
                        existing.requirements.append(req)
                        existing_reqs.add(req.skill_or_credential)
            else:
                seen_fingerprints[fp] = candidate

        return list(seen_fingerprints.values()), duplicates_count

    def find_existing_opportunity(
        self,
        candidate: OpportunityCandidate,
        db: Session,
        organization_ids: Sequence[str | None] | None = None,
    ) -> Opportunity | None:
        """
        Finds a matching existing opportunity in the database using high-precision signals:
        1. Canonical URL match
        2. External ID match (if present)
        3. Normalized title + organization match

        `organization_ids` limits the search to those workspaces (None in the list
        stands for the shared catalog), so a run never merges into a row that
        belongs to another workspace. Leaving it out searches every row.
        """
        norm_candidate_url = normalize_url(candidate.url)

        def in_scope():
            query = db.query(Opportunity)
            if organization_ids is not None:
                query = query.filter(opportunity_scope(organization_ids))
            return query

        # 1. Query by exact URL or canonical URL
        if candidate.url:
            opp_by_url = in_scope().filter(Opportunity.url == candidate.url).first()
            if opp_by_url:
                return opp_by_url

        # Check all URLs if candidate URL is present
        if norm_candidate_url:
            all_url_opps = (
                in_scope()
                .filter(Opportunity.url.isnot(None))
                .all()
            )
            for opp in all_url_opps:
                if opp.url and normalize_url(str(opp.url)) == norm_candidate_url:
                    return opp

        # 2. Query by external_id if present
        if candidate.external_id:
            opp_by_ext = (
                in_scope()
                .filter(Opportunity.external_id == candidate.external_id)
                .first()
            )
            if opp_by_ext:
                return opp_by_ext

        # 3. Query by exact Title + Institution/Organization
        exact_title_match = (
            in_scope()
            .filter(
                Opportunity.title == candidate.title,
                Opportunity.institution == candidate.organization,
            )
            .first()
        )
        if exact_title_match:
            return exact_title_match

        # 4. Normalized Title + Organization check
        candidate_title_key = normalize_text_key(candidate.title)
        candidate_org_key = normalize_text_key(candidate.organization)

        if candidate_title_key and candidate_org_key:
            potential_opps = (
                in_scope()
                .filter(Opportunity.institution.isnot(None))
                .all()
            )
            for opp in potential_opps:
                db_title_key = normalize_text_key(str(opp.title) if opp.title else "")
                db_org_key = normalize_text_key(str(opp.institution or opp.institution_name or ""))
                if db_title_key == candidate_title_key and db_org_key == candidate_org_key:
                    return opp

        return None
