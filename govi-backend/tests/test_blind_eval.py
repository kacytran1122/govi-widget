"""Regression trên bộ eval blind — câu hỏi không copy alias nội bộ."""

import json
from pathlib import Path

import pytest

from app.services.ai.smart_search_service import get_engine, smart_search

BLIND_EVAL = Path(__file__).resolve().parents[1] / "app" / "data" / "smart_search" / "v1" / "blind_eval.json"


@pytest.fixture(scope="module", autouse=True)
def _warm_engine():
    get_engine.cache_clear()
    get_engine()
    yield
    get_engine.cache_clear()


def _load_cases():
    data = json.loads(BLIND_EVAL.read_text(encoding="utf-8"))
    return data["cases"]


@pytest.mark.parametrize("case", _load_cases(), ids=lambda c: c["id"])
def test_blind_eval_case(case):
    result = smart_search(case["query"])
    assert result.outcome == case["expect_outcome"], (
        f"{case['query']!r} → {result.outcome}, note={result.note!r}"
    )
    if case["expect_outcome"] != "result":
        return
    ids = [item.procedure_id for item in result.results[:5]]
    expected = case.get("expect_in_top5") or []
    assert any(pid in ids for pid in expected), f"top5={ids}, expected one of {expected}"
