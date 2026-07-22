"""Rate limit endpoint AI — chặn spam OCR/validate tốn kém."""

import pytest

from app.api.v1 import ai as ai_api
from app.main import _ai_rate_limiter, reset_ai_rate_limiter
from app.schemas.common import ValidateResponse


@pytest.fixture
def tight_rate_limit(monkeypatch):
    reset_ai_rate_limiter()
    monkeypatch.setattr(_ai_rate_limiter, "max_requests", 2, raising=False)
    monkeypatch.setattr(_ai_rate_limiter, "window_seconds", 60, raising=False)
    yield
    reset_ai_rate_limiter()


@pytest.fixture
def stub_validate(monkeypatch):
    async def _ok(*_args, **_kwargs):
        return ValidateResponse(issues=[], ready=True)

    monkeypatch.setattr(ai_api, "ai_validate", _ok)


async def test_rate_limit_chan_sau_nguong(anon_client, tight_rate_limit, stub_validate):
    payload = {"procedureId": "1.004194", "values": {}, "answers": {}}
    for _ in range(2):
        r = await anon_client.post("/api/v1/ai/validate", json=payload)
        assert r.status_code == 200, r.text

    r = await anon_client.post("/api/v1/ai/validate", json=payload)
    assert r.status_code == 429
    body = r.json()
    assert body["error"]["code"] == "rate_limit_exceeded"
    assert r.headers.get("retry-after") == "60"


async def test_rate_limit_khong_an_endpoint_khac(anon_client, tight_rate_limit):
    for _ in range(5):
        r = await anon_client.get("/api/v1/health")
        assert r.status_code == 200


async def test_rate_limit_intake_cung_bi_chan(anon_client, tight_rate_limit):
    data = {"payload": "not-json"}
    for _ in range(2):
        r = await anon_client.post("/api/v1/intake/submissions", data=data)
        assert r.status_code == 400

    r = await anon_client.post("/api/v1/intake/submissions", data=data)
    assert r.status_code == 429
