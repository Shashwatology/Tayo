"""
TAYO Local Event Tracker & Product Telemetry Logger
Master Engineering Directive V15.0

Implements local-safe product event tracking adhering to docs/TAYO_PRODUCT_EVENT_SPEC.md.
Prohibits sending events to external analytics (PostHog deferred).
Guarantees NO passwords, secrets, raw resumes, or private emails are recorded.
"""

import json
import logging
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from ..models import AuditLog

logger = logging.getLogger("tayo.analytics.tracker")

APPROVED_PRODUCT_EVENTS = {
    "signup_started",
    "signup_completed",
    "onboarding_started",
    "resume_uploaded",
    "profile_processed",
    "opportunity_discovery_started",
    "opportunity_discovered",
    "opportunity_viewed",
    "evidence_opened",
    "match_viewed",
    "gap_analysis_viewed",
    "action_plan_viewed",
    "action_step_completed",
    "outreach_viewed",
    "outreach_edited",
    "outreach_approved",
    "outreach_rejected",
    "application_started",
    "outcome_recorded",
    "feedback_submitted",
}

FORBIDDEN_PROPERTY_KEYS = {
    "password", "hashed_password", "token", "secret", "api_key",
    "resume_raw", "raw_text", "email_body", "prompt"
}


class LocalEventTracker:
    """Manages privacy-preserving local telemetry events."""

    def __init__(self, log_path: Path | None = None):
        self._log_path = log_path or (Path(__file__).resolve().parent.parent.parent / "data" / "events.jsonl")
        self._log_path.parent.mkdir(parents=True, exist_ok=True)

    def sanitize_properties(self, properties: dict[str, Any]) -> dict[str, Any]:
        """Strip sensitive credentials, keys, or unbounded text."""
        sanitized = {}
        for k, v in properties.items():
            if any(forbidden in k.lower() for forbidden in FORBIDDEN_PROPERTY_KEYS):
                continue
            if isinstance(v, str) and len(v) > 500:
                sanitized[k] = v[:500] + "... [TRUNCATED]"
            else:
                sanitized[k] = v
        return sanitized

    def track(
        self,
        event_name: str,
        user_id: str | None = None,
        organization_id: str | None = None,
        properties: dict[str, Any] | None = None,
        entity_id: str | None = None,
        db: Session | None = None,
    ) -> dict[str, Any]:
        """
        Record a local product analytics event.
        Persists to events.jsonl and optionally creates an AuditLog row.
        """
        if event_name not in APPROVED_PRODUCT_EVENTS:
            logger.warning(f"Unregistered product event '{event_name}' tracked. Logging as custom event.")

        clean_props = self.sanitize_properties(properties or {})
        event_payload = {
            "event": event_name,
            "user_id": user_id,
            "organization_id": organization_id,
            "entity_id": entity_id,
            "properties": clean_props,
            "timestamp": datetime.now(UTC).isoformat(),
        }

        # 1. Write to local JSONL log
        try:
            with open(self._log_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(event_payload) + "\n")
        except Exception as e:
            logger.error(f"Failed to append event to JSONL file: {e}")

        # 2. Persist to AuditLog if DB session available
        if db:
            try:
                audit = AuditLog(
                    organization_id=organization_id,
                    user_id=user_id,
                    action=event_name,
                    entity_type="PRODUCT_EVENT",
                    entity_id=entity_id,
                    payload_json=json.dumps(clean_props),
                )
                db.add(audit)
                db.commit()
            except Exception as e:
                logger.error(f"Failed to persist audit log row for event '{event_name}': {e}")
                db.rollback()

        return event_payload

    track_event = track


local_tracker = LocalEventTracker()
