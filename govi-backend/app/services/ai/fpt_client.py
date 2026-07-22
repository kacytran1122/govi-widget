"""Client FPT AI Marketplace — OpenAI-compatible API.

Docs: https://github.com/fpt-corp/ai-marketplace
Base URL: https://mkp-api.fptcloud.com
Auth: Bearer {FPT_MARKETPLACE_API_KEY}
"""

from __future__ import annotations

import logging

import httpx
from openai import AsyncOpenAI

from app.core.config import get_settings
from app.core.circuit_breaker import CircuitBreaker
from app.core.exceptions import ServiceUnavailableError

logger = logging.getLogger(__name__)

_client: AsyncOpenAI | None = None
_http_client: httpx.AsyncClient | None = None
_breaker: CircuitBreaker | None = None

FPT_API_HOST = "mkp-api.fptcloud.com"
FPT_USER_AGENT = "Govi-Backend/1.0 (FPT-Marketplace-OCR)"


def reset_fpt_client() -> None:
    """Xóa client cache — gọi sau khi đổi .env / restart để không giữ key cũ."""
    global _client, _http_client, _breaker
    _client = None
    _breaker = None
    if _http_client is not None:
        # httpx client sẽ được tạo lại lần gọi sau; không await close ở đây (sync).
        _http_client = None


def get_fpt_breaker() -> CircuitBreaker:
    global _breaker
    if _breaker is None:
        cfg = get_settings()
        _breaker = CircuitBreaker(
            cfg.fpt_circuit_failure_threshold,
            float(cfg.fpt_circuit_recovery_seconds),
        )
    return _breaker


def reset_fpt_circuit() -> None:
    """Xoá trạng thái breaker — dùng trong test."""
    get_fpt_breaker().reset()


async def fpt_chat_completion(**kwargs):
    """Gọi FPT qua breaker — dùng thay `client.chat.completions.create` trực tiếp."""
    breaker = get_fpt_breaker()
    breaker.before_call()
    client = get_fpt_client()
    try:
        response = await client.chat.completions.create(**kwargs)
        breaker.record_success()
        return response
    except Exception:
        breaker.record_failure()
        raise


def _normalize_base_url(url: str) -> str:
    return url.strip().rstrip("/")


def get_fpt_client() -> AsyncOpenAI:
    global _client, _http_client
    settings = get_settings()
    if _client is None:
        if not settings.fpt_marketplace_api_key:
            raise ServiceUnavailableError(
                "Chưa cấu hình FPT_MARKETPLACE_API_KEY — OCR AI đang tắt."
            )
        base_url = _normalize_base_url(settings.fpt_marketplace_base_url)
        if FPT_API_HOST not in base_url:
            logger.warning(
                "FPT_MARKETPLACE_BASE_URL=%s — mong đợi host %s; sai URL dễ gặp Cloudflare/HTML lỗi.",
                base_url,
                FPT_API_HOST,
            )
        _http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(180.0, connect=20.0),
            headers={
                "User-Agent": FPT_USER_AGENT,
                "Accept": "application/json",
            },
        )
        _client = AsyncOpenAI(
            api_key=settings.fpt_marketplace_api_key,
            base_url=base_url,
            http_client=_http_client,
            max_retries=2,
        )
        logger.debug("FPT client | base_url=%s | key_len=%d", base_url, len(settings.fpt_marketplace_api_key))
    return _client
