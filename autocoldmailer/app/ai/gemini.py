"""
TAYO Google Gemini AI Provider Implementation
Master Engineering Directive V12.0
Interfaces with Google Generative Language API (v1beta) using official REST specifications.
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

logger = logging.getLogger("tayo.ai.gemini")
T = TypeVar("T", bound=BaseModel)

DEFAULT_GEMINI_MODEL = "gemini-3.8-flash"
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"


class GeminiProvider(AIProvider):
    """
    Production-grade Google Gemini AI Provider.
    Supports free-tier usage, structured JSON schemas, streaming, embeddings, and health monitoring.
    """

    def __init__(self, api_key: str | None = None, model_id: str | None = None):
        self._api_key = api_key
        self.default_model = model_id or os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
        self.cost_mode = os.getenv("GEMINI_COST_MODE", "FREE_TIER")  # FREE_TIER or PAID
        self.daily_request_limit = int(os.getenv("GEMINI_DAILY_LIMIT", "1500"))
        self._requests_today = 0

    @property
    def api_key(self) -> str | None:
        return self._api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

    @property
    def provider_name(self) -> str:
        return "gemini"

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    def _get_api_key_or_raise(self) -> str:
        key = self.api_key
        if not key or not key.strip():
            raise ProviderNotConfiguredError(
                "Gemini is NOT CONFIGURED: GEMINI_API_KEY environment variable is missing. "
                "Configure GEMINI_API_KEY in your local .env to enable Google Gemini inference."
            )
        return key.strip()

    def _convert_messages(self, request: GenerationRequest) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
        """Convert TAYO prompt messages to Gemini contents and system instruction."""
        contents: list[dict[str, Any]] = []
        system_instruction: dict[str, Any] | None = None

        if request.system_prompt:
            system_instruction = {"parts": [{"text": request.system_prompt}]}

        for msg in request.messages:
            if msg.role == "system":
                system_instruction = {"parts": [{"text": msg.content}]}
            elif msg.role in ["user", "assistant"]:
                role = "user" if msg.role == "user" else "model"
                contents.append({
                    "role": role,
                    "parts": [{"text": msg.content}],
                })

        if not contents:
            contents.append({"role": "user", "parts": [{"text": "Hello"}]})

        return contents, system_instruction

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        api_key = self._get_api_key_or_raise()
        model = request.model_id or self.default_model

        contents, system_instruction = self._convert_messages(request)

        generation_config: dict[str, Any] = {
            "temperature": request.temperature,
            "maxOutputTokens": request.max_tokens,
            "topP": request.top_p,
        }

        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": generation_config,
        }
        if system_instruction:
            payload["systemInstruction"] = system_instruction

        url = f"{GEMINI_BASE_URL}/models/{model}:generateContent?key={api_key}"
        start_time = time.time()

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(url, json=payload)
        except httpx.TimeoutException as e:
            raise ProviderUnavailableError(f"Gemini API request timed out: {e}") from e
        except Exception as e:
            raise ProviderUnavailableError(f"Gemini network error: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code == 400:
            error_data = res.json().get("error", {})
            msg = error_data.get("message", res.text)
            if "API_KEY_INVALID" in msg or "key not valid" in msg.lower():
                raise ProviderAuthError(f"Gemini AUTH FAILED: Invalid API key: {msg}")
            raise ProviderUnavailableError(f"Gemini Bad Request: {msg}")
        elif res.status_code in [401, 403]:
            raise ProviderAuthError(f"Gemini AUTH FAILED ({res.status_code}): {res.text}")
        elif res.status_code == 429:
            raise RateLimitExceededError(f"Gemini RATE LIMITED (429): Quota exceeded. {res.text}")
        elif res.status_code != 200:
            raise ProviderUnavailableError(f"Gemini API error ({res.status_code}): {res.text}")

        data = res.json()
        candidates = data.get("candidates", [])
        if not candidates:
            raise ProviderUnavailableError("Gemini returned no response candidates.")

        first_cand = candidates[0]
        content_parts = first_cand.get("content", {}).get("parts", [])
        text_content = "".join([p.get("text", "") for p in content_parts])
        stop_reason = first_cand.get("finishReason", "STOP")

        usage_meta = data.get("usageMetadata", {})
        tokens_in = usage_meta.get("promptTokenCount", 0)
        tokens_out = usage_meta.get("candidatesTokenCount", 0)
        total_tokens = usage_meta.get("totalTokenCount", tokens_in + tokens_out)

        self._requests_today += 1

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=total_tokens,
            estimated_cost_usd=0.0 if self.cost_mode == "FREE_TIER" else 0.0,
            cost_mode=self.cost_mode,
        )

        return GenerationResponse(
            content=text_content,
            model_id=model,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            stop_reason=stop_reason,
            request_id=request.request_id,
            cost_mode=self.cost_mode,
            data_destination="Google Gemini Cloud (API)",
            data_leaves_machine=True,
        )

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        api_key = self._get_api_key_or_raise()
        model = request.model_id or self.default_model

        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        system_instruction_text = (
            f"{request.system_prompt or ''}\n\n"
            "CRITICAL: You MUST respond ONLY with a valid JSON object matching this JSON Schema:\n"
            f"```json\n{schema_json}\n```\n"
            "Do NOT wrap with markdown preamble or explanation. Output pure JSON."
        )

        contents, _ = self._convert_messages(request)
        generation_config: dict[str, Any] = {
            "temperature": request.temperature,
            "maxOutputTokens": request.max_tokens,
            "topP": request.top_p,
            "responseMimeType": "application/json",
        }

        payload: dict[str, Any] = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_instruction_text}]},
            "generationConfig": generation_config,
        }

        url = f"{GEMINI_BASE_URL}/models/{model}:generateContent?key={api_key}"
        start_time = time.time()

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(url, json=payload)
        except Exception as e:
            raise ProviderUnavailableError(f"Gemini structured generation failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        if res.status_code != 200:
            if res.status_code in [401, 403]:
                raise ProviderAuthError(f"Gemini AUTH FAILED: {res.text}")
            elif res.status_code == 429:
                raise RateLimitExceededError(f"Gemini RATE LIMITED: {res.text}")
            raise ProviderUnavailableError(f"Gemini API returned {res.status_code}: {res.text}")

        data = res.json()
        candidates = data.get("candidates", [])
        if not candidates:
            raise ProviderUnavailableError("Gemini returned no candidates.")

        raw_text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()

        # Clean JSON markdown fences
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
                f"Failed to validate Gemini output against {response_model.__name__}: {e}",
                raw_output=raw_text,
            ) from e

        usage_meta = data.get("usageMetadata", {})
        tokens_in = usage_meta.get("promptTokenCount", 0)
        tokens_out = usage_meta.get("candidatesTokenCount", 0)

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
            data_destination="Google Gemini Cloud (API)",
            data_leaves_machine=True,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        api_key = self._get_api_key_or_raise()
        model = request.model_id or self.default_model
        contents, system_instruction = self._convert_messages(request)

        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": {
                "temperature": request.temperature,
                "maxOutputTokens": request.max_tokens,
                "topP": request.top_p,
            },
        }
        if system_instruction:
            payload["systemInstruction"] = system_instruction

        url = f"{GEMINI_BASE_URL}/models/{model}:streamGenerateContent?key={api_key}&alt=sse"

        async with httpx.AsyncClient(timeout=60.0) as client:
            async with client.stream("POST", url, json=payload) as response:
                if response.status_code != 200:
                    raise ProviderUnavailableError(f"Gemini stream returned {response.status_code}")
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        json_str = line[6:].strip()
                        if not json_str:
                            continue
                        try:
                            chunk = json.loads(json_str)
                            candidates = chunk.get("candidates", [])
                            if candidates:
                                parts = candidates[0].get("content", {}).get("parts", [])
                                for p in parts:
                                    text = p.get("text", "")
                                    if text:
                                        yield text
                        except Exception:
                            continue

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        api_key = self._get_api_key_or_raise()
        model = request.model_id or "text-embedding-004"
        embeddings: list[list[float]] = []
        total_tokens = 0
        start_time = time.time()

        async with httpx.AsyncClient(timeout=30.0) as client:
            for text in request.texts:
                url = f"{GEMINI_BASE_URL}/models/{model}:embedContent?key={api_key}"
                payload = {
                    "model": f"models/{model}",
                    "content": {"parts": [{"text": text}]},
                }
                res = await client.post(url, json=payload)
                if res.status_code != 200:
                    raise ProviderUnavailableError(f"Gemini embedding failed ({res.status_code}): {res.text}")
                data = res.json()
                vec = data.get("embedding", {}).get("values", [])
                embeddings.append(vec)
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
            data_destination="Google Gemini Cloud (API)",
            data_leaves_machine=True,
        )

    async def check_health(self) -> bool:
        if not self.is_configured:
            return False
        key = self.api_key
        try:
            url = f"{GEMINI_BASE_URL}/models?key={key}"
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(url)
                return res.status_code == 200
        except Exception:
            return False
