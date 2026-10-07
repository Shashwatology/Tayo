from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import logging
import os
import socket
import time
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from typing import TYPE_CHECKING
from urllib.parse import urljoin, urlparse

import httpx
from pydantic import BaseModel, ConfigDict, Field

if TYPE_CHECKING:
    from ..agents.opportunity.schemas import OpportunityCandidate

logger = logging.getLogger("tayo.sources.base")


class SSRFSecurityError(ValueError):
    """Raised when a URL attempts to access private, local, or cloud metadata endpoints."""
    pass


FORBIDDEN_HOSTNAMES = {
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "::1",
    "metadata.google.internal",
    "169.254.169.254",
    "instance-data",
}

PRIVATE_IP_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("0.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
]


def validate_safe_url(url: str) -> None:
    """
    Validates that a URL is safe to fetch and protects against SSRF vectors.
    Blocks non-http(s) schemes, localhost, private IP ranges, and cloud metadata.
    """
    if not url or not isinstance(url, str):
        raise SSRFSecurityError("URL cannot be empty or non-string")

    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https"):
        raise SSRFSecurityError(f"Prohibited scheme '{parsed.scheme}': only http and https are permitted")

    hostname = parsed.hostname
    if not hostname:
        raise SSRFSecurityError("URL must contain a valid hostname")

    hostname_lower = hostname.lower()
    if hostname_lower in FORBIDDEN_HOSTNAMES:
        raise SSRFSecurityError(f"Access to prohibited host '{hostname}' is blocked")

    if (
        hostname_lower.endswith(".local")
        or hostname_lower.endswith(".internal")
        or hostname_lower.endswith(".corp")
    ):
        raise SSRFSecurityError(f"Access to internal domain '{hostname}' is blocked")

    # Check direct IP addresses
    try:
        direct_ip = ipaddress.ip_address(hostname_lower)
    except ValueError:
        direct_ip = None

    if direct_ip is not None:
        if (
            direct_ip.is_private
            or direct_ip.is_loopback
            or direct_ip.is_link_local
            or direct_ip.is_multicast
            or direct_ip.is_reserved
            or direct_ip.is_unspecified
        ):
            raise SSRFSecurityError(f"Target IP '{direct_ip}' is in restricted private network")
        for net in PRIVATE_IP_NETWORKS:
            if direct_ip in net:
                raise SSRFSecurityError(f"Target IP '{direct_ip}' is in restricted private network '{net}'")
        return

    # Resolve DNS to verify destination IP addresses
    allow_offline_dns = os.getenv("ALLOW_OFFLINE_DNS_FOR_TESTS", "true").lower() in ("true", "1")
    try:
        resolved_addrs = socket.getaddrinfo(hostname, None)
        for _, _, _, _, sockaddr in resolved_addrs:
            resolved_ip_str = sockaddr[0]
            try:
                ip = ipaddress.ip_address(resolved_ip_str)
                for net in PRIVATE_IP_NETWORKS:
                    if ip in net:
                        raise SSRFSecurityError(
                            f"Resolved destination IP '{ip}' for '{hostname}' is in restricted network '{net}'"
                        )
            except ValueError:
                continue
    except socket.gaierror as e:
        if not allow_offline_dns:
            raise SSRFSecurityError(f"Cannot resolve hostname '{hostname}': {e}") from e
        logger.debug(f"Offline DNS resolution skipped for test domain '{hostname}'")


class SourceResult(BaseModel):
    """Encapsulates the raw fetch result from a public web source."""
    model_config = ConfigDict(from_attributes=True)

    requested_url: str
    final_url: str
    status_code: int
    content_type: str | None = None
    content_text: str | None = None
    content_hash: str | None = None
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    elapsed_ms: int = 0
    adapter_name: str
    error_message: str | None = None
    status: str = "SUCCESS"  # SUCCESS, HTTP_ERROR, TIMEOUT, SSRF_BLOCKED, PARSER_ERROR


