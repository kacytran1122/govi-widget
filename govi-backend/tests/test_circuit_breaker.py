"""Circuit breaker FPT Marketplace — ngưng gọi khi lỗi liên tiếp."""

import pytest

from app.core.circuit_breaker import CircuitBreaker
from app.core.exceptions import ServiceUnavailableError
from app.services.ai.fpt_client import fpt_chat_completion, reset_fpt_circuit, reset_fpt_client


@pytest.fixture(autouse=True)
def _reset_breaker():
    reset_fpt_client()
    reset_fpt_circuit()
    yield
    reset_fpt_circuit()


def test_breaker_opens_sau_nguong_loi():
    b = CircuitBreaker(failure_threshold=2, recovery_seconds=60)
    b.before_call()
    b.record_failure()
    b.before_call()
    b.record_failure()
    with pytest.raises(ServiceUnavailableError):
        b.before_call()


def test_breaker_reset_sau_success():
    b = CircuitBreaker(failure_threshold=2, recovery_seconds=60)
    b.record_failure()
    b.record_success()
    b.record_failure()
    b.before_call()  # chưa mở — chỉ 1 lỗi sau success


async def test_fpt_chat_breaker_chan_goi(monkeypatch):
    monkeypatch.setattr(
        "app.services.ai.fpt_client.get_settings",
        lambda: type(
            "S",
            (),
            {
                "fpt_marketplace_api_key": "k",
                "fpt_marketplace_base_url": "https://mkp-api.fptcloud.com",
                "fpt_circuit_failure_threshold": 2,
                "fpt_circuit_recovery_seconds": 60,
            },
        )(),
    )
    reset_fpt_client()
    reset_fpt_circuit()

    calls = {"n": 0}

    class FakeCompletions:
        async def create(self, **_kwargs):
            calls["n"] += 1
            raise RuntimeError("FPT 503")

    class FakeClient:
        chat = type("C", (), {"completions": FakeCompletions()})()

    monkeypatch.setattr("app.services.ai.fpt_client.get_fpt_client", lambda: FakeClient())

    for _ in range(2):
        with pytest.raises(RuntimeError):
            await fpt_chat_completion(model="m", messages=[])

    with pytest.raises(ServiceUnavailableError):
        await fpt_chat_completion(model="m", messages=[])

    assert calls["n"] == 2
