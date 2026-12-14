"""
TAYO Background Opportunity Discovery Automation Scheduler
Master Engineering Directive V15.0

Schedules, executes, and monitors periodic background discovery passes across
approved academic portals (Stanford AI Lab, NSF REU).
Enforces deduplication, rate limits, error isolation, and operational telemetry.
"""

import logging
import os
from asyncio import CancelledError
from datetime import UTC, datetime
from typing import Any

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from ..agents.opportunity.manager import OpportunityManager
from ..agents.opportunity.schemas import DiscoveryRunSummary
from ..database import SessionLocal

logger = logging.getLogger("tayo.discovery.scheduler")


class DiscoveryScheduler:
    """Manages scheduled background opportunity extraction cycles."""

    def __init__(self):
        self._scheduler: AsyncIOScheduler | None = None
        self._is_running: bool = False
        self._last_run_at: datetime | None = None
        self._next_run_at: datetime | None = None
        self._last_status: str = "IDLE"
        self._last_error: str | None = None
        self._total_runs: int = 0
        self._last_summary: dict[str, Any] | None = None
        self._approved_sources: list[str] = ["stanford_sail", "nsf_reu"]
        self._manager: OpportunityManager = OpportunityManager()

    @property
    def is_running(self) -> bool:
        return self._is_running

    def start(self, interval_hours: int | None = None) -> None:
        """Start the background scheduler."""
        if self._scheduler and self._scheduler.running:
            logger.info("DiscoveryScheduler is already running.")
            return

        if interval_hours is None:
            interval_hours = int(os.getenv("DISCOVERY_INTERVAL_HOURS", "6"))
        if interval_hours < 1:
            raise ValueError("DISCOVERY_INTERVAL_HOURS must be a positive integer.")

        self._scheduler = AsyncIOScheduler()
        trigger = IntervalTrigger(hours=interval_hours)

        self._scheduler.add_job(
            self.execute_discovery_pass,
            trigger=trigger,
            id="periodic_opportunity_discovery",
            name="Periodic Academic & NSF Opportunity Discovery Pass",
            replace_existing=True,
            coalesce=True,
            max_instances=1,
        )

        self._scheduler.start()
        self._is_running = True
        job = self._scheduler.get_job("periodic_opportunity_discovery")
        if job and job.next_run_time:
            self._next_run_at = job.next_run_time
        logger.info(f"DiscoveryScheduler started with interval={interval_hours}h. Next run: {self._next_run_at}")

    def shutdown(self) -> None:
        """Gracefully stop the background scheduler."""
        if self._scheduler and self._scheduler.running:
            self._scheduler.shutdown(wait=False)
            self._is_running = False
            self._next_run_at = None
            logger.info("DiscoveryScheduler gracefully stopped.")

    async def execute_discovery_pass(self) -> dict[str, Any]:
        """
        Executes a controlled discovery cycle over approved sources.
        Enforces deduplication against the database without sending external communications.
        """
        if self._last_status == "RUNNING":
            logger.warning("Discovery cycle already in progress. Skipping concurrent run.")
            return {"status": "SKIPPED", "reason": "Job currently running"}

        self._last_status = "RUNNING"
        self._last_run_at = datetime.now(UTC)
        self._last_error = None
        self._total_runs += 1

        logger.info(f"[DISCOVERY] Initiating automated background pass across sources: {self._approved_sources}")

        try:
            with SessionLocal() as db:
                summary: DiscoveryRunSummary = await self._manager.run_discovery(
                    source_ids=self._approved_sources,
                    db=db,
                )

            run_status = "SUCCESS" if summary.status == "COMPLETED" else summary.status
            result_data = {
                "status": run_status,
                "run_id": summary.execution_id,
                "sources_queried": summary.sources_processed,
                "total_discovered": summary.candidates_found,
                "total_stored": summary.candidates_stored,
                "total_duplicates": summary.candidates_deduplicated,
                "duration_ms": summary.total_latency_ms,
                "failed_sources": [error["source_id"] for error in summary.errors if "source_id" in error],
            }

            self._last_summary = result_data
            self._last_status = run_status
            logger.info(
                "[DISCOVERY] Background pass finished with %s: discovered=%d, stored=%d, duplicates=%d in %dms",
                run_status,
                summary.candidates_found,
                summary.candidates_stored,
                summary.candidates_deduplicated,
                summary.total_latency_ms,
            )
            return result_data

        except CancelledError:
            self._last_status = "CANCELLED"
            raise
        except Exception as e:
            self._last_status = "FAILED"
            self._last_error = str(e)
            logger.error(f"[DISCOVERY] Automated background pass failed: {e}", exc_info=True)
            return {"status": "FAILED", "error": str(e)}
        finally:
            if self._scheduler and self._scheduler.running:
                job = self._scheduler.get_job("periodic_opportunity_discovery")
                if job and job.next_run_time:
                    self._next_run_at = job.next_run_time

    def get_status(self) -> dict[str, Any]:
        """Compile administrative observability snapshot."""
        return {
            "is_running": self._is_running,
            "approved_sources": self._approved_sources,
            "last_status": self._last_status,
            "last_run_at": self._last_run_at.isoformat() if self._last_run_at else None,
            "next_run_at": self._next_run_at.isoformat() if self._next_run_at else None,
            "total_runs": self._total_runs,
            "last_error": self._last_error,
            "last_summary": self._last_summary,
        }


# Global singleton instance
discovery_scheduler = DiscoveryScheduler()
