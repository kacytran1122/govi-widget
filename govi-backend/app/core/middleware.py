"""Middleware HTTP — gán request id và log từng request."""

from __future__ import annotations

import logging
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("govi.http")


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:8]
        method = request.method
        path = request.url.path
        origin = request.headers.get("origin") or "-"
        content_type = request.headers.get("content-type", "-")

        logger.info(
            "[%s] --> %s %s | origin=%s | content-type=%s",
            request_id,
            method,
            path,
            origin,
            content_type[:80] if content_type != "-" else "-",
        )

        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            elapsed_ms = (time.perf_counter() - start) * 1000
            logger.exception(
                "[%s] !!! %s %s failed (%.0fms)",
                request_id,
                method,
                path,
                elapsed_ms,
            )
            raise

        elapsed_ms = (time.perf_counter() - start) * 1000
        logger.info(
            "[%s] <-- %s %s %s (%.0fms)",
            request_id,
            method,
            path,
            response.status_code,
            elapsed_ms,
        )
        response.headers["X-Request-ID"] = request_id
        return response
