"""Dịch lỗi lúc sinh gợi ý → thông điệp đọc được, cho log và cho màn quản trị.

Cùng tinh thần `ocr_errors.py`: `except Exception` trần thì đến lúc job im lặng
không sinh gì, không ai biết vì thiếu khoá, vì model từ chối, hay vì mạng.

KHÁC `ocr_errors.py` ở một điểm quan trọng: ở đây lỗi KHÔNG được degrade thành
gợi ý nửa vời. Một gợi ý sai hiện cho người dân nguy hiểm hơn không có gợi ý —
nên mọi nhánh lỗi đều dẫn tới "bỏ ô này, ghi log", không phải "vẫn sinh draft".
"""

from openai import APIStatusError, APITimeoutError, RateLimitError

from app.core.exceptions import ServiceUnavailableError


class InsightGenerationError(Exception):
    """Không sinh được gợi ý cho một ô. Nuốt ở tầng điều phối, ô khác vẫn chạy."""

    def __init__(self, reason: str, *, retryable: bool = False) -> None:
        super().__init__(reason)
        self.reason = reason
        self.retryable = retryable


def describe_failure(exc: Exception) -> InsightGenerationError:
    """Chuỗi isinstance theo thứ tự CỤ THỂ → TỔNG QUÁT."""
    if isinstance(exc, InsightGenerationError):
        return exc

    if isinstance(exc, ServiceUnavailableError):
        return InsightGenerationError(
            "Chưa cấu hình FPT_MARKETPLACE_API_KEY — tầng sinh gợi ý đang tắt.",
        )

    if isinstance(exc, RateLimitError):
        return InsightGenerationError(
            "Marketplace chặn vì gọi quá nhanh — giảm insight_max_per_run hoặc chạy lại sau.",
            retryable=True,
        )

    if isinstance(exc, APITimeoutError):
        return InsightGenerationError("Model không phản hồi kịp.", retryable=True)

    if isinstance(exc, APIStatusError):
        status = getattr(exc, "status_code", None)
        if status == 401:
            return InsightGenerationError("FPT_MARKETPLACE_API_KEY sai hoặc hết hạn.")
        if status == 404:
            return InsightGenerationError(
                "Model không tồn tại trên marketplace — kiểm tra FPT_TEXT_MODEL.",
            )
        return InsightGenerationError(
            f"Marketplace trả lỗi {status}.", retryable=status is not None and status >= 500
        )

    if isinstance(exc, (ValueError, KeyError, TypeError)):
        return InsightGenerationError(f"Model trả về dữ liệu không dùng được: {exc}")

    return InsightGenerationError(f"Lỗi không lường trước: {exc}")
