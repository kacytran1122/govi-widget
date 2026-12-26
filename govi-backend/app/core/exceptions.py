"""Lỗi nghiệp vụ + handler chuẩn hoá response lỗi.

Service ném `NotFoundError`, `ConflictError`... — không cần biết HTTP. Handler ở
đây dịch sang JSON đồng nhất: {"error": {"code", "message"}}.
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code = 400
    code = "app_error"

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        code: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if code is not None:
            self.code = code


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"


class ConflictError(AppError):
    status_code = 409
    code = "conflict"


class UnauthorizedError(AppError):
    """Chưa đăng nhập, hoặc token hỏng/hết hạn. Portal thấy 401 thì đá về /dang-nhap."""

    status_code = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    """Đăng nhập rồi nhưng không đủ quyền. KHÁC 401: đăng nhập lại cũng không cứu được."""

    status_code = 403
    code = "forbidden"


class ValidationError(AppError):
    """Dữ liệu người dùng gửi lên sai LUẬT NGHIỆP VỤ (file quá cỡ, sai định dạng...).

    Khác `RequestValidationError` của FastAPI — cái đó là sai hình dạng request.
    Thông điệp của lỗi này đi thẳng tới người dân, nên phải viết cho người đọc.
    """

    status_code = 400
    code = "validation_error"


class ServiceUnavailableError(AppError):
    status_code = 503
    code = "service_unavailable"


def _error_body(code: str, message: str, extra: dict | None = None) -> dict:
    body: dict = {"error": {"code": code, "message": message}}
    if extra:
        body["error"].update(extra)
    return body


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_body(exc.code, exc.message),
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=_error_body(
                "validation_error", "Dữ liệu gửi lên không hợp lệ.", {"detail": exc.errors()}
            ),
        )

    @app.exception_handler(Exception)
    async def _unhandled_error(request: Request, exc: Exception) -> JSONResponse:
        import logging

        logging.getLogger("govi").exception(
            "Lỗi không xử lý | %s %s | %s",
            request.method,
            request.url.path,
            exc,
        )
        return JSONResponse(
            status_code=500,
            content=_error_body("internal_error", "Server gặp sự cố. Vui lòng thử lại sau."),
        )
