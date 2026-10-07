"""
TAYO Mock AI Provider for Zero-Cost Testing and Local Development
"""

import time
from collections.abc import AsyncIterator
from typing import (
    Any,
    TypeVar,
    get_origin,
)

from pydantic import BaseModel
from pydantic_core import PydanticUndefined

from .provider import AIProvider
from .schemas import (
    EmbeddingRequest,
    EmbeddingResponse,
    GenerationRequest,
    GenerationResponse,
    StructuredGenerationResponse,
    TokenUsage,
)

T = TypeVar("T", bound=BaseModel)


class MockAIProvider(AIProvider):
    """
    Mock AI Provider enabling deterministic, cost-free testing and verification.
    Guarantees no AWS credits are consumed during test suites or offline development.
    """

    def __init__(self, canned_responses: dict[str, str] | None = None):
        self.canned_responses = canned_responses or {}
        self.call_history: list = []

    @property
    def provider_name(self) -> str:
        return "mock"

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        start_time = time.time()
        self.call_history.append(request)

        # Check for matching canned response or default synthetic text
        last_message = request.messages[-1].content if request.messages else ""
        content = self.canned_responses.get(
            last_message,
            f"[MOCK RESPONSE for model {request.model_id or 'default'}]: Successfully processed request.",
        )

        tokens_in = sum(len(m.content.split()) for m in request.messages) * 2
        tokens_out = len(content.split()) * 2
        latency_ms = int((time.time() - start_time) * 1000)

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,
            cost_mode="MOCK_ONLY",
        )

        return GenerationResponse(
            content=content,
            model_id=request.model_id or "mock-model-v1",
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            stop_reason="end_turn",
            request_id=request.request_id,
            cost_mode="MOCK_ONLY",
            data_destination="synthetic_memory",
            data_leaves_machine=False,
        )

    def _build_mock_field_value(self, annotation: Any, field_name: str) -> Any:
        from typing import get_args
        origin = get_origin(annotation)
        args = get_args(annotation)

        if origin in (list, list):
            item_type = args[0] if args else str
            if isinstance(item_type, type) and issubclass(item_type, BaseModel):
                return [self._build_mock_instance(item_type)]
            return [f"Synthetic {field_name} item"]
        elif origin in (dict, dict):
            return {"key": "synthetic_value"}
        elif isinstance(annotation, type) and issubclass(annotation, BaseModel):
            return self._build_mock_instance(annotation)
        elif annotation is str:
            if field_name == "normalized_name":
                return "python"
            elif field_name == "competency_level":
                return "ADVANCED"
            elif field_name == "claim_type":
                return "SKILL"
            elif field_name == "source_excerpt":
                return "Demonstrated expertise in Python and PyTorch research."
            elif field_name == "evidence_excerpt":
                return "Built distributed system using Go and Raft consensus."
            return f"Synthetic {field_name}"
        elif annotation is int:
            return 1
        elif annotation is float:
            return 0.95
        elif annotation is bool:
            return True
        return None

    def _build_mock_instance(self, model_cls: type[T]) -> Any:
        sample_dict: dict[str, Any] = {}
        for field_name, field_info in model_cls.model_fields.items():
            val = self._build_mock_field_value(field_info.annotation, field_name)
            if val is not None:
                sample_dict[field_name] = val
                continue
            if field_info.default is not PydanticUndefined and field_info.default is not None:
                sample_dict[field_name] = field_info.default
                continue
            if callable(field_info.default_factory):
                factory: Any = field_info.default_factory
                sample_dict[field_name] = factory()
                continue
            sample_dict[field_name] = None
        return model_cls.model_validate(sample_dict)

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        start_time = time.time()
        self.call_history.append(request)

        parsed_instance = self._build_mock_instance(response_model)
        raw_json = parsed_instance.model_dump_json()

        tokens_in = sum(len(m.content.split()) for m in request.messages) * 2
        tokens_out = len(raw_json.split()) * 2
        latency_ms = int((time.time() - start_time) * 1000)

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,
            cost_mode="MOCK_ONLY",
        )

        return StructuredGenerationResponse(
            parsed=parsed_instance,
            raw_content=raw_json,
            model_id=request.model_id or "mock-model-v1",
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            request_id=request.request_id,
            cost_mode="MOCK_ONLY",
            data_destination="synthetic_memory",
            data_leaves_machine=False,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        response = await self.generate(request)
        for word in response.content.split():
            yield word + " "

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        start_time = time.time()
        embeddings = [[0.01 * (i % 10) for i in range(1536)] for _ in request.texts]
        latency_ms = int((time.time() - start_time) * 1000)

        usage = TokenUsage(
            tokens_in=sum(len(t.split()) for t in request.texts) * 2,
            tokens_out=0,
            total_tokens=sum(len(t.split()) for t in request.texts) * 2,
            estimated_cost_usd=0.0,
            cost_mode="MOCK_ONLY",
        )

        return EmbeddingResponse(
            embeddings=embeddings,
            model_id=request.model_id or "mock-embed-v1",
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            cost_mode="MOCK_ONLY",
            data_destination="synthetic_memory",
            data_leaves_machine=False,
        )

    async def check_health(self) -> bool:
        return True

