"""Dependency dùng chung cho router. Wire session -> service ở một chỗ, route
chỉ khai `service: SubmissionService = Depends(get_submission_service)`.
"""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_session
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.schemas.auth import CurrentUser
from app.services.auth.auth_service import AuthService
from app.services.auth.jwt_service import verify_access_token
from app.services.form_health_service import FormHealthService
from app.services.insights.analyze_service import InsightAnalyzeService
from app.services.insights.insight_service import InsightService
from app.services.radar.match_service import RadarService
from app.services.radar.policy_service import PolicyAdminService
from app.services.submission_service import SubmissionService
from app.services.telemetry_service import TelemetryService

SessionDep = Annotated[AsyncSession, Depends(get_session)]


def get_submission_service(session: SessionDep) -> SubmissionService:
    return SubmissionService(session)


SubmissionServiceDep = Annotated[SubmissionService, Depends(get_submission_service)]


def get_telemetry_service(session: SessionDep) -> TelemetryService:
    return TelemetryService(session)


TelemetryServiceDep = Annotated[TelemetryService, Depends(get_telemetry_service)]


def get_form_health_service(session: SessionDep) -> FormHealthService:
    return FormHealthService(session)


FormHealthServiceDep = Annotated[FormHealthService, Depends(get_form_health_service)]


def get_radar_service(session: SessionDep) -> RadarService:
    return RadarService(session)


RadarServiceDep = Annotated[RadarService, Depends(get_radar_service)]


def get_policy_admin_service(session: SessionDep) -> PolicyAdminService:
    return PolicyAdminService(session)


PolicyAdminServiceDep = Annotated[PolicyAdminService, Depends(get_policy_admin_service)]


def get_insight_service(session: SessionDep) -> InsightService:
    return InsightService(session)


InsightServiceDep = Annotated[InsightService, Depends(get_insight_service)]


def get_insight_analyze_service(session: SessionDep) -> InsightAnalyzeService:
    return InsightAnalyzeService(session)


InsightAnalyzeServiceDep = Annotated[
    InsightAnalyzeService, Depends(get_insight_analyze_service)
]


# ── Xác thực ─────────────────────────────────────────────────────────────────
# Token do Keycloak phát (xem govi-infra/terraform/keycloak). Gắn bảo vệ cho cả
# một nhóm route bằng `APIRouter(dependencies=[Depends(require_admin)])` — đặt ở
# router thay vì từng hàm để không bao giờ có chuyện thêm route mới mà quên chốt.


def get_auth_service() -> AuthService:
    return AuthService()


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]

# auto_error=False: tự xử lý trường hợp thiếu header để lỗi ra đúng hình dạng
# {"error": {"code", "message"}} như mọi lỗi khác, thay vì {"detail": ...} của FastAPI.
_bearer_scheme = HTTPBearer(auto_error=False, description="Access token của Keycloak")

BearerDep = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)]

ROLE_ADMIN = "admin"



# Danh tính giả dùng khi `AUTH_BYPASS=true`. Đặt tên nhìn phát biết ngay là đồ
# tạm, để nếu nó lỡ lọt vào cột `reviewed_by` của dữ liệu thật thì còn nhận ra.
_BYPASS_USER = CurrentUser(
    subject="00000000-0000-0000-0000-00000000dev0",
    username="dev-bypass",
    roles=[ROLE_ADMIN],
)


async def get_current_user(credentials: BearerDep) -> CurrentUser:
    # ⚠️ Xem `Settings.auth_bypass` — chỉ dùng lúc Keycloak chưa dựng xong.
    if settings.auth_bypass:
        return _BYPASS_USER

    if credentials is None:
        raise UnauthorizedError("Thiếu token đăng nhập.")
    return await verify_access_token(credentials.credentials)


CurrentUserDep = Annotated[CurrentUser, Depends(get_current_user)]


async def require_admin(user: CurrentUserDep) -> CurrentUser:
    """Realm Govi chỉ có một role. Ai không có nó thì không đụng được route quản trị."""
    if ROLE_ADMIN not in user.roles:
        raise ForbiddenError("Tài khoản không có quyền quản trị.")
    return user


AdminUserDep = Annotated[CurrentUser, Depends(require_admin)]
