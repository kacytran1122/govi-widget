"""Cấu hình logging tập trung — format thống nhất, bật DEBUG qua LOG_LEVEL."""

from __future__ import annotations

import logging
import sys


def setup_logging(level: str = "INFO") -> None:
    """Gọi một lần lúc boot app. Không cấu hình lại nếu đã có handler."""
    # Windows console mặc định cp1258 — log tiếng Việt hay gây UnicodeEncodeError.
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    if hasattr(sys.stderr, "reconfigure"):
        try:
            sys.stderr.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

    numeric = getattr(logging, level.upper(), logging.INFO)
    root = logging.getLogger()

    # Nhận diện handler CỦA MÌNH thay vì hỏi "root đã có handler nào chưa".
    #
    # Từ khi chạy qua `opentelemetry-instrument` (xem Dockerfile), OTel gắn sẵn một
    # LoggingHandler vào root TRƯỚC khi app được import — để đẩy log sang SigNoz.
    # Guard cũ `if not root.handlers` do đó luôn sai, và hệ quả là StreamHandler này
    # không bao giờ được thêm: `docker service logs govi_backend` trống trơn, đúng
    # lúc cần đọc log nhất. Hai handler này làm hai việc khác nhau và phải cùng tồn
    # tại — một cho stdout, một cho OTLP.
    if not any(getattr(h, "_govi_stdout", False) for h in root.handlers):
        handler = logging.StreamHandler(sys.stdout)
        handler._govi_stdout = True
        handler.setFormatter(
            logging.Formatter(
                fmt="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
                datefmt="%H:%M:%S",
            )
        )
        root.addHandler(handler)

    root.setLevel(numeric)

    # App loggers — chi tiết theo LOG_LEVEL.
    for name in ("govi", "govi.http", "govi.db", "govi.api", "govi.validate", "govi.ocr"):
        logging.getLogger(name).setLevel(numeric)

    # Giảm noise từ thư viện HTTP khi không debug sâu.
    if numeric > logging.DEBUG:
        for name in ("httpx", "httpcore", "openai", "urllib3"):
            logging.getLogger(name).setLevel(logging.WARNING)
