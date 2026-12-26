"""Rate limit theo IP cho endpoint tốn kém (AI, nộp hồ sơ).

In-memory, đủ cho một instance Swarm. Nhiều replica thì mỗi replica giữ
quota riêng — chấp nhận được ở giai đoạn pilot; scale sau có thể chuyển Redis.
"""

from __future__ import annotations

import time
from collections import defaultdict
from threading import Lock

# Đường dẫn cần giới hạn — prefix khớp `settings.api_prefix`.
AI_RATE_LIMITED_SUFFIXES = (
    "/ai/validate",
    "/ai/smart-search",
    "/ai/legal-explain",
    "/intake/submissions",
)


class SlidingWindowRateLimiter:
    """Đếm request trong cửa sổ trượt; thread-safe cho async worker."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        if self.max_requests <= 0:
            return True
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            hits = [t for t in self._hits[key] if t > cutoff]
            if len(hits) >= self.max_requests:
                self._hits[key] = hits
                return False
            hits.append(now)
            self._hits[key] = hits
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


def client_ip(request) -> str:
    """Ưu tiên X-Forwarded-For (nginx) — lấy client đầu tiên."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def is_rate_limited_path(path: str, api_prefix: str) -> bool:
    if not path.startswith(api_prefix):
        return False
    suffix = path[len(api_prefix) :]
    return any(suffix == tail or suffix.startswith(tail + "/") for tail in AI_RATE_LIMITED_SUFFIXES)
