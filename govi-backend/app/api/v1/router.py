"""Gom mọi router v1. Thêm tài nguyên mới = import + include_router một dòng."""

from fastapi import APIRouter

from app.api.v1 import (
    admin_insights,
    ai,
    auth,
    form_health,
    health,
    insights,
    intake,
    legal,
    policies,
    procedures,
    profile,
    radar,
    search,
    submissions,
    telemetry,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(submissions.router)
api_router.include_router(ai.router)
api_router.include_router(intake.router)
api_router.include_router(search.router)
api_router.include_router(legal.router)
api_router.include_router(profile.router)
api_router.include_router(telemetry.router)
api_router.include_router(radar.router)
api_router.include_router(policies.router)
api_router.include_router(procedures.router)
api_router.include_router(insights.router)
api_router.include_router(admin_insights.router)
api_router.include_router(form_health.router)
