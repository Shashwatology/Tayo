"""
TAYO Agent Execution Runtime
Defines the BaseAgent abstraction and execution lifecycle.
"""

import time
import uuid
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from typing import Any, TypeVar

from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..models import AgentError, AgentRun

TInput = TypeVar("TInput", bound=BaseModel)
TOutput = TypeVar("TOutput", bound=BaseModel)


class AgentExecutionError(Exception):
    """Raised when an agent encounters an unrecoverable execution failure."""


class AgentContext(BaseModel):
    workflow_id: str
    execution_id: str
    user_id: str | None = None
    organization_id: str | None = None
    task_type: str = "FAST"


class BaseAgent(ABC):
    """Abstract base class for all TAYO intelligent agents."""

    def __init__(
        self,
        name: str,
        version: str = "1.0.0",
        group: str = "ORCHESTRATION",
        model_requirement: str = "FAST",
        max_retries: int = 2,
        timeout_seconds: int = 30,
    ):
        self.name = name
        self.version = version
        self.group = group
        self.model_requirement = model_requirement
        self.max_retries = max_retries
        self.timeout_seconds = timeout_seconds

    @property
    @abstractmethod
    def input_schema(self) -> type[BaseModel]:
        """Expected Pydantic input schema."""

    @property
    @abstractmethod
    def output_schema(self) -> type[BaseModel]:
        """Expected Pydantic output schema."""

    @property
    @abstractmethod
    def capabilities(self) -> list[str]:
        """List of agent core functional capabilities."""

    def validate_input(self, data: Any) -> BaseModel:
        """Validate input payload against the input schema."""
        if isinstance(data, self.input_schema):
            return data
        return self.input_schema.model_validate(data)

    def validate_output(self, data: Any) -> BaseModel:
        """Validate output payload against the output schema."""
        if isinstance(data, self.output_schema):
            return data
        return self.output_schema.model_validate(data)

    @abstractmethod
    async def execute(self, validated_input: BaseModel, context: AgentContext, db: Session | None = None) -> BaseModel:
        """Core agent reasoning and business logic implementation."""

    async def run(
        self,
        input_data: Any,
        workflow_id: str | None = None,
        user_id: str | None = None,
        organization_id: str | None = None,
        db: Session | None = None,
    ) -> BaseModel:
        """
        Orchestrates full agent lifecycle:
        validate_input -> create run record -> execute with retry -> validate_output -> record metrics
        """
        execution_id = f"TAYO-{int(time.time())}-{uuid.uuid4().hex[:6].upper()}"
        wf_id = workflow_id or f"WF-{uuid.uuid4().hex[:8].upper()}"
        context = AgentContext(
            workflow_id=wf_id,
            execution_id=execution_id,
            user_id=user_id,
            organization_id=organization_id,
            task_type=self.model_requirement,
        )

        # 1. Validate Input
        validated_input = self.validate_input(input_data)
        start_time = time.time()

        # 2. Record run start in DB if available
        run_record = None
        if db is not None:
            try:
                run_record = AgentRun(
                    id=execution_id,
                    workflow_id=wf_id,
                    organization_id=organization_id,
                    user_id=user_id,
                    agent_name=self.name,
                    agent_version=self.version,
                    status="RUNNING",
                    input_payload_json=validated_input.model_dump_json(),
                    started_at=datetime.now(UTC),
                )
                db.add(run_record)
                db.commit()
            except Exception:
                db.rollback()

        # 3. Execute with retries
        last_exception = None
        for attempt in range(self.max_retries + 1):
            try:
                raw_output = await self.execute(validated_input, context, db=db)
                validated_output = self.validate_output(raw_output)
                latency_ms = int((time.time() - start_time) * 1000)

                # Record success in DB
                if db is not None and run_record is not None:
                    try:
                        run_record.status = "COMPLETED"  # type: ignore[assignment]
                        run_record.output_payload_json = validated_output.model_dump_json()  # type: ignore[assignment]
                        run_record.completed_at = datetime.now(UTC)  # type: ignore[assignment]
                        run_record.latency_ms = latency_ms  # type: ignore[assignment]
                        db.commit()
                    except Exception:
                        db.rollback()

                return validated_output
            except Exception as e:
                last_exception = e
                if db is not None:
                    try:
                        err = AgentError(
                            agent_run_id=execution_id,
                            error_type=type(e).__name__,
                            message=str(e),
                            retry_count=attempt,
                        )
                        db.add(err)
                        db.commit()
                    except Exception:
                        db.rollback()

        # Failure path
        latency_ms = int((time.time() - start_time) * 1000)
        if db is not None and run_record is not None:
            try:
                run_record.status = "FAILED"  # type: ignore[assignment]
                run_record.error_message = str(last_exception)  # type: ignore[assignment]
                run_record.completed_at = datetime.now(UTC)  # type: ignore[assignment]
                run_record.latency_ms = latency_ms  # type: ignore[assignment]
                db.commit()
            except Exception:
                db.rollback()

        raise last_exception or RuntimeError(f"Agent {self.name} failed execution.")
