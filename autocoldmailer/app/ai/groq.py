"""
TAYO Groq AI Provider Implementation
Master Engineering Directive V12.0
Provides ultra-low-latency LPU inference for fast classifications, routing, and short extractions.
"""

import json
import logging
import os
import time
from collections.abc import AsyncIterator
from typing import TypeVar

import httpx
from pydantic import BaseModel

from .exceptions import (
    ProviderAuthError,
    ProviderNotConfiguredError,
    ProviderUnavailableError,
    RateLimitExceededError,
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

logger = logging.getLogger("tayo.ai.groq")
T = TypeVar("T", bound=BaseModel)

DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b"
GROQ_BASE_URL = "https://api.groq.com/openai/v1"


class GroqProvider(AIProvider):
    """
    Groq Provider specialized in high-throughput, sub-second LPU inference.
    Ideal for FAST, CLASSIFICATION, and deterministic filtering tasks.
    """

    def __init__(self, api_key: str | None = None, model_id: str | None = None):
        self._api_key = api_key
        self.default_model = model_id or os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL)
        self.cost_mode = "FREE_TIER"
        self.last_rate_limit_headers: dict[str, str] = {}

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("GROQ_API_KEY")

    @property
    def provider_name(self) -> str:
        return "groq"

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    def _get_api_key_or_raise(self) -> str:
        key = self.api_key
        if not key or not key.strip():
            raise ProviderNotConfiguredError(
                "Groq is NOT CONFIGURED: GROQ_API_KEY environment variable is missing. "
                "Set GROQ_API_KEY in your local .env to enable ultra-fast Groq LPU inference."
            )
        return key.strip()

    def _get_headers(self) -> dict[str, str]:
        key = self._get_api_key_or_raise()
        return {
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        }

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        model = request.model_id or self.default_model

        messages = []
        if request.system_prompt:
            messages.append({"role": "system", "content": request.system_prompt})
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload = {
            "model": model,
            "messages": messages,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "top_p": request.top_p,
        }

        start_time = time.time()
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    f"{GROQ_BASE_URL}/chat/completions",
                    headers=self._get_headers(),
                    json=payload,
                )
        except Exception as e:
            raise ProviderUnavailableError(f"Groq API call failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        # Record Groq rate limit telemetry from headers
        for h in ["x-ratelimit-remaining-requests", "x-ratelimit-remaining-tokens", "x-ratelimit-reset-requests"]:
            if h in res.headers:
                self.last_rate_limit_headers[h] = res.headers[h]

        if res.status_code == 401:
            raise ProviderAuthError("Groq AUTH FAILED (401): Invalid API key.")
        elif res.status_code == 429:
            raise RateLimitExceededError(f"Groq RATE LIMITED (429): {res.text}")
        elif res.status_code != 200:
            raise ProviderUnavailableError(f"Groq error ({res.status_code}): {res.text}")

        data = res.json()
        choices = data.get("choices", [])
        if not choices:
            raise ProviderUnavailableError("Groq returned no completion choices.")

        content = choices[0].get("message", {}).get("content", "")
        usage_data = data.get("usage", {})
        tokens_in = usage_data.get("prompt_tokens", 0)
        tokens_out = usage_data.get("completion_tokens", 0)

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
            stop_reason=choices[0].get("finish_reason", "stop"),
            request_id=request.request_id,
            cost_mode=self.cost_mode,
            data_destination="Groq Cloud",
            data_leaves_machine=True,
        )

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        model = request.model_id or self.default_model

        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        system_instruction = (
            f"{request.system_prompt or ''}\n\n"
            "CRITICAL: You MUST respond ONLY with a valid JSON object matching this JSON Schema:\n"
            f"```json\n{schema_json}\n```\n"
            "Output strictly valid JSON only."
        )

        messages = [{"role": "system", "content": system_instruction}]
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload = {
            "model": model,
            "messages": messages,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "top_p": request.top_p,
            "response_format": {"type": "json_object"},
        }

        start_time = time.time()
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    f"{GROQ_BASE_URL}/chat/completions",
                    headers=self._get_headers(),
                    json=payload,
                )
        except Exception as e:
            raise ProviderUnavailableError(f"Groq structured generation failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code in [401, 403]:
            raise ProviderAuthError("Groq AUTH FAILED.")
        elif res.status_code == 429:
            raise RateLimitExceededError("Groq RATE LIMITED.")
        elif res.status_code != 200:
            raise ProviderUnavailableError(f"Groq error ({res.status_code}): {res.text}")

        data = res.json()
        raw_text = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()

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
                f"Failed to validate Groq output against {response_model.__name__}: {e}",
                raw_output=raw_text,
            ) from e

        usage_data = data.get("usage", {})
        tokens_in = usage_data.get("prompt_tokens", 0)
        tokens_out = usage_data.get("completion_tokens", 0)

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
            data_destination="Groq Cloud",
            data_leaves_machine=True,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        model = request.model_id or self.default_model
        messages = []
        if request.system_prompt:
            messages.append({"role": "system", "content": request.system_prompt})
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        payload = {
            "model": model,
            "messages": messages,
            "temperature": request.temperature,
            "stream": True,
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            async with client.stream(
                "POST",
                f"{GROQ_BASE_URL}/chat/completions",
                headers=self._get_headers(),
                json=payload,
            ) as response:
                if response.status_code != 200:
                    raise ProviderUnavailableError(f"Groq stream returned {response.status_code}")
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data_str = line[6:].strip()
                        if data_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data_str)
                            delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
                            if delta:
                                yield delta
                        except Exception:
                            continue

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        raise ProviderUnavailableError("Embeddings are not supported on Groq LPU endpoints.")

    async def check_health(self) -> bool:
        if not self.is_configured:
            return False
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(
                    f"{GROQ_BASE_URL}/models",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
                return res.status_code == 200
        except Exception:
            return False
