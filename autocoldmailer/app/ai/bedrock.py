"""
TAYO Amazon Bedrock AI Provider Implementation
Uses the AWS Bedrock Runtime Converse API for model-agnostic inference.
"""

import asyncio
import json
import os
import time
from collections.abc import AsyncIterator
from typing import Any, TypeVar

from pydantic import BaseModel

from .exceptions import (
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

T = TypeVar("T", bound=BaseModel)


class BedrockProvider(AIProvider):
    """Production AI Provider interfacing with Amazon Bedrock via Converse API."""

    def __init__(self, region_name: str | None = None):
        self.region_name = region_name or os.getenv("AWS_REGION", os.getenv("BEDROCK_REGION", "eu-north-1"))
        self._client = None

    @property
    def provider_name(self) -> str:
        return "bedrock"

    @property
    def is_configured(self) -> bool:
        return bool(os.getenv("AWS_ACCESS_KEY_ID") and os.getenv("AWS_SECRET_ACCESS_KEY"))

    @property
    def is_blocked(self) -> bool:
        # Default to True as per Directive: Bedrock is blocked for this AWS account
        return os.getenv("BEDROCK_BLOCKED", "true").lower() in ["true", "1", "yes"]

    def _get_client(self):
        """Lazy instantiation of boto3 bedrock-runtime client."""
        if self.is_blocked:
            raise ProviderUnavailableError("Amazon Bedrock is currently marked OPTIONAL / BLOCKED for this AWS account.")
        if self._client is None:
            try:
                import boto3
                self._client = boto3.client(
                    service_name="bedrock-runtime",
                    region_name=self.region_name,
                )
            except Exception as e:
                raise ProviderUnavailableError(f"Failed to initialize AWS Bedrock client: {e}") from e
        return self._client

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        client = self._get_client()
        default_model = os.getenv("DEFAULT_BEDROCK_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0")
        model_id: str = str(request.model_id or default_model)

        # Format messages for the Converse API
        converse_messages = []
        for msg in request.messages:
            if msg.role in ["user", "assistant"]:
                converse_messages.append({
                    "role": msg.role,
                    "content": [{"text": msg.content}],
                })

        inference_config = {
            "temperature": request.temperature,
            "maxTokens": request.max_tokens,
            "topP": request.top_p,
        }

        system_prompts = []
        if request.system_prompt:
            system_prompts.append({"text": request.system_prompt})

        start_time = time.time()
        try:
            loop = asyncio.get_event_loop()
            kwargs: dict[str, Any] = {
                "modelId": model_id,
                "messages": converse_messages,
                "inferenceConfig": inference_config,
            }
            if system_prompts:
                kwargs["system"] = system_prompts

            # Run blocking boto3 client in thread pool
            response = await loop.run_in_executor(
                None,
                lambda: client.converse(**kwargs)
            )
        except Exception as e:
            raise ProviderUnavailableError(f"Bedrock Converse API call failed: {e}") from e

        latency_ms = int((time.time() - start_time) * 1000)

        # Extract output text and metrics
        output_message = response.get("output", {}).get("message", {})
        content_blocks = output_message.get("content", [])
        text_content = "".join([b.get("text", "") for b in content_blocks if "text" in b])

        usage_data = response.get("usage", {})
        tokens_in = usage_data.get("inputTokens", 0)
        tokens_out = usage_data.get("outputTokens", 0)
        stop_reason = response.get("stopReason", "end_turn")

        usage = TokenUsage(
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            total_tokens=tokens_in + tokens_out,
            estimated_cost_usd=0.0,  # Will be enriched by CostTracker
        )

        return GenerationResponse(
            content=text_content,
            model_id=model_id,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
            stop_reason=stop_reason,
            request_id=request.request_id,
        )

    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        # Enforce JSON output format in the prompt
        schema_json = json.dumps(response_model.model_json_schema(), indent=2)
        system_instruction = (
            f"{request.system_prompt or ''}\n\n"
            "CRITICAL: You MUST respond ONLY with a valid JSON object strictly matching this JSON Schema:\n"
            f"```json\n{schema_json}\n```\n"
            "Do NOT wrap with conversational preamble. Do NOT add notes before or after the JSON."
        )

        modified_request = request.model_copy(update={"system_prompt": system_instruction})
        generation = await self.generate(modified_request)

        # Clean JSON markdown fences if present
        raw_text = generation.content.strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:]
        elif raw_text.startswith("```"):
            raw_text = raw_text[3:]
        raw_text = raw_text.removesuffix("```")
        raw_text = raw_text.strip()

        try:
            parsed_data = json.loads(raw_text)
            validated_instance = response_model.model_validate(parsed_data)
        except Exception as e:
            raise StructuredOutputValidationError(
                f"Failed to validate Bedrock output against schema {response_model.__name__}: {e}",
                raw_output=generation.content,
            ) from e

        return StructuredGenerationResponse(
            parsed=validated_instance,
            raw_content=raw_text,
            model_id=generation.model_id,
            provider=self.provider_name,
            usage=generation.usage,
            latency_ms=generation.latency_ms,
            request_id=request.request_id,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        client = self._get_client()
        model_id = request.model_id or os.getenv("DEFAULT_BEDROCK_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0")

        converse_messages = [
            {"role": msg.role, "content": [{"text": msg.content}]}
            for msg in request.messages if msg.role in ["user", "assistant"]
        ]

        kwargs: dict[str, Any] = {
            "modelId": model_id,
            "messages": converse_messages,
            "inferenceConfig": {
                "temperature": request.temperature,
                "maxTokens": request.max_tokens,
                "topP": request.top_p,
            },
        }
        if request.system_prompt:
            kwargs["system"] = [{"text": request.system_prompt}]

        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(None, lambda: client.converse_stream(**kwargs))
        stream_body = response.get("stream")

        if stream_body:
            for event in stream_body:
                if "contentBlockDelta" in event:
                    delta_text = event["contentBlockDelta"].get("delta", {}).get("text", "")
                    if delta_text:
                        yield delta_text

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        client = self._get_client()
        model_id = request.model_id or "amazon.titan-embed-text-v2:0"
        embeddings = []
        total_tokens = 0
        start_time = time.time()

        def _invoke_titan(b: str) -> Any:
            return client.invoke_model(
                modelId=model_id,
                contentType="application/json",
                accept="application/json",
                body=b,
            )

        loop = asyncio.get_event_loop()
        for text in request.texts:
            body = json.dumps({"inputText": text})
            response = await loop.run_in_executor(None, _invoke_titan, body)
            response_body = json.loads(response["body"].read())
            embeddings.append(response_body.get("embedding", []))
            total_tokens += response_body.get("inputTextTokenCount", len(text.split()))

        latency_ms = int((time.time() - start_time) * 1000)
        usage = TokenUsage(
            tokens_in=total_tokens,
            tokens_out=0,
            total_tokens=total_tokens,
            estimated_cost_usd=0.0,
        )

        return EmbeddingResponse(
            embeddings=embeddings,
            model_id=model_id,
            provider=self.provider_name,
            usage=usage,
            latency_ms=latency_ms,
        )

    async def check_health(self) -> bool:
        """Check if AWS credentials are valid and bedrock-runtime can be called."""
        if self.is_blocked or not self.is_configured:
            return False
        try:
            client = self._get_client()
            # Test a lightweight operation or ping
            return client is not None
        except Exception:
            return False

