"""Chạy bộ eval đối kháng cho smart search và in báo cáo.

    .venv312/bin/python evals/run_smart_search_eval.py
    .venv312/bin/python evals/run_smart_search_eval.py --verbose   # in từng ca sai

Bộ ca ở `evals/smart_search_cases.json` — đọc phần `_readme` trong đó để biết vì
sao bộ này tồn tại song song với bộ eval gốc của đội.

Ba chỉ số, xếp theo mức quan trọng với người dân:

  Từ chối đúng   ngoài phạm vi thì phải nói thẳng là chưa hỗ trợ. Quan trọng NHẤT:
                 một hướng dẫn sai tốn của người dân cả chuyến đi, còn một lời từ
                 chối thành thật chỉ tốn của họ một lần tra Google.
  Recall@1       kết quả đầu tiên đã đúng chưa — cái người dân bấm vào.
  Recall@5       thủ tục đúng có nằm trong danh sách hiện ra không.

Không có ngưỡng "đạt/không đạt" ở đây. Ngưỡng chặn hồi quy nằm ở
`tests/test_smart_search_eval.py`; file này để ĐỌC con số thật.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.ai.smart_search_service import get_engine  # noqa: E402

CASES_PATH = Path(__file__).parent / "smart_search_cases.json"


def _ids(result: dict) -> list[str]:
    """Mỗi kết quả có thể mang `internalId` (TTHC_0xx) hoặc `procedureId` (mã dịch
    vụ công). Ca eval khai theo TTHC_0xx nên ưu tiên `internalId`, nhưng vẫn nhận
    cả `procedureId` để ca viết theo mã thủ tục cũng chấm được."""
    out = []
    for item in result.get("results", []):
        for key in ("internalId", "procedureId"):
            value = item.get(key)
            if value:
                out.append(str(value))
    return out


def run(verbose: bool = False) -> dict:
    cases = json.loads(CASES_PATH.read_text(encoding="utf-8"))
    engine = get_engine()

    in_scope = cases["in_scope"]
    out_scope = cases["out_of_scope"]

    hit1 = hit5 = 0
    misses: list[tuple[str, list[str], list[str]]] = []

    for case in in_scope:
        got = _ids(engine.search(case["q"], limit=5))
        expect = set(case["expect"])
        if got and got[0] in expect:
            hit1 += 1
        if expect & set(got[:5]):
            hit5 += 1
        else:
            misses.append((case["q"], case["expect"], got[:3]))

    refused = 0
    wrong_answers: list[tuple[str, str]] = []
    for case in out_scope:
        result = engine.search(case["q"], limit=5)
        if result["outcome"] == "out_of_scope" and not result["results"]:
            refused += 1
        else:
            top = _ids(result)
            wrong_answers.append((case["q"], top[0] if top else result["outcome"]))

    n_in, n_out = len(in_scope), len(out_scope)
    report = {
        "in_scope_cases": n_in,
        "out_of_scope_cases": n_out,
        "recall_at_1": hit1 / n_in,
        "recall_at_5": hit5 / n_in,
        "refusal_accuracy": refused / n_out,
    }

    print(f"\nBộ eval đối kháng — {n_in} ca trong phạm vi, {n_out} ca ngoài phạm vi\n")
    print(f"  Từ chối đúng   {refused}/{n_out}   {report['refusal_accuracy']:.3f}")
    print(f"  Recall@1       {hit1}/{n_in}   {report['recall_at_1']:.3f}")
    print(f"  Recall@5       {hit5}/{n_in}   {report['recall_at_5']:.3f}")

    if wrong_answers:
        print(f"\n  ⚠ {len(wrong_answers)} ca ngoài phạm vi KHÔNG bị từ chối:")
        for q, got in wrong_answers:
            print(f"      {q!r} -> {got}")

    if verbose and misses:
        print(f"\n  {len(misses)} ca trượt cả top-5:")
        for q, expect, got in misses:
            print(f"      {q!r}\n        mong đợi {expect}, nhận {got}")

    print()
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verbose", action="store_true", help="in từng ca sai")
    run(verbose=parser.parse_args().verbose)