class SourceAdapter(ABC):
    """
    Abstract base class for all public source adapters.
    Implements responsible rate-limited HTTP fetching, exponential backoff retries,
    content-size enforcement, and structured candidate extraction.
    """

    def __init__(
        self,
        name: str,
        domain: str,
        source_type: str,
        base_url: str,
        timeout_seconds: float = 15.0,
        max_retries: int = 2,
        rate_limit_delay_seconds: float = 0.5,
        max_content_bytes: int = 5 * 1024 * 1024,  # 5 MB
    ):
        self.name = name
        self.domain = domain
        self.source_type = source_type
        self.base_url = base_url
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.rate_limit_delay_seconds = rate_limit_delay_seconds
        self.max_content_bytes = max_content_bytes
        self.user_agent = "TAYO-Opportunity-Intelligence/1.0 (+https://tayo.internal/bot; bot@tayo.internal)"

    async def fetch(
        self,
        url: str,
        client: httpx.AsyncClient | None = None,
        headers: dict[str, str] | None = None,
    ) -> SourceResult:
        """
        Safely fetches content from a public URL with SSRF guards,
        transient error retries, and strict size caps.
        """
        # 1. Enforce SSRF validation
        try:
            validate_safe_url(url)
        except SSRFSecurityError as sec_err:
            logger.warning(f"SSRF violation blocked for URL '{url}': {sec_err}")
            return SourceResult(
                requested_url=url,
                final_url=url,
                status_code=403,
                adapter_name=self.name,
                error_message=str(sec_err),
                status="SSRF_BLOCKED",
            )

        fetch_headers = {
            "User-Agent": self.user_agent,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        }
        if headers:
            fetch_headers.update(headers)

        close_client = False
        if client is None:
            client = httpx.AsyncClient(
                timeout=httpx.Timeout(self.timeout_seconds),
                follow_redirects=False,  # Redirects handled manually to validate each hop
            )
            close_client = True

        current_url = url
        redirect_hops = 0
        max_redirects = 5

        try:
            for attempt in range(self.max_retries + 1):
                start_time = time.time()
                try:
                    # Enforce rate-limit pause
                    if self.rate_limit_delay_seconds > 0:
                        await asyncio.sleep(self.rate_limit_delay_seconds)

                    # Follow redirects while validating every target
                    while redirect_hops < max_redirects:
                        validate_safe_url(current_url)
                        response = await client.get(current_url, headers=fetch_headers)

                        if response.status_code in (301, 302, 303, 307, 308):
                            location = response.headers.get("Location")
                            if not location:
                                break
                            current_url = urljoin(current_url, location)
                            redirect_hops += 1
                            continue
                        break

                    elapsed_ms = int((time.time() - start_time) * 1000)

                    # Check for transient server errors (502, 503, 504)
                    if response.status_code in (502, 503, 504) and attempt < self.max_retries:
                        backoff = (2 ** attempt) * 0.5
                        logger.warning(f"Transient HTTP {response.status_code} for {current_url}. Retrying in {backoff}s...")
                        await asyncio.sleep(backoff)
                        continue

                    content_text = response.text
                    # Check content size limit
                    if len(content_text.encode("utf-8")) > self.max_content_bytes:
                        return SourceResult(
                            requested_url=url,
                            final_url=current_url,
                            status_code=response.status_code,
                            adapter_name=self.name,
                            elapsed_ms=elapsed_ms,
                            error_message="Response exceeded maximum allowable size limit (5MB)",
                            status="HTTP_ERROR",
                        )

                    content_hash = hashlib.sha256(content_text.encode("utf-8")).hexdigest()

                    status = "SUCCESS" if response.status_code < 400 else "HTTP_ERROR"
                    return SourceResult(
                        requested_url=url,
                        final_url=current_url,
                        status_code=response.status_code,
                        content_type=response.headers.get("content-type"),
                        content_text=content_text,
                        content_hash=content_hash,
                        elapsed_ms=elapsed_ms,
                        adapter_name=self.name,
                        status=status,
                    )

                except (httpx.TimeoutException, httpx.NetworkError) as transient_exc:
                    if attempt < self.max_retries:
                        backoff = (2 ** attempt) * 0.5
                        logger.warning(f"Transient error '{transient_exc}' for {current_url}. Retrying in {backoff}s...")
                        await asyncio.sleep(backoff)
                        continue
                    elapsed_ms = int((time.time() - start_time) * 1000)
                    return SourceResult(
                        requested_url=url,
                        final_url=current_url,
                        status_code=408 if isinstance(transient_exc, httpx.TimeoutException) else 503,
                        adapter_name=self.name,
                        elapsed_ms=elapsed_ms,
                        error_message=f"Network/timeout error: {transient_exc}",
                        status="TIMEOUT" if isinstance(transient_exc, httpx.TimeoutException) else "HTTP_ERROR",
                    )
                except Exception as exc:
                    elapsed_ms = int((time.time() - start_time) * 1000)
                    return SourceResult(
                        requested_url=url,
                        final_url=current_url,
                        status_code=500,
                        adapter_name=self.name,
                        elapsed_ms=elapsed_ms,
                        error_message=str(exc),
                        status="HTTP_ERROR",
                    )

            # Fallback if retry loop finishes without returning
            return SourceResult(
                requested_url=url,
                final_url=current_url,
                status_code=500,
                adapter_name=self.name,
                error_message="Exceeded max retries without successful response",
                status="HTTP_ERROR",
            )
        finally:
            if close_client:
                await client.aclose()

    @abstractmethod
    async def parse(self, result: SourceResult) -> list[OpportunityCandidate]:
        """
        Parses fetched raw web content into normalized OpportunityCandidate models.
        Must ground extracted facts (deadline, eligibility, funding) in raw excerpts.
        """

    async def discover(self, client: httpx.AsyncClient | None = None) -> list[OpportunityCandidate]:
        """
        Orchestrates source discovery: fetches target endpoint and returns normalized candidates.
        """
        result = await self.fetch(self.base_url, client=client)
        if result.status != "SUCCESS" or not result.content_text:
            err_msg = result.error_message or f"HTTP {result.status_code}"
            logger.warning(f"Discovery fetch failed for {self.name}: {err_msg}")
            raise RuntimeError(f"Fetch failed for {self.name}: {err_msg}")
        return await self.parse(result)
