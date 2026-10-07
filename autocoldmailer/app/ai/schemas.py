"""
TAYO AI Subsystem Schemas
Master Engineering Directive V12.0
"""

from datetime import UTC, datetime
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T", bound=BaseModel)


def utc_now() -> datetime:
    return datetime.now(UTC)


class PromptMessage(BaseModel):
    role: str = Field(..., description="Role: 'user', 'assistant', or 'system'")
    content: str = Field(..., description="Message text content")


class TokenUsage(BaseModel):
    tokens_in: int = 0
    tokens_out: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0
    cost_mode: str = "FREE_TIER"  # FREE, FREE_TIER, LOCAL_ZERO_COST, PAID, UNKNOWN


class GenerationRequest(BaseModel):
    messages: list[PromptMessage]
    model_id: str | None = None
    system_prompt: str | None = None
    temperature: float = 0.2
    max_tokens: int = 2048
    top_p: float = 0.95
    user_id: str | None = None
    organization_id: str | None = None
    agent_id: str | None = None
    workflow_id: str | None = None
    request_id: str | None = None
    task_type: str | None = None
    requires_privacy: bool = False


class GenerationResponse(BaseModel):
    content: str
    model_id: str
    provider: str
    usage: TokenUsage
    latency_ms: int
    stop_reason: str | None = None
    request_id: str | None = None
    cost_mode: str = "FREE_TIER"
    data_destination: str = "external_cloud"
    data_leaves_machine: bool = True
    created_at: datetime = Field(default_factory=utc_now)


class StructuredGenerationRequest(GenerationRequest):
    output_schema: dict[str, Any] = Field(..., description="JSON Schema for target structured response")


class StructuredGenerationResponse(BaseModel, Generic[T]):
    parsed: T
    raw_content: str
    model_id: str
    provider: str
    usage: TokenUsage
    latency_ms: int
    request_id: str | None = None
    cost_mode: str = "FREE_TIER"
    data_destination: str = "external_cloud"
    data_leaves_machine: bool = True
    created_at: datetime = Field(default_factory=utc_now)


class EmbeddingRequest(BaseModel):
    texts: list[str]
    model_id: str | None = None
    user_id: str | None = None
    organization_id: str | None = None


class EmbeddingResponse(BaseModel):
    embeddings: list[list[float]]
    model_id: str
    provider: str
    usage: TokenUsage
    latency_ms: int
    cost_mode: str = "FREE_TIER"
    data_destination: str = "external_cloud"
    data_leaves_machine: bool = True


class ModelCapability(BaseModel):
    model_id: str
    provider: str
    display_name: str | None = None
    region: str = "global"
    context_window: int = 128000
    input_modalities: list[str] = ["text"]
    output_modalities: list[str] = ["text"]
    reasoning_capability: str = "STANDARD"  # FAST, STANDARD, DEEP_REASONING
    cost_class: str = "ECONOMICAL"  # ECONOMICAL, MID_TIER, EXPENSIVE
    input_cost_per_1k_tokens: float = 0.0
    output_cost_per_1k_tokens: float = 0.0
    supports_structured_output: bool = True
    supports_vision: bool = False
    supports_tools: bool = False
    supports_embedding: bool = False
    free_tier: bool = True
    cost_mode: str = "FREE_TIER"
    status: str = "CONFIGURED"  # REAL, VERIFIED, CONFIGURED, NOT TESTED, UNAVAILABLE
    enabled: bool = True
    fallback_priority: int = 1


class ProviderStatusInfo(BaseModel):
    provider: str
    configured: bool
    enabled: bool
    health: str  # HEALTHY, UNHEALTHY, NOT_CONFIGURED, NOT_RUNNING, NOT_INSTALLED, AUTH_FAILED, RATE_LIMITED, BLOCKED, UNAVAILABLE, MOCK_ONLY
    capabilities: dict[str, bool]
    cost_mode: str  # FREE, FREE_TIER, LOCAL_ZERO_COST, PAID, UNKNOWN
    current_limit_status: str | None = None
    last_check: datetime | None = None
    error: str | None = None


class AIStatusResponse(BaseModel):
    active_provider: str
    available_providers: list[str]
    provider_health: dict[str, str]
    current_model: str
    cost_mode: str
    rate_limit_state: dict[str, Any]
    bedrock_state: str
    ollama_state: str
    gemini_state: str
    openrouter_state: str
    groq_state: str
    timestamp: datetime = Field(default_factory=utc_now)
