"""
TAYO Dynamic Model Registry
Master Engineering Directive V12.0
Maintains inventory of supported models across Gemini, Ollama, OpenRouter, Groq, Bedrock, and Mock.
"""

import os

from .exceptions import ModelNotFoundError
from .schemas import ModelCapability


class ModelRegistry:
    """Registry maintaining multi-provider model inventory and capability descriptors."""

    def __init__(self):
        self._models: dict[str, ModelCapability] = {}
        self._aliases: dict[str, dict[str, str]] = {}
        self._register_default_models()
        self._configure_from_environment()

    def _register_default_models(self):
        # 1. Google Gemini Models (Free Developer API Tier)
        self.register_model(
            ModelCapability(
                model_id="gemini-2.0-flash",
                provider="gemini",
                display_name="Gemini 2.0 Flash",
                region="global",
                context_window=1048576,
                input_modalities=["text", "image", "audio"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=1,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="gemini-2.5-flash",
                provider="gemini",
                display_name="Gemini 2.5 Flash",
                region="global",
                context_window=1048576,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=2,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="gemini-1.5-flash",
                provider="gemini",
                display_name="Gemini 1.5 Flash",
                region="global",
                context_window=1000000,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=3,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="text-embedding-004",
                provider="gemini",
                display_name="Gemini Text Embedding",
                region="global",
                context_window=2048,
                input_modalities=["text"],
                output_modalities=["embedding"],
                reasoning_capability="STANDARD",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=False,
                supports_vision=False,
                supports_tools=False,
                supports_embedding=True,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=1,
            )
        )

        # 2. Local Ollama Models ($0.00 Local Runtime)
        self.register_model(
            ModelCapability(
                model_id="llama3.2",
                provider="ollama",
                display_name="Llama 3.2 (Local)",
                region="local",
                context_window=128000,
                input_modalities=["text"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=False,
                supports_tools=False,
                supports_embedding=False,
                free_tier=True,
                cost_mode="LOCAL_ZERO_COST",
                status="NOT TESTED",
                enabled=True,
                fallback_priority=1,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="all-minilm",
                provider="ollama",
                display_name="All-MiniLM Embedding (Local)",
                region="local",
                context_window=512,
                input_modalities=["text"],
                output_modalities=["embedding"],
                reasoning_capability="STANDARD",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=False,
                supports_vision=False,
                supports_tools=False,
                supports_embedding=True,
                free_tier=True,
                cost_mode="LOCAL_ZERO_COST",
                status="NOT TESTED",
                enabled=True,
                fallback_priority=1,
            )
        )

        # 3. OpenRouter Free Models
        self.register_model(
            ModelCapability(
                model_id="meta-llama/llama-3.2-3b-instruct:free",
                provider="openrouter",
                display_name="Llama 3.2 3B Instruct (Free)",
                region="global",
                context_window=131072,
                input_modalities=["text"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=False,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=1,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="google/gemini-2.0-flash-exp:free",
                provider="openrouter",
                display_name="Gemini 2.0 Flash Exp (Free)",
                region="global",
                context_window=1048576,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=2,
            )
        )

        # 4. Groq Ultra-Fast LPU Models
        self.register_model(
            ModelCapability(
                model_id="llama-3.3-70b-versatile",
                provider="groq",
                display_name="Llama 3.3 70B Versatile",
                region="global",
                context_window=128000,
                input_modalities=["text"],
                output_modalities=["text"],
                reasoning_capability="DEEP_REASONING",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=False,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=1,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="llama-3.1-8b-instant",
                provider="groq",
                display_name="Llama 3.1 8B Instant",
                region="global",
                context_window=128000,
                input_modalities=["text"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=False,
                supports_tools=True,
                supports_embedding=False,
                free_tier=True,
                cost_mode="FREE_TIER",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=2,
            )
        )

        # 5. Amazon Bedrock (Preserved as OPTIONAL / BLOCKED)
        self.register_model(
            ModelCapability(
                model_id="eu.anthropic.claude-3-5-sonnet-20240620-v1:0",
                provider="bedrock",
                display_name="Claude 3.5 Sonnet (Bedrock)",
                region="eu-north-1",
                context_window=200000,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="DEEP_REASONING",
                cost_class="MID_TIER",
                input_cost_per_1k_tokens=0.003,
                output_cost_per_1k_tokens=0.015,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=False,
                cost_mode="PAID",
                status="UNAVAILABLE",
                enabled=True,
                fallback_priority=1,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="eu.anthropic.claude-3-haiku-20240307-v1:0",
                provider="bedrock",
                display_name="Claude 3 Haiku (Bedrock)",
                region="eu-north-1",
                context_window=200000,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="FAST",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.00025,
                output_cost_per_1k_tokens=0.00125,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=False,
                free_tier=False,
                cost_mode="PAID",
                status="UNAVAILABLE",
                enabled=True,
                fallback_priority=2,
            )
        )
        self.register_model(
            ModelCapability(
                model_id="amazon.titan-embed-text-v2:0",
                provider="bedrock",
                display_name="Titan Embed Text v2 (Bedrock)",
                region="eu-north-1",
                context_window=8192,
                input_modalities=["text"],
                output_modalities=["embedding"],
                reasoning_capability="STANDARD",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.00002,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=False,
                supports_vision=False,
                supports_tools=False,
                supports_embedding=True,
                free_tier=False,
                cost_mode="PAID",
                status="UNAVAILABLE",
                enabled=True,
                fallback_priority=1,
            )
        )

        # 6. Mock Development Model
        self.register_model(
            ModelCapability(
                model_id="mock-model-v1",
                provider="mock",
                display_name="Mock AI Test Model",
                region="local",
                context_window=128000,
                input_modalities=["text", "image"],
                output_modalities=["text"],
                reasoning_capability="STANDARD",
                cost_class="ECONOMICAL",
                input_cost_per_1k_tokens=0.0,
                output_cost_per_1k_tokens=0.0,
                supports_structured_output=True,
                supports_vision=True,
                supports_tools=True,
                supports_embedding=True,
                free_tier=True,
                cost_mode="FREE",
                status="CONFIGURED",
                enabled=True,
                fallback_priority=99,
            )
        )

    def _configure_from_environment(self):
        """Build logical task mappings per provider."""
        self._aliases = {
            "gemini": {
                "FAST": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "EXTRACTION": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "CLASSIFICATION": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "REASONING": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "RESEARCH": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                "VISION": "gemini-3.5-flash-lite",
                "EMBEDDING": "text-embedding-004",
                "FALLBACK": "gemini-3.5-flash",
            },
            "ollama": {
                "FAST": os.getenv("OLLAMA_MODEL", "llama3.2"),
                "EXTRACTION": os.getenv("OLLAMA_MODEL", "llama3.2"),
                "CLASSIFICATION": os.getenv("OLLAMA_MODEL", "llama3.2"),
                "REASONING": os.getenv("OLLAMA_MODEL", "llama3.2"),
                "RESEARCH": os.getenv("OLLAMA_MODEL", "llama3.2"),
                "EMBEDDING": "all-minilm",
                "FALLBACK": "llama3.2",
            },
            "openrouter": {
                "FAST": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.2-3b-instruct:free"),
                "EXTRACTION": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.2-3b-instruct:free"),
                "CLASSIFICATION": "meta-llama/llama-3.2-3b-instruct:free",
                "REASONING": "meta-llama/llama-3.2-3b-instruct:free",
                "RESEARCH": "google/gemini-2.0-flash-exp:free",
                "VISION": "google/gemini-2.0-flash-exp:free",
                "FALLBACK": "meta-llama/llama-3.2-3b-instruct:free",
            },
            "groq": {
                "FAST": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
                "EXTRACTION": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
                "CLASSIFICATION": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
                "REASONING": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
                "RESEARCH": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
                "FALLBACK": os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
            },
            "bedrock": {
                "FAST": os.getenv("FAST_MODEL", "eu.anthropic.claude-3-haiku-20240307-v1:0"),
                "EXTRACTION": os.getenv("EXTRACTION_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0"),
                "CLASSIFICATION": os.getenv("FAST_MODEL", "eu.anthropic.claude-3-haiku-20240307-v1:0"),
                "REASONING": os.getenv("REASONING_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0"),
                "RESEARCH": os.getenv("RESEARCH_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0"),
                "VISION": os.getenv("VISION_MODEL", "eu.anthropic.claude-3-5-sonnet-20240620-v1:0"),
                "EMBEDDING": os.getenv("EMBEDDING_MODEL", "amazon.titan-embed-text-v2:0"),
                "FALLBACK": os.getenv("FALLBACK_MODEL", "amazon.nova-micro-v1:0"),
            },
            "mock": {
                "FAST": "mock-model-v1",
                "EXTRACTION": "mock-model-v1",
                "CLASSIFICATION": "mock-model-v1",
                "REASONING": "mock-model-v1",
                "RESEARCH": "mock-model-v1",
                "VISION": "mock-model-v1",
                "EMBEDDING": "mock-embed-v1",
                "FALLBACK": "mock-model-v1",
            },
        }

    def register_model(self, capability: ModelCapability):
        """Register or update a model capability."""
        self._models[capability.model_id] = capability

    def get_model(self, model_id: str) -> ModelCapability:
        """Retrieve model metadata by ID."""
        if model_id not in self._models:
            raise ModelNotFoundError(f"Model '{model_id}' is not registered in ModelRegistry.")
        return self._models[model_id]

    def get_model_for_alias(self, alias: str, provider: str = "gemini") -> str:
        """Resolve a logical capability alias to an active model ID for given provider."""
        provider_map = self._aliases.get(provider.lower(), self._aliases.get("mock", {}))
        return provider_map.get(alias.upper(), provider_map.get("FAST", "mock-model-v1"))

    def list_models(self, provider: str | None = None, enabled_only: bool = True) -> list[ModelCapability]:
        """List registered models with optional filtering."""
        models = list(self._models.values())
        if provider:
            models = [m for m in models if m.provider == provider]
        if enabled_only:
            models = [m for m in models if m.enabled]
        return sorted(models, key=lambda m: m.fallback_priority)

    def get_fallback_model(self, current_model_id: str) -> ModelCapability | None:
        """Find the next eligible fallback model within the same provider."""
        current = self._models.get(current_model_id)
        if not current:
            return None
        candidates = [
            m for m in self.list_models(provider=current.provider)
            if m.model_id != current_model_id and m.fallback_priority > current.fallback_priority
        ]
        return candidates[0] if candidates else None


# Global singleton instance
registry = ModelRegistry()
