"""
TAYO OpenRouter AI Provider Implementation
Master Engineering Directive V12.0
Interfaces with OpenRouter multi-model gateway with free-model support and local quota tracking.
"""

import json
import logging
import os
import time
from collections.abc import AsyncIterator
from datetime import UTC, date, datetime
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

logger = logging.getLogger("tayo.ai.openrouter")
T = TypeVar("T", bound=BaseModel)

DEFAULT_OPENROUTER_MODEL = "apodex/apodex-1.1-mini:free"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"


class OpenRouterProvider(AIProvider):
    """
    OpenRouter Provider supporting free models (e.g. Llama 3.2, Gemini Flash Free)
    with strict local quota enforcement (50 free req/day).
    """

    def __init__(self, api_key: str | None = None, model_id: str | None = None):
        self._api_key = api_key
        self.default_model = model_id or os.getenv("OPENROUTER_MODEL", DEFAULT_OPENROUTER_MODEL)
        self.daily_limit = int(os.getenv("OPENROUTER_DAILY_LIMIT", "50"))
        self._requests_today = 0
        self._last_day: date = datetime.now(UTC).date()

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("OPENROUTER_API_KEY")

    @property
    def provider_name(self) -> str:
        return "openrouter"

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    def _check_and_reset_quota(self):
        today = datetime.now(UTC).date()
        if today != self._last_day:
            self._last_day = today
            self._requests_today = 0

    def _get_api_key_or_raise(self) -> str:
        key = self.api_key
        if not key or not key.strip():
            raise ProviderNotConfiguredError(
                "OpenRouter is NOT CONFIGURED: OPENROUTER_API_KEY environment variable is missing. "
                "Set OPENROUTER_API_KEY in your local .env to access OpenRouter free/paid models."
            )
        return key.strip()

    def _get_headers(self) -> dict[str, str]:
        key = self._get_api_key_or_raise()
        return {
            "Authorization": f"Bearer {key}",
            "HTTP-Referer": "https://tayo.ai",
            "X-Title": "TAYO Opportunity Intelligence Engine",
            "Content-Type": "application/json",
        }

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        self._check_and_reset_quota()
        model = request.model_id or self.default_model

        # Guardrail on free plan daily limit
        is_free_model = ":free" in model or model == "openrouter/free"
        if is_free_model and self._requests_today >= self.daily_limit:
            raise RateLimitExceededError(
                f"OpenRouter free-tier daily quota reached ({self._requests_today}/{self.daily_limit} requests). "
                "Switch to another provider or wait for quota reset."
            )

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
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(
                    f"{OPENROUTER_BASE_URL}/chat/completions",
                    headers=self._get_headers(),
                    json=payload,
                )
        except Exception as e:
            raise ProviderUnavailableError(f"OpenRouter request failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code == 401:
            raise ProviderAuthError("OpenRouter AUTH FAILED (401): Invalid API key.")
        elif res.status_code == 429:
            raise RateLimitExceededError(f"OpenRouter RATE LIMITED (429): {res.text}")
        elif res.status_code != 200:
            raise ProviderUnavailableError(f"OpenRouter error ({res.status_code}): {res.text}")

        data = res.json()
        choices = data.get("choices", [])
        if not choices:
            raise ProviderUnavailableError("OpenRouter returned no completion choices.")

        msg = choices[0].get("message", {})
        content = msg.get("content") or msg.get("reasoning") or ""
        usage_data = data.get("usage", {})
        tokens_in = usage_data.get("prompt_tokens", 0)
        tokens_out = usage_data.get("completion_tokens", 0)

        self._requests_today += 1
        cost_mode = "FREE_TIER" if is_free_model else "PAID"

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0 if cost_mode == "FREE_TIER" else 0.0,
            cost_mode=cost_mode,
        )

        return GenerationResponse(
            content=content,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            stop_reason=choices[0].get("finish_reason", "stop"),
            request_id=request.request_id,
            cost_mode=cost_mode,
            data_destination="OpenRouter Cloud",
            data_leaves_machine=True,
        )

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        self._check_and_reset_quota()
        model = request.model_id or self.default_model

        is_free_model = ":free" in model or model == "openrouter/free"
        if is_free_model and self._requests_today >= self.daily_limit:
            raise RateLimitExceededError("OpenRouter free tier limit reached.")

        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        system_instruction = (
            f"{request.system_prompt or ''}\n\n"
            "CRITICAL: You MUST respond ONLY with a valid JSON object matching this JSON Schema:\n"
            f"```json\n{schema_json}\n```\n"
            "Do NOT wrap with markdown preamble. Output strictly valid JSON."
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
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(
                    f"{OPENROUTER_BASE_URL}/chat/completions",
                    headers=self._get_headers(),
                    json=payload,
                )
        except Exception as e:
            raise ProviderUnavailableError(f"OpenRouter structured call failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code in [401, 403]:
            raise ProviderAuthError("OpenRouter AUTH FAILED.")
        elif res.status_code == 429:
            raise RateLimitExceededError("OpenRouter RATE LIMITED.")
        elif res.status_code != 200:
            raise ProviderUnavailableError(f"OpenRouter returned {res.status_code}: {res.text}")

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
                f"Failed to validate OpenRouter output against {response_model.__name__}: {e}",
                raw_output=raw_text,
            ) from e

        usage_data = data.get("usage", {})
        tokens_in = usage_data.get("prompt_tokens", 0)
        tokens_out = usage_data.get("completion_tokens", 0)

        self._requests_today += 1
        cost_mode = "FREE_TIER" if is_free_model else "PAID"

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,
            cost_mode=cost_mode,
        )

        return StructuredGenerationResponse(
            parsed=validated_instance,
            raw_content=raw_text,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            request_id=request.request_id,
            cost_mode=cost_mode,
            data_destination="OpenRouter Cloud",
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

        async with httpx.AsyncClient(timeout=60.0) as client:
            async with client.stream(
                "POST",
                f"{OPENROUTER_BASE_URL}/chat/completions",
                headers=self._get_headers(),
                json=payload,
            ) as response:
                if response.status_code != 200:
                    raise ProviderUnavailableError(f"OpenRouter stream returned {response.status_code}")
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
        raise ProviderUnavailableError("Embeddings are not supported directly on OpenRouter standard endpoints.")

    async def check_health(self) -> bool:
        if not self.is_configured:
            return False
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(
                    f"{OPENROUTER_BASE_URL}/auth/key",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
                return res.status_code == 200
        except Exception:
            return False
