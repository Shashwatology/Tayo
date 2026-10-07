"""
TAYO AI Subsystem Exceptions
Master Engineering Directive V12.0
"""

from typing import Any


class AIException(Exception):
    """Base exception for all AI subsystem errors."""
    pass


class ProviderUnavailableError(AIException):
    """Raised when an AI provider cannot be reached or initialized."""
    pass


class AIUnavailableError(ProviderUnavailableError):
    """
    Raised when all configured real AI providers fail.
    Guarantees TAYO never silently falls back to MockAI during real workflows.
    """
    pass


class ProviderAuthError(AIException):
    """Raised when a provider API key or credential authentication fails."""
    pass


class ProviderNotConfiguredError(AIException):
    """Raised when an AI provider is requested but required credentials or configs are absent."""
    pass


class LocalRuntimeNotRunningError(ProviderUnavailableError):
    """Raised when a local AI runtime (e.g. Ollama) is not running or unreachable."""
    pass


class ModelNotFoundError(AIException):
    """Raised when a requested model ID is not registered or supported."""
    pass


class BudgetExceededError(AIException):
    """Raised when an inference request exceeds the daily, monthly, or per-request cost limit."""
    pass


class KillSwitchActiveError(AIException):
    """Raised when the AI_KILL_SWITCH is enabled to prevent credit depletion."""
    pass


class StructuredOutputValidationError(AIException):
    """Raised when model output does not conform to the expected Pydantic schema."""
    def __init__(self, message: str, raw_output: str, errors: list[Any] | None = None):
        super().__init__(message)
        self.raw_output = raw_output
        self.errors = errors or []


class InferenceTimeoutError(AIException):
    """Raised when an inference call exceeds its configured timeout."""
    pass


class RateLimitExceededError(AIException):
    """Raised when provider or tenant request limits have been reached."""
    pass
