"""
TAYO Intelligent AI Router
Master Engineering Directive V12.0
Provides task-aware, capability-based, privacy-first multi-provider routing and resilient fallback management.
GUARANTEES: Never silently falls back from real AI to mock AI.
"""

import logging
import os
import uuid
from collections.abc import AsyncIterator
from typing import TypeVar

from pydantic import BaseModel
from sqlalchemy.orm import Session

from .cost_tracker import cost_tracker
from .exceptions import (
    AIUnavailableError,
    ProviderNotConfiguredError,
)
from .model_registry import registry
from .provider import AIProvider
from .provider_registry import provider_registry
from .schemas import (
    EmbeddingRequest,
    EmbeddingResponse,
    GenerationRequest,
    GenerationResponse,
    StructuredGenerationResponse,
)

logger = logging.getLogger("tayo.ai.router")
T = TypeVar("T", bound=BaseModel)


class AIRouter:
    """Intelligently routes inference tasks across Gemini, Ollama, OpenRouter, Groq, Bedrock, and Mock."""

    TASK_FAST = "FAST"
    TASK_EXTRACTION = "EXTRACTION"
    TASK_CLASSIFICATION = "CLASSIFICATION"
    TASK_REASONING = "REASONING"
    TASK_RESEARCH = "RESEARCH"
    TASK_VISION = "VISION"
    TASK_EMBEDDING = "EMBEDDING"
    TASK_STRUCTURED_GENERATION = "STRUCTURED_GENERATION"
    TASK_FALLBACK = "FALLBACK"
    TASK_PRIVATE_EXTRACTION = "PRIVATE_EXTRACTION"

    def __init__(self):
        pass

    @property
    def is_mock_mode_explicit(self) -> bool:
        """True only if mock is explicitly requested in environment."""
        val = os.getenv("USE_MOCK_AI", "false").lower()
        provider_env = os.getenv("AI_PROVIDER", "").lower()
        return val in ["true", "1", "yes"] or provider_env == "mock"

    @property
    def default_provider_name(self) -> str:
        """Determines default active provider."""
        if self.is_mock_mode_explicit:
            return "mock"
        env_provider = os.getenv("AI_PROVIDER", "gemini").lower()
        return env_provider

    def get_provider(self, provider_name: str | None = None) -> AIProvider:
        """Retrieve provider instance. Raises ProviderNotConfiguredError if not found."""
        name = (provider_name or self.default_provider_name).lower()
        provider = provider_registry.get(name)
        if not provider:
            if self.is_mock_mode_explicit:
                return provider_registry.get_or_raise("mock")
            raise ProviderNotConfiguredError(f"Requested AI provider '{name}' is not configured.")
        return provider

    def determine_best_provider(
        self,
        task_type: str,
        requires_privacy: bool = False,
        preferred_provider: str | None = None,
    ) -> str:
        """
        Capability-based provider selection adhering to Directive 16 & 17:
        1. Privacy first: Ollama local runtime if healthy.
        2. Fast/Classification: Groq -> Gemini -> OpenRouter.
        3. Extraction/Reasoning/Research: Gemini -> Groq -> OpenRouter -> Ollama.
        4. Vision: Gemini -> OpenRouter.
        """
        if self.is_mock_mode_explicit:
            return "mock"

        if preferred_provider and provider_registry.is_configured(preferred_provider):
            return preferred_provider

        # 1. Privacy-critical tasks
        if requires_privacy or task_type == self.TASK_PRIVATE_EXTRACTION:
            ollama = provider_registry.get("ollama")
            if ollama and provider_registry.is_configured("ollama"):
                return "ollama"

        # 2. Fast / Low-latency classifications
        if task_type in [self.TASK_FAST, self.TASK_CLASSIFICATION]:
            for p in ["groq", "gemini", "openrouter", "ollama"]:
                if provider_registry.is_configured(p):
                    return p

        # 3. Vision tasks
        if task_type == self.TASK_VISION:
            for p in ["gemini", "openrouter"]:
                if provider_registry.is_configured(p):
                    return p

        # 4. Standard reasoning / extraction / research
        default_pref = os.getenv("AI_PROVIDER", "gemini").lower()
        candidate_order = [default_pref, "gemini", "groq", "openrouter", "ollama"]
        # Deduplicate preserving order
        seen: set[str] = set()
        deduped: list[str] = []
        for p in candidate_order:
            if p not in seen:
                seen.add(p)
                deduped.append(p)

        for p in deduped:
            if p != "mock" and provider_registry.is_configured(p):
                return p

        # If bedrock is explicitly configured and not blocked
        if provider_registry.is_configured("bedrock"):
            return "bedrock"

        # If nothing is configured
        return default_pref

    def get_fallback_chain(self, current_provider: str, task_type: str) -> list[str]:
        """Compile ordered real fallback candidates excluding mock."""
        chain_candidates = ["gemini", "groq", "openrouter", "ollama"]
        return [p for p in chain_candidates if p != current_provider and provider_registry.is_configured(p)]

    def resolve_model_for_task(self, task_type: str, provider_name: str) -> str:
        """Map task category to optimal registered model ID for provider."""
        return registry.get_model_for_alias(task_type, provider=provider_name)

    async def generate(
        self,
        request: GenerationRequest,
        task_type: str = TASK_FAST,
        db: Session | None = None,
    ) -> GenerationResponse:
        """Route text generation with budget checks, resilient real fallback, and telemetry."""
        if not request.request_id:
            request.request_id = str(uuid.uuid4())

        # Determine target provider
        provider_name = self.determine_best_provider(
            task_type=task_type,
            requires_privacy=request.requires_privacy,
            preferred_provider=self.default_provider_name if not self.is_mock_mode_explicit else "mock",
        )
        provider = self.get_provider(provider_name)

        model_id = request.model_id or self.resolve_model_for_task(task_type, provider_name)
        request.model_id = model_id

        # 1. Budget & Kill Switch Gate
        cost_tracker.pre_execution_check(
            predicted_tokens=request.max_tokens,
            model_id=model_id,
            db=db,
        )

        # 2. Execution with Fallback Chain
        response = None
        fallback_used = False
        last_error = None

        try:
            response = await provider.generate(request)
        except Exception as primary_err:
            last_error = primary_err
            logger.warning(f"Primary AI provider '{provider_name}' failed: {primary_err}")

            if provider_name == "mock" or self.is_mock_mode_explicit:
                raise primary_err

            # Try fallback chain among REAL configured providers
            fallback_providers = self.get_fallback_chain(provider_name, task_type)
            for alt_name in fallback_providers:
                try:
                    alt_provider = self.get_provider(alt_name)
                    alt_model = self.resolve_model_for_task(task_type, alt_name)
                    request.model_id = alt_model
                    logger.info(f"Retrying request with fallback provider '{alt_name}' (model: {alt_model})")
                    response = await alt_provider.generate(request)
                    fallback_used = True
                    break
                except Exception as alt_err:
                    logger.warning(f"Fallback provider '{alt_name}' also failed: {alt_err}")
                    last_error = alt_err

            if response is None:
                raise AIUnavailableError(
                    f"AI_UNAVAILABLE: All configured real AI providers failed. "
                    f"Last error: {last_error}. MockAI is blocked from masquerading as real AI."
                ) from primary_err

        # 3. Telemetry Accounting
        cost_tracker.record_usage(
            request_id=request.request_id,
            model_id=response.model_id,
            provider=response.provider,
            tokens_in=response.usage.tokens_in,
            tokens_out=response.usage.tokens_out,
            latency_ms=response.latency_ms,
            user_id=request.user_id,
            organization_id=request.organization_id,
            agent_run_id=request.agent_id,
            db=db,
            task=task_type,
            capability=task_type,
            cost_mode=response.cost_mode,
            status="SUCCESS",
            fallback_used=fallback_used,
            data_destination=response.data_destination,
            data_leaves_machine=response.data_leaves_machine,
        )

        return response

    async def generate_structured(
        self,
        request: GenerationRequest,
        response_model: type[T],
        task_type: str = TASK_EXTRACTION,
        db: Session | None = None,
    ) -> StructuredGenerationResponse[T]:
        """Route structured generation with validation, schema repair, and real fallback."""
        if not request.request_id:
            request.request_id = str(uuid.uuid4())

        provider_name = self.determine_best_provider(
            task_type=task_type,
            requires_privacy=request.requires_privacy,
            preferred_provider=self.default_provider_name if not self.is_mock_mode_explicit else "mock",
        )
        provider = self.get_provider(provider_name)

        model_id = request.model_id or self.resolve_model_for_task(task_type, provider_name)
        request.model_id = model_id

        cost_tracker.pre_execution_check(
            predicted_tokens=request.max_tokens,
            model_id=model_id,
            db=db,
        )

        structured_resp = None
        fallback_used = False
        last_error = None

        try:
            structured_resp = await provider.generate_structured(request, response_model)
        except Exception as primary_err:
            last_error = primary_err
            logger.warning(f"Primary structured extraction with '{provider_name}' failed: {primary_err}")

            if provider_name == "mock" or self.is_mock_mode_explicit:
                raise primary_err

            # Try fallback chain
            fallback_providers = self.get_fallback_chain(provider_name, task_type)
            for alt_name in fallback_providers:
                try:
                    alt_provider = self.get_provider(alt_name)
                    alt_model = self.resolve_model_for_task(task_type, alt_name)
                    request.model_id = alt_model
                    logger.info(f"Retrying structured extraction with fallback provider '{alt_name}'")
                    structured_resp = await alt_provider.generate_structured(request, response_model)
                    fallback_used = True
                    break
                except Exception as alt_err:
                    logger.warning(f"Fallback '{alt_name}' structured extraction failed: {alt_err}")
                    last_error = alt_err

            if structured_resp is None:
                raise AIUnavailableError(
                    f"AI_UNAVAILABLE: Structured generation failed across all available providers. "
                    f"Last error: {last_error}."
                ) from primary_err

        cost_tracker.record_usage(
            request_id=request.request_id,
            model_id=structured_resp.model_id,
            provider=structured_resp.provider,
            tokens_in=structured_resp.usage.tokens_in,
            tokens_out=structured_resp.usage.tokens_out,
            latency_ms=structured_resp.latency_ms,
            user_id=request.user_id,
            organization_id=request.organization_id,
            agent_run_id=request.agent_id,
            db=db,
            task=task_type,
            capability="STRUCTURED_OUTPUT",
            cost_mode=structured_resp.cost_mode,
            status="SUCCESS",
            fallback_used=fallback_used,
            validation_result="VALIDATED",
            data_destination=structured_resp.data_destination,
            data_leaves_machine=structured_resp.data_leaves_machine,
        )

        return structured_resp

    async def stream(
        self,
        request: GenerationRequest,
        task_type: str = TASK_FAST,
    ) -> AsyncIterator[str]:
        """Stream generated tokens."""
        provider_name = self.determine_best_provider(task_type=task_type, requires_privacy=request.requires_privacy)
        provider = self.get_provider(provider_name)
        request.model_id = request.model_id or self.resolve_model_for_task(task_type, provider_name)
        async for chunk in provider.stream(request):
            yield chunk

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        """Route vector embedding requests."""
        # Check providers supporting embeddings
        for p_name in ["gemini", "ollama", "bedrock", "mock"]:
            if self.is_mock_mode_explicit and p_name == "mock":
                return await self.get_provider("mock").embed(request)
            if p_name != "mock" and provider_registry.is_configured(p_name):
                return await self.get_provider(p_name).embed(request)

        if self.is_mock_mode_explicit:
            return await self.get_provider("mock").embed(request)

        raise AIUnavailableError("No embedding provider is configured. Configure GEMINI_API_KEY or local Ollama.")


# Global singleton instance
router = AIRouter()
