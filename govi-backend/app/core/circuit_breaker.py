"""Circuit breaker in-memory — tránh spam FPT khi marketplace đang lỗi."""

from __future__ import annotations

import time
from threading import Lock

from app.core.exceptions import ServiceUnavailableError


class CircuitBreaker:
    """Đóng mạch sau N lỗi liên tiếp; thử lại sau recovery_seconds."""

    def __init__(self, failure_threshold: int, recovery_seconds: float) -> None:
        self.failure_threshold = max(0, failure_threshold)
        self.recovery_seconds = max(1.0, recovery_seconds)
        self._failures = 0
        self._opened_at: float | None = None
        self._lock = Lock()

    def _maybe_close(self) -> None:
        if self._opened_at is None:
            return
        if time.monotonic() - self._opened_at >= self.recovery_seconds:
            self._opened_at = None
            self._failures = 0

    @property
    def is_open(self) -> bool:
        if self.failure_threshold <= 0:
            return False
        with self._lock:
            self._maybe_close()
            return self._opened_at is not None

    def before_call(self) -> None:
        if not self.is_open:
            return
        raise ServiceUnavailableError(
            "Dịch vụ AI tạm ngưng do lỗi liên tiếp — vui lòng thử lại sau vài phút."
        )

    def record_success(self) -> None:
        with self._lock:
            self._failures = 0
            self._opened_at = None

    def record_failure(self) -> None:
        if self.failure_threshold <= 0:
            return
        with self._lock:
            self._failures += 1
            if self._failures >= self.failure_threshold:
                self._opened_at = time.monotonic()

    def reset(self) -> None:
        with self._lock:
            self._failures = 0
            self._opened_at = None
