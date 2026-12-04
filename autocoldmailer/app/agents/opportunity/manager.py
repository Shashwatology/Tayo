"""
TAYO Opportunity Discovery Manager
Orchestrates multi-source public web discovery, candidate normalization,
rule/AI classification, deduplication, and transactional database persistence.
"""

import logging
import time
import uuid
from datetime import UTC, datetime

import httpx
from sqlalchemy.orm import Session

from ...models import (
    FundingInformation,
    Opportunity,
    OpportunityEvidence,
    OpportunitySource,
    Requirement,
)
from ...sources.registry import source_registry
from .classifiers import OpportunityClassifier
from .deduplication import OpportunityDeduplicator
from .schemas import (
    DiscoveryRunSummary,
    OpportunityCandidate,
)

logger = logging.getLogger("tayo.agents.opportunity.manager")


class OpportunityManager:
    """Central orchestrator for discovering, classifying, deduplicating, and storing opportunities."""

    def __init__(
        self,
        classifier: OpportunityClassifier | None = None,
        deduplicator: OpportunityDeduplicator | None = None,
    ):
        self.classifier = classifier or OpportunityClassifier()
        self.deduplicator = deduplicator or OpportunityDeduplicator()

    async def run_discovery(
        self,
        source_ids: list[str] | None = None,
        db: Session | None = None,
        user_id: str | None = None,
        organization_id: str | None = None,
        http_client: httpx.AsyncClient | None = None,
    ) -> DiscoveryRunSummary:
        """
        Executes an end-to-end opportunity discovery workflow:
        1. Query registered sources (filtered by source_ids if provided).
        2. Safely fetch and extract candidate opportunities.
        3. Isolate source-level failures so one failure doesn't abort others.
        4. Normalize and classify candidates.
        5. Deduplicate candidates in-batch and against the database.
        6. Persist records idempotently with citation evidence.
        7. Record health and execution telemetry.

        Without `organization_id` the run feeds the shared catalog, which every
        signed-in user can read. With it, new records belong to that workspace.
        Either way the run only merges into records of its own scope or of the
        shared catalog, never into another workspace's.
        """
        dedupe_scope: list[str | None] = [None] if organization_id is None else [None, organization_id]

        execution_id = f"TAYO-DISC-{int(time.time())}-{uuid.uuid4().hex[:6].upper()}"
        start_time = time.time()
        started_at = datetime.now(UTC)

        summary = DiscoveryRunSummary(
            execution_id=execution_id,
            started_at=started_at,
            status="COMPLETED",
        )

        # Determine target sources
        all_sources = source_registry.list_sources(enabled_only=True)
        if source_ids:
            target_sources = [s for s in all_sources if s.id in source_ids]
        else:
            target_sources = all_sources

        if not target_sources:
            logger.info("No active sources selected for discovery run.")
            summary.completed_at = datetime.now(UTC)
            summary.total_latency_ms = int((time.time() - start_time) * 1000)
            return summary

        all_discovered_candidates: list[OpportunityCandidate] = []

        # Iterate over sources with strict isolation
        for source_meta in target_sources:
            adapter = source_registry.get_adapter(source_meta.id)
            if not adapter:
                continue

            summary.sources_processed.append(source_meta.id)
            source_start = time.time()

            try:
                candidates = await adapter.discover(client=http_client)
                source_latency = int((time.time() - source_start) * 1000)

                summary.candidates_found += len(candidates)
                all_discovered_candidates.extend(candidates)

                source_registry.record_run_success(
                    source_id=source_meta.id,
                    discovered_count=len(candidates),
                    stored_count=0,  # Updated after persistence
                    latency_ms=source_latency,
                )
                logger.info(f"Source '{source_meta.id}' discovered {len(candidates)} candidates ({source_latency}ms)")

            except Exception as e:
                source_latency = int((time.time() - source_start) * 1000)
                err_msg = f"Source '{source_meta.id}' discovery error: {e}"
                logger.error(err_msg, exc_info=True)
                summary.errors.append({
                    "source_id": source_meta.id,
                    "error": str(e),
                    "timestamp": datetime.now(UTC).isoformat(),
                })
                source_registry.record_run_failure(
                    source_id=source_meta.id,
                    error_message=str(e),
                    latency_ms=source_latency,
                )
                summary.status = "PARTIAL_FAILURE"

        # If completely empty
        if not all_discovered_candidates:
            summary.completed_at = datetime.now(UTC)
            summary.total_latency_ms = int((time.time() - start_time) * 1000)
            return summary

        # 4. Normalize & Classify each candidate
        normalized_candidates: list[OpportunityCandidate] = []
        for candidate in all_discovered_candidates:
            try:
                classification = await self.classifier.classify(candidate)
                candidate.opportunity_type = classification.category
                summary.candidates_normalized += 1
                normalized_candidates.append(candidate)
            except Exception as e:
                logger.warning(f"Classification failed for '{candidate.title}': {e}")
                candidate.opportunity_type = "UNKNOWN"
                summary.candidates_normalized += 1
                normalized_candidates.append(candidate)

        # 5. In-batch Deduplication
        unique_candidates, batch_dupes = self.deduplicator.deduplicate_batch(normalized_candidates)
        summary.candidates_deduplicated += batch_dupes

        # 6. Database Persistence (Idempotent Upsert)
        if db is not None:
            stored_count = 0
            for candidate in unique_candidates:
                try:
                    existing = self.deduplicator.find_existing_opportunity(
                        candidate, db, organization_ids=dedupe_scope
                    )
                    now_utc = datetime.now(UTC)

                    if existing is not None:
                        # Existing opportunity: update last_seen_at and freshness
                        existing.last_seen_at = now_utc  # type: ignore[assignment]
                        existing.updated_at = now_utc  # type: ignore[assignment]
                        existing.freshness = "CURRENT"  # type: ignore[assignment]
                        summary.candidates_deduplicated += 1

                        # Add source citation if not already tracked
                        existing_source_urls = {s.source_url for s in existing.sources}
                        if candidate.source_url not in existing_source_urls:
                            new_source = OpportunitySource(
                                opportunity_id=existing.id,
                                source_url=candidate.source_url,
                                source_title=candidate.source_title,
                                domain=candidate.source_domain,
                                source_type=candidate.source_type,
                                confidence=candidate.confidence,
                                status="ACTIVE",
                            )
                            db.add(new_source)
                            db.flush()

                            # Add associated evidence
                            for ev in candidate.evidence:
                                new_ev = OpportunityEvidence(
                                    opportunity_id=existing.id,
                                    source_id=new_source.id,
                                    attribute_name=ev.attribute_name,
                                    raw_excerpt=ev.raw_excerpt,
                                    confidence=ev.confidence,
                                )
                                db.add(new_ev)

                    else:
                        # New opportunity: insert full canonical record
                        new_opp = Opportunity(
                            organization_id=organization_id,
                            title=candidate.title,
                            institution=candidate.organization,
                            institution_name=candidate.institution or candidate.organization,
                            department=candidate.department,
                            description=candidate.description,
                            url=candidate.url,
                            deadline=candidate.deadline,
                            research_area=candidate.research_area,
                            opportunity_type=candidate.opportunity_type,
                            status="DISCOVERED",
                            verification_status="UNVERIFIED",
                            freshness="CURRENT",
                            external_id=candidate.external_id,
                            location_text=candidate.location_text,
                            is_remote=candidate.is_remote,
                            confidence=candidate.confidence,
                            discovered_at=now_utc,
                            last_seen_at=now_utc,
                            updated_at=now_utc,
                        )
                        db.add(new_opp)
                        db.flush()  # Generates new_opp.id

                        # Add Source Record
                        source_rec = OpportunitySource(
                            opportunity_id=new_opp.id,
                            source_url=candidate.source_url,
                            source_title=candidate.source_title,
                            domain=candidate.source_domain,
                            source_type=candidate.source_type,
                            confidence=candidate.confidence,
                            status="ACTIVE",
                        )
                        db.add(source_rec)
                        db.flush()

                        # Add Evidence Citations
                        for ev in candidate.evidence:
                            ev_rec = OpportunityEvidence(
                                opportunity_id=new_opp.id,
                                source_id=source_rec.id,
                                attribute_name=ev.attribute_name,
                                raw_excerpt=ev.raw_excerpt,
                                confidence=ev.confidence,
                            )
                            db.add(ev_rec)

                        # Add Requirements
                        for req in candidate.requirements:
                            req_rec = Requirement(
                                opportunity_id=new_opp.id,
                                requirement_type=req.requirement_type,
                                skill_or_credential=req.skill_or_credential,
                                description=req.description,
                                importance_weight=req.importance_weight,
                            )
                            db.add(req_rec)

                        # Add Funding Information if present
                        if candidate.funding:
                            funding_rec = FundingInformation(
                                opportunity_id=new_opp.id,
                                is_funded=candidate.funding.is_funded,
                                funding_type=candidate.funding.funding_type,
                                currency=candidate.funding.currency,
                                amount_min=candidate.funding.amount_min,
                                amount_max=candidate.funding.amount_max,
                                source_url=candidate.funding.source_url,
                                verified=False,
                            )
                            db.add(funding_rec)

                    db.commit()
                    if existing is None:
                        stored_count += 1

                except Exception as persist_err:
                    db.rollback()
                    summary.status = "PARTIAL_FAILURE"
                    logger.error(f"Failed to persist candidate '{candidate.title}': {persist_err}")
                    summary.errors.append({
                        "candidate_title": candidate.title,
                        "error": str(persist_err),
                    })

            summary.candidates_stored = stored_count

        summary.completed_at = datetime.now(UTC)
        summary.total_latency_ms = int((time.time() - start_time) * 1000)
        return summary
