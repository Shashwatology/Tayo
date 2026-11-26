import os
from urllib.parse import urlsplit

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


def configure_cors(app: FastAPI) -> None:
    mode = os.getenv("APP_ENV", os.getenv("ENVIRONMENT", "development")).strip().lower()
    development = mode in {"development", "dev", "local", "test"}
    origins = []
    for entry in os.getenv("TAYO_CORS_ORIGINS", "").split(","):
        origin = entry.strip().rstrip("/")
        if not origin:
            continue
        parsed = urlsplit(origin)
        local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
        if (not parsed.hostname or parsed.username is not None or parsed.password is not None or
                parsed.path or parsed.query or parsed.fragment or "*" in origin or
                any(ch.isspace() for ch in origin) or
                not (parsed.scheme == "https" or (development and local and parsed.scheme == "http"))):
            raise ValueError("TAYO_CORS_ORIGINS must contain comma-separated HTTPS origins.")
        origins.append(origin)
    # Exact loopback hosts permit alternate development ports, including Next.js port 3211.
    local_pattern = r"https?://(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?" if development else None
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_origin_regex=local_pattern,
        allow_credentials=True,
        allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID", "X-Process-Time-MS"],
    )
