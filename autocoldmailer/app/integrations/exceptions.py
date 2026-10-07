"""
TAYO External Integrations Exception Hierarchy
Master Engineering Directive V13.0
Defines normalized, categorized error classes for all external product and intelligence services.
"""


class IntegrationError(Exception):
    """Root exception for all external service integrations."""

    def __init__(self, message: str, provider: str = "unknown", details: dict | None = None):
        super().__init__(message)
        self.message = message
        self.provider = provider
        self.details = details or {}


class IntegrationConfigError(IntegrationError):
    """Raised when integration configuration or mandatory credentials are missing or invalid."""
    pass


class IntegrationAuthError(IntegrationError):
    """Raised when external provider rejects credentials (HTTP 401/403)."""
    pass


class IntegrationRateLimitError(IntegrationError):
    """Raised when external provider quota or throughput limit is exceeded (HTTP 429)."""

    def __init__(
        self,
        message: str,
        provider: str = "unknown",
        retry_after_seconds: float | None = None,
        details: dict | None = None,
    ):
        super().__init__(message, provider=provider, details=details)
        self.retry_after_seconds = retry_after_seconds


class IntegrationUnavailableError(IntegrationError):
    """Raised when external provider times out or returns transient server failure (HTTP 5xx / timeout)."""
    pass


class IntegrationValidationError(IntegrationError):
    """Raised when response payload fails validation or schema parsing."""
    pass


class IntegrationSSRFError(IntegrationError):
    """Raised when an external crawl or scrape target attempts to access private/forbidden hosts."""
    pass
