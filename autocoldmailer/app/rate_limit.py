"""
TAYO per-user limits for routes that spend money on outside services.

Search, scraping and model calls (Tavily, Exa, Firecrawl, LLM providers) are
billed per request. A signed-in account must not be able to loop them, so a
route that starts such work calls `paid_call_limiter.enforce(...)` first.

Each allowed call is written to the service's own database (table
`audit_logs`), so the count survives a restart and is shared by every worker.
The same call is also counted in process memory: that makes the check atomic
inside one worker and keeps the limit working when the database cannot be
reached. With several workers, two requests that arrive at the same instant
can both pass, so the real ceiling is the configured number plus, at most,
one call per extra worker.

All windows are rolling: "per day" means the last 24 hours.

The numbers come from the environment (see docs/COST_CONTROL.md). A value of
0 blocks every call of that kind; there is no "unlimited" setting.
"""

import json
import logging
import os
import threading
from collections import deque
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import AuditLog, User

logger = logging.getLogger("tayo.rate_limit")

AUDIT_ACTION = "PAID_CALL"
AUDIT_ENTITY_TYPE = "RATE_LIMIT"

MINUTE = timedelta(seconds=60)
DAY = timedelta(hours=24)
TOO_MANY_REQUESTS = 429


def _env_int(name: str, default: int) -> int:
    """Read a whole number from the environment; anything else keeps the safe default."""
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        logger.warning(f"{name} is not a whole number; using the default of {default}.")
        return default
    if value < 0:
        logger.warning(f"{name} is negative; using the default of {default}.")
        return default
    return value


@dataclass(frozen=True)
class LimitBucket:
    """One kind of paid work and the environment variables that cap it."""

    name: str
    noun: str
    minute_env: str
    minute_default: int
    day_env: str
    day_default: int
    global_day_env: str | None = None
    global_day_default: int = 0

    def per_minute(self) -> int:
        return _env_int(self.minute_env, self.minute_default)

    def per_day(self) -> int:
        return _env_int(self.day_env, self.day_default)

    def global_per_day(self) -> int | None:
        if not self.global_day_env:
            return None
        return _env_int(self.global_day_env, self.global_day_default)


# Web search, page scraping and source crawls started by a user.
DISCOVERY = LimitBucket(
    name="discovery",
    noun="discovery searches",
    minute_env="DISCOVERY_USER_MINUTE_LIMIT",
    minute_default=3,
    day_env="DISCOVERY_USER_DAILY_LIMIT",
    day_default=20,
    global_day_env="DISCOVERY_GLOBAL_DAILY_LIMIT",
    global_day_default=200,
)

# Requests that make the service call a language model for one user.
# The total spend is capped separately by the AI budget in app/ai/cost_tracker.py.
AI_REQUESTS = LimitBucket(
    name="ai",
    noun="AI requests",
    minute_env="MAX_USER_MINUTE_REQUESTS",
    minute_default=20,
    day_env="MAX_USER_DAILY_REQUESTS",
    day_default=500,
)


