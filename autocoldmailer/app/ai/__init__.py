"""
TAYO AI Subsystem Package
Master Engineering Directive V12.0
Provider-agnostic, free-first AI runtime gateway.
"""

from .bedrock import BedrockProvider
from .cost_tracker import CostTracker, cost_tracker
from .exceptions import (
    AIException,
    AIUnavailableError,
    BudgetExceededError,
    InferenceTimeoutError,
    KillSwitchActiveError,
    LocalRuntimeNotRunningError,
    ModelNotFoundError,
    ProviderAuthError,
    ProviderNotConfiguredError,
    ProviderUnavailableError,
    RateLimitExceededError,
    StructuredOutputValidationError,
)
from .gemini import GeminiProvider
from .groq import GroqProvider
from .health_service import ProviderHealthService, health_service
from .mock_provider import MockAIProvider
from .model_registry import ModelRegistry, registry
from .ollama import OllamaProvider
from .openrouter import OpenRouterProvider
from .prompt_manager import PromptManager, PromptTemplate, prompt_manager
from .provider import AIProvider
from .provider_registry import ProviderRegistry, provider_registry
from .routing import AIRouter, router
from .schemas import (
    AIStatusResponse,
    EmbeddingRequest,
    EmbeddingResponse,
    GenerationRequest,
    GenerationResponse,
    ModelCapability,
    PromptMessage,
    ProviderStatusInfo,
    StructuredGenerationRequest,
    StructuredGenerationResponse,
    TokenUsage,
)

__all__ = [
    "AIException",
    "AIProvider",
    "AIRouter",
    "AIStatusResponse",
    "AIUnavailableError",
    "BedrockProvider",
    "BudgetExceededError",
    "CostTracker",
    "EmbeddingRequest",
    "EmbeddingResponse",
    "GeminiProvider",
    "GenerationRequest",
    "GenerationResponse",
    "GroqProvider",
    "InferenceTimeoutError",
    "KillSwitchActiveError",
    "LocalRuntimeNotRunningError",
    "MockAIProvider",
    "ModelCapability",
    "ModelNotFoundError",
    "ModelRegistry",
    "OllamaProvider",
    "OpenRouterProvider",
    "PromptManager",
    "PromptMessage",
    "PromptTemplate",
    "ProviderAuthError",
    "ProviderHealthService",
    "ProviderNotConfiguredError",
    "ProviderRegistry",
    "ProviderStatusInfo",
    "ProviderUnavailableError",
    "RateLimitExceededError",
    "StructuredGenerationRequest",
    "StructuredGenerationResponse",
    "StructuredOutputValidationError",
    "TokenUsage",
    "cost_tracker",
    "health_service",
    "prompt_manager",
    "provider_registry",
    "registry",
    "router",
]
