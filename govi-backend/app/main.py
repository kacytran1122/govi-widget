"""Điểm vào ứng dụng. `create_app()` dựng FastAPI: CORS, handler lỗi, router.

Chạy: uvicorn app.main:app --reload
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import reload_settings, settings
from app.core.database import init_db, mask_database_url
from app.core.exceptions import register_exception_handlers
from app.core.logging_config import setup_logging
from app.core.middleware import RequestLoggingMiddleware
from app.core.rate_limit import (
    SlidingWindowRateLimiter,
    client_ip,
    is_rate_limited_path,
)
from app.services.ai.fpt_client import get_fpt_client, reset_fpt_client
from app.services.auth.keycloak_client import reset_keycloak_client

setup_logging(settings.log_level)
logger = logging.getLogger("govi")

# Một limiter dùng chung — reset trong test qua `reset_ai_rate_limiter()`.
_ai_rate_limiter = SlidingWindowRateLimiter(settings.ai_rate_limit_per_minute)


def reset_ai_rate_limiter() -> None:
    """Xoá bộ đếm — chỉ dùng trong test."""
    _ai_rate_limiter.reset()


@asynccontextmanager
async def lifespan(_: FastAPI):
    cfg = reload_settings()
    reset_fpt_client()
    # Xoá cache JWKS: khoá cũ có thể thuộc về realm/URL vừa bị đổi trong .env.
    reset_keycloak_client()

    logger.info(
        "Khởi động %s | env=%s | debug=%s | log=%s",
        cfg.app_name,
        cfg.environment,
        cfg.debug,
        cfg.log_level,
    )
    logger.info("DATABASE_URL=%s", mask_database_url(cfg.database_url))
    logger.info("CORS origins=%s", cfg.cors_origins)
    if cfg.auth_bypass:
        logger.warning("=" * 78)
        logger.warning("XÁC THỰC ĐANG BỊ TẮT (AUTH_BYPASS=true)")
        logger.warning("Mọi route quản trị — /policies, /admin/insights — ĐANG MỞ, không cần token.")
        logger.warning("Chỉ dùng khi Keycloak chưa dựng xong. ĐẶT LẠI false trước khi chạy thật.")
        logger.warning("=" * 78)
    elif cfg.auth_configured:
        logger.info("Auth: Keycloak realm '%s' tại %s", cfg.keycloak_realm, cfg.keycloak_server_url)
    else:
        logger.warning(
            "Auth: TẮT — thiếu KEYCLOAK_SERVER_URL hoặc KEYCLOAK_CLIENT_SECRET. "
            "Route quản trị (/policies, /admin/insights) sẽ trả 503, KHÔNG mở."
        )
    logger.info(
        "AI (FPT Marketplace): %s | vlm=%s | text=%s | suy-luận=%s",
        "bật" if cfg.fpt_enabled else "TẮT (thiếu FPT_MARKETPLACE_API_KEY)",
        cfg.fpt_vlm_model,
        cfg.fpt_text_model,
        cfg.fpt_reasoning_model,
    )

    if cfg.fpt_enabled:
        logger.info(
            "FPT config | base_url=%s | key_len=%d | dual_vlm=%s",
            cfg.fpt_marketplace_base_url,
            len(cfg.fpt_marketplace_api_key),
            cfg.dual_vlm_enabled,
        )
        if cfg.environment == "production" and "mkp-api.fptcloud.com" not in cfg.fpt_marketplace_base_url:
            logger.error(
                "FPT_MARKETPLACE_BASE_URL sai trên production (%s) — OCR sẽ lỗi Cloudflare/HTML.",
                cfg.fpt_marketplace_base_url,
            )
        try:
            client = get_fpt_client()
            await client.chat.completions.create(
                model=cfg.fpt_vlm_model,
                messages=[{"role": "user", "content": "ping"}],
                max_tokens=3,
            )
            logger.info("FPT API key OK (model %s)", cfg.fpt_vlm_model)
        except Exception as exc:
            logger.error(
                "FPT API key/model LỖI: %s — production: cập nhật secret GCP govi-backend-env rồi redeploy",
                exc,
            )

    # Dev tiện: tự tạo bảng. Production dùng `alembic upgrade head` thay cho nhánh này.
    if cfg.is_dev:
        try:
            await init_db()
        except Exception as exc:
            logger.warning(
                "Bỏ qua init_db — không kết nối được PostgreSQL (%s). "
                "Validate/OCR vẫn chạy bình thường; chỉ tính năng lưu DB mới cần Postgres. "
                "Bật DB: cd govi-backend && docker compose up -d db",
                exc,
            )
            logger.debug("init_db traceback", exc_info=exc)

    logger.info("Sẵn sàng nhận request tại %s", cfg.api_prefix)
    yield
    logger.info("Tắt %s", cfg.app_name)


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, lifespan=lifespan)

    app.add_middleware(RequestLoggingMiddleware)

    # allow_credentials=False đi kèm origins "*" (chuẩn CORS trình duyệt).
    allow_all = "*" in settings.cors_origins
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=not allow_all,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["*"],
    )

    @app.middleware("http")
    async def _rate_limit_ai(request: Request, call_next):
        if is_rate_limited_path(request.url.path, settings.api_prefix):
            ip = client_ip(request)
            if not _ai_rate_limiter.allow(ip):
                return JSONResponse(
                    status_code=429,
                    content={
                        "error": {
                            "code": "rate_limit_exceeded",
                            "message": (
                                "Quá nhiều yêu cầu trong thời gian ngắn. "
                                "Vui lòng đợi một phút rồi thử lại."
                            ),
                        }
                    },
                    headers={"Retry-After": "60"},
                )
        return await call_next(request)

    @app.middleware("http")
    async def _limit_telemetry_body(request: Request, call_next):
        # Chặn body ingest quá cỡ TRƯỚC khi FastAPI đọc/parse cả thân request.
        if request.url.path.endswith("/telemetry/events"):
            length = request.headers.get("content-length")
            if length and length.isdigit() and int(length) > settings.telemetry_max_body_bytes:
                return JSONResponse(
                    status_code=413,
                    content={
                        "error": {
                            "code": "payload_too_large",
                            "message": "Payload telemetry quá lớn.",
                        }
                    },
                )
        return await call_next(request)

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.api_prefix)

    @app.get("/")
    async def root() -> dict:
        return {"name": settings.app_name, "docs": "/docs", "api": settings.api_prefix}

    return app


app = create_app()