class PaidCallLimiter:
    """Counts paid calls per user and refuses the call that would pass a limit."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._events: dict[str, deque[tuple[datetime, str]]] = {}

    def reset(self) -> None:
        """Forget the in-process counts (the database keeps its own)."""
        with self._lock:
            self._events.clear()

    # --------------------------------------------------------------------------
    # Counting
    # --------------------------------------------------------------------------

    def _memory_counts(self, bucket: LimitBucket, user_id: str, now: datetime) -> tuple[int, int, int]:
        events = self._events.setdefault(bucket.name, deque())
        while events and events[0][0] < now - DAY:
            events.popleft()
        user_minute = sum(1 for at, uid in events if uid == user_id and at >= now - MINUTE)
        user_day = sum(1 for _at, uid in events if uid == user_id)
        return user_minute, user_day, len(events)

    def _database_counts(
        self, db: Session, bucket: LimitBucket, user_id: str, now: datetime
    ) -> tuple[int, int, int] | None:
        try:
            calls = db.query(func.count(AuditLog.id)).filter(
                AuditLog.action == AUDIT_ACTION,
                AuditLog.entity_type == AUDIT_ENTITY_TYPE,
                AuditLog.entity_id == bucket.name,
            )
            mine = calls.filter(AuditLog.user_id == user_id)
            user_minute = mine.filter(AuditLog.created_at >= now - MINUTE).scalar() or 0
            user_day = mine.filter(AuditLog.created_at >= now - DAY).scalar() or 0
            everyone = calls.filter(AuditLog.created_at >= now - DAY).scalar() or 0
            return int(user_minute), int(user_day), int(everyone)
        except Exception as err:
            logger.warning(f"Paid-call counts could not be read from the database ({type(err).__name__}); using in-process counts.")
            try:
                db.rollback()
            except Exception:
                pass
            return None

    def _record(self, db: Session, bucket: LimitBucket, user_id: str, operation: str, now: datetime) -> None:
        self._events.setdefault(bucket.name, deque()).append((now, user_id))
        try:
            db.add(
                AuditLog(
                    user_id=user_id,
                    action=AUDIT_ACTION,
                    entity_type=AUDIT_ENTITY_TYPE,
                    entity_id=bucket.name,
                    payload_json=json.dumps({"operation": operation}),
                    created_at=now,
                )
            )
            db.commit()
        except Exception as err:
            logger.warning(f"Paid call could not be written to the database ({type(err).__name__}); counted in process only.")
            try:
                db.rollback()
            except Exception:
                pass

    # --------------------------------------------------------------------------
    # The check
    # --------------------------------------------------------------------------

    def enforce(self, db: Session, user: User, bucket: LimitBucket, operation: str) -> None:
        """
        Count one paid call for this user, or answer 429 when it would pass a limit.
        Call it before the paid work starts: a call that later fails still counts.
        """
        user_id = str(user.id)
        now = datetime.now(UTC)
        per_minute = bucket.per_minute()
        per_day = bucket.per_day()
        global_per_day = bucket.global_per_day()

        with self._lock:
            user_minute, user_day, everyone_day = self._memory_counts(bucket, user_id, now)
            stored = self._database_counts(db, bucket, user_id, now)
            if stored is not None:
                user_minute = max(user_minute, stored[0])
                user_day = max(user_day, stored[1])
                everyone_day = max(everyone_day, stored[2])

            if user_minute >= per_minute:
                logger.info(f"Paid-call limit: user '{user_id}' reached {per_minute} {bucket.noun} per minute.")
                raise HTTPException(
                    status_code=TOO_MANY_REQUESTS,
                    detail=(
                        f"Too many {bucket.noun}: the limit is {per_minute} per minute. "
                        "Please wait a minute and try again."
                    ),
                    headers={"Retry-After": "60"},
                )

            if user_day >= per_day:
                logger.info(f"Paid-call limit: user '{user_id}' reached {per_day} {bucket.noun} per day.")
                raise HTTPException(
                    status_code=TOO_MANY_REQUESTS,
                    detail=(
                        f"Daily limit reached: {per_day} {bucket.noun} in 24 hours. "
                        "Please try again later."
                    ),
                    headers={"Retry-After": "3600"},
                )

            if global_per_day is not None and everyone_day >= global_per_day:
                logger.warning(f"Paid-call limit: the service-wide ceiling of {global_per_day} {bucket.noun} per day was reached.")
                raise HTTPException(
                    status_code=TOO_MANY_REQUESTS,
                    detail=(
                        f"The service has reached its daily limit for {bucket.noun}. "
                        "Please try again tomorrow."
                    ),
                    headers={"Retry-After": "3600"},
                )

            self._record(db, bucket, user_id, operation, now)


# One limiter for the whole process.
paid_call_limiter = PaidCallLimiter()
