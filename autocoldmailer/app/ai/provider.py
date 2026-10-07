"""
TAYO AI Provider Abstraction Interface
"""

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from typing import TypeVar

from pydantic import BaseModel

from .schemas import (
    EmbeddingRequest,
    EmbeddingResponse,
    GenerationRequest,
    GenerationResponse,
    StructuredGenerationResponse,
)

T = TypeVar("T", bound=BaseModel)


class AIProvider(ABC):
    """Abstract Base Class for AI Model Providers (Bedrock, Mock, OpenAI, Anthropic, Local)."""

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Name of the provider implementation."""

    @abstractmethod
    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        """Execute a text completion or chat generation request."""

    @abstractmethod
    async def generate_structured(
        self, request: GenerationRequest, response_model: type[T]
    ) -> StructuredGenerationResponse[T]:
        """Execute structured generation and parse output against a Pydantic model."""

    @abstractmethod
    def stream(self, request: GenerationRequest) -> AsyncIterator[str]:
        """Stream generated tokens iteratively."""

    @abstractmethod
    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        """Generate text vector embeddings."""

    @abstractmethod
    async def check_health(self) -> bool:
        """Verify provider availability and operational readiness."""
