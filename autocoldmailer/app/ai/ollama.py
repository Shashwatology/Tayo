"""
TAYO Local Ollama AI Provider Implementation
Master Engineering Directive V12.0
Enables 100% private, zero-external-cost inference on the local developer machine.
"""

import json
import logging
import os
import time
from collections.abc import AsyncIterator
from typing import Any, TypeVar

import httpx
from pydantic import BaseModel

from .exceptions import (
    LocalRuntimeNotRunningError,
    ProviderUnavailableError,
    StructuredOutputValidationError,
)
from .provider import AIProvider
from .schemas import (
    EmbeddingRequest,
    EmbeddingResponse,
    GenerationRequest,
    GenerationResponse,
    StructuredGenerationResponse,
    TokenUsage,
)

logger = logging.getLogger("tayo.ai.ollama")
T = TypeVar("T", bound=BaseModel)

DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434"
DEFAULT_OLLAMA_MODEL = "llama3.2"


class OllamaProvider(AIProvider):
    """
    Local Ollama Provider for Zero-Cost, Private Inference.
    Guarantees no data leaves the local machine.
    """

    def __init__(self, base_url: str | None = None, default_model: str | None = None):
        raw_url = base_url or os.getenv("OLLAMA_BASE_URL") or DEFAULT_OLLAMA_BASE_URL
        self.base_url = raw_url.rstrip("/")
        self.default_model = default_model or os.getenv("OLLAMA_MODEL", DEFAULT_OLLAMA_MODEL)
        self.cost_mode = "LOCAL_ZERO_COST"

    @property
    def provider_name(self) -> str:
        return "ollama"

    async def check_health(self) -> bool:
        """Lightweight health check against Ollama tags endpoint."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                return res.status_code == 200
        except Exception:
            return False

    async def discover_models(self) -> list[str]:
        """Dynamically discover which models are actually installed locally."""
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                if res.status_code == 200:
                    data = res.json()
                    models = [m.get("name", "") for m in data.get("models", []) if m.get("name")]
                    return models
        except Exception as e:
            logger.debug(f"Failed to discover Ollama models: {e}")
        return []

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        model = request.model_id or self.default_model

        # Health check before calling
        healthy = await self.check_health()
        if not healthy:
            raise LocalRuntimeNotRunningError(
                f"Ollama is NOT RUNNING on {self.base_url}. "
                "Start Ollama locally ('ollama serve') or pull a model ('ollama run llama3.2') to enable local inference."
            )

        messages: list[dict[str, str]] = []
        if request.system_prompt:
            messages.append({"role": "system", "content": request.system_prompt})
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": request.temperature,
                "top_p": request.top_p,
                "num_predict": request.max_tokens,
            },
        }

        start_time = time.time()
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                res = await client.post(f"{self.base_url}/api/chat", json=payload)
        except Exception as e:
            raise ProviderUnavailableError(f"Ollama chat call failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code != 200:
            raise ProviderUnavailableError(f"Ollama returned {res.status_code}: {res.text}")

        data = res.json()
        content = data.get("message", {}).get("content", "")
        tokens_in = data.get("prompt_eval_count", sum(len(m.content.split()) for m in request.messages))
        tokens_out = data.get("eval_count", len(content.split()))

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,
            cost_mode=self.cost_mode,
        )

        return GenerationResponse(
            content=content,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            stop_reason="stop",
            request_id=request.request_id,
            cost_mode=self.cost_mode,
            data_destination="local machine",
            data_leaves_machine=False,
        )

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        model = request.model_id or self.default_model

        healthy = await self.check_health()
        if not healthy:
            raise LocalRuntimeNotRunningError(
                f"Ollama is NOT RUNNING on {self.base_url}. Local private extraction unavailable."
            )

        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        system_instruction = (
            f"{request.system_prompt or ''}\n\n"
            "CRITICAL: You MUST respond ONLY with a valid JSON object matching this JSON Schema:\n"
            f"```json\n{schema_json}\n```\n"
            "Output pure JSON only without markdown formatting."
        )

        messages: list[dict[str, str]] = [{"role": "system", "content": system_instruction}]
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "stream": False,
            "format": "json",
            "options": {
                "temperature": request.temperature,
                "top_p": request.top_p,
                "num_predict": request.max_tokens,
            },
        }

        start_time = time.time()
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                res = await client.post(f"{self.base_url}/api/chat", json=payload)
        except Exception as e:
            raise ProviderUnavailableError(f"Ollama structured generation failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code != 200:
            raise ProviderUnavailableError(f"Ollama returned {res.status_code}: {res.text}")

        data = res.json()
        raw_text = data.get("message", {}).get("content", "").strip()

        # Clean markdown fences if any
        clean_json = raw_text
        if clean_json.startswith("```json"):
            clean_json = clean_json[7:]
        elif clean_json.startswith("```"):
            clean_json = clean_json[3:]
        clean_json = clean_json.removesuffix("```").strip()

        try:
            parsed_dict = json.loads(clean_json)
            validated_instance = response_model.model_validate(parsed_dict)
        except Exception as e:
            raise StructuredOutputValidationError(
                f"Failed to validate Ollama output against {response_model.__name__}: {e}",
                raw_output=raw_text,
            ) from e

        tokens_in = data.get("prompt_eval_count", sum(len(m.content.split()) for m in request.messages))
        tokens_out = data.get("eval_count", len(raw_text.split()))

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,
            cost_mode=self.cost_mode,
        )

        return StructuredGenerationResponse(
            parsed=validated_instance,
            raw_content=raw_text,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            request_id=request.request_id,
            cost_mode=self.cost_mode,
            data_destination="local machine",
            data_leaves_machine=False,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        model = request.model_id or self.default_model

        messages: list[dict[str, str]] = []
        if request.system_prompt:
            messages.append({"role": "system", "content": request.system_prompt})
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload = {
            "model": model,
            "messages": messages,
            "stream": True,
            "options": {"temperature": request.temperature},
        }

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream("POST", f"{self.base_url}/api/chat", json=payload) as response:
                if response.status_code != 200:
                    raise ProviderUnavailableError(f"Ollama stream returned {response.status_code}")
                async for line in response.aiter_lines():
                    if not line.strip():
                        continue
                    try:
                        chunk = json.loads(line)
                        delta = chunk.get("message", {}).get("content", "")
                        if delta:
                            yield delta
                    except Exception:
                        continue

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        model = request.model_id or "all-minilm"
        embeddings: list[list[float]] = []
        total_tokens = 0
        start_time = time.time()

        async with httpx.AsyncClient(timeout=60.0) as client:
            for text in request.texts:
                res = await client.post(
                    f"{self.base_url}/api/embeddings",
                    json={"model": model, "prompt": text},
                )
                if res.status_code != 200:
                    raise ProviderUnavailableError(f"Ollama embedding failed: {res.text}")
                data = res.json()
                embeddings.append(data.get("embedding", []))
                total_tokens += len(text.split())

        latency_ms = int((time.time() - start_time) * 1000)
        usage = TokenUsage(
            tokens_in=total_tokens,
            tokens_out=0,
            total_tokens=total_tokens,
            estimated_cost_usd=0.0,
            cost_mode=self.cost_mode,
        )

        return EmbeddingResponse(
            embeddings=embeddings,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            cost_mode=self.cost_mode,
            data_destination="local machine",
            data_leaves_machine=False,
        )
