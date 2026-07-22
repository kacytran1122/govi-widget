"""Chuyển exception OCR → message/fix rõ ràng cho người dùng."""

from __future__ import annotations

import json

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    RateLimitError,
)

from app.schemas.common import Issue
from app.services.ai.ocr_service import ReceivedFile


def is_cloudflare_block(detail: str) -> bool:
    """FPT trả JSON; HTML Cloudflare = sai URL, key, hoặc IP server bị WAF chặn."""
    lower = (detail or "").lower()
    return "<!doctype html" in lower or "cloudflare" in lower or "cdn-cgi" in lower


def _production_env_hint() -> str:
    return (
        "Production: cập nhật secret GCP `govi-backend-env` "
        "(FPT_MARKETPLACE_API_KEY, FPT_MARKETPLACE_BASE_URL=https://mkp-api.fptcloud.com) "
        "rồi redeploy backend. Dev local: sửa govi-backend/.env rồi restart."
    )


def issue_for_ocr_failure(doc: ReceivedFile, exc: Exception) -> Issue:
    """Ảnh/PDF/Word đã nhận — lỗi thường ở bước gọi AI, không phải định dạng file."""
    field_id = doc.field_id

    if isinstance(exc, ValueError):
        msg = str(exc)
        if "ảnh" in msg.lower() or "image" in msg.lower():
            fix = "File có thể hỏng hoặc không phải ảnh thật — thử JPG/PNG khác, hoặc xuất PDF rồi upload lại."
        elif ".doc" in msg:
            fix = "Lưu Word thành .docx hoặc xuất PDF rồi upload lại."
        else:
            fix = "Kiểm tra lại file — nên dùng PDF, Word (.docx) hoặc ảnh JPG/PNG rõ nét."
        return Issue(field_id=field_id, severity="warning", message=msg, fix=fix)

    if isinstance(exc, json.JSONDecodeError):
        return Issue(
            field_id=field_id,
            severity="warning",
            message=f"Đã đọc “{doc.name}” nhưng AI trả kết quả không hợp lệ — thử lại.",
            fix="Bấm “Kiểm tra bằng AI” lại; nếu vẫn lỗi, thử ảnh/PDF rõ hơn.",
        )

    if isinstance(exc, AuthenticationError):
        return Issue(
            field_id=None,
            severity="error",
            message="OCR AI không đăng nhập được FPT Marketplace (API key sai hoặc hết hạn).",
            fix=f"Tạo key mới tại marketplace.fptcloud.com. {_production_env_hint()}",
        )

    if isinstance(exc, RateLimitError):
        return Issue(
            field_id=field_id,
            severity="warning",
            message=f"FPT AI đang giới hạn tần suất — chưa phân tích xong “{doc.name}”.",
            fix="Đợi 1–2 phút rồi thử lại.",
        )

    if isinstance(exc, (APITimeoutError, TimeoutError)):
        return Issue(
            field_id=field_id,
            severity="warning",
            message=f"FPT AI phản hồi quá chậm — chưa phân tích xong “{doc.name}”.",
            fix="Thử lại; file scan lớn có thể mất 1–2 phút.",
        )

    if isinstance(exc, APIConnectionError):
        return Issue(
            field_id=None,
            severity="warning",
            message="Không kết nối được FPT AI Marketplace.",
            fix=f"Kiểm tra mạng và FPT_MARKETPLACE_BASE_URL=https://mkp-api.fptcloud.com. {_production_env_hint()}",
        )

    if isinstance(exc, APIStatusError):
        detail = getattr(exc, "message", None) or str(exc)
        if exc.status_code == 401:
            return Issue(
                field_id=None,
                severity="error",
                message="FPT Marketplace từ chối API key (401).",
                fix=f"Tạo key mới tại marketplace.fptcloud.com. {_production_env_hint()}",
            )
        if exc.status_code == 403 and is_cloudflare_block(detail):
            return Issue(
                field_id=None,
                severity="error",
                message="FPT AI bị Cloudflare chặn (403) — backend production chưa cấu hình đúng API key hoặc URL.",
                fix=(
                    "Điền FPT_MARKETPLACE_API_KEY vào secret GCP `govi-backend-env`, "
                    "đảm bảo FPT_MARKETPLACE_BASE_URL=https://mkp-api.fptcloud.com, "
                    "tick quyền model Qwen2.5-VL-7B-Instruct trên marketplace, rồi redeploy. "
                    "Dev tạm: đổi BACKEND extension về http://127.0.0.1:8000/api/v1."
                ),
            )
        if exc.status_code == 404:
            return Issue(
                field_id=None,
                severity="error",
                message="Model OCR trên FPT không tìm thấy (404) — kiểm tra tên model.",
                fix="Xem FPT_VLM_MODEL / FPT_TEXT_MODEL trong .env có còn được marketplace hỗ trợ.",
            )
        return Issue(
            field_id=field_id,
            severity="warning",
            message=f"FPT AI lỗi {exc.status_code} khi phân tích “{doc.name}”.",
            fix=f"Chi tiết: {detail[:200]}. Xem log backend (LOG_LEVEL=DEBUG).",
        )

    return Issue(
        field_id=field_id,
        severity="warning",
        message=f"Không phân tích được “{doc.name}” ({type(exc).__name__}).",
        fix="Xem log backend — ảnh PNG/JPG vẫn được hỗ trợ; lỗi thường do API key hoặc FPT AI.",
    )
