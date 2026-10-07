"""
TAYO Integration Security & SSRF Protection
Master Engineering Directive V13.0
Validates that URLs are safe to crawl/fetch and prevents SSRF attacks.
"""

import ipaddress
import socket
from urllib.parse import urlparse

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


class SSRFSecurityError(ValueError):
    """Raised when a URL attempts to access private, local, or cloud metadata endpoints."""
    pass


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

    # Check resolved IPs
    try:
        addr_info = socket.getaddrinfo(hostname, None)
        for _, _, _, _, sockaddr in addr_info:
            ip_str = sockaddr[0]
            resolved_ip = ipaddress.ip_address(ip_str)
            for net in PRIVATE_IP_NETWORKS:
                if resolved_ip in net:
                    raise SSRFSecurityError(
                        f"Hostname '{hostname}' resolved to private network IP '{resolved_ip}' in block '{net}'"
                    )
    except (socket.gaierror, socket.herror):
        # Ignore DNS resolution failures in offline/test environments
        pass
