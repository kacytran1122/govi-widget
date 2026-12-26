"""Chặn hồi quy chất lượng truy hồi bằng bộ eval đối kháng (`evals/`).

VÌ SAO CÓ FILE NÀY: các test khác kiểm HÀNH VI (gõ X ra Y). File này kiểm CHẤT
LƯỢNG TỔNG THỂ trên một tập ca mà engine chưa từng được tinh chỉnh theo. Sửa
corpus hay đổi trọng số BM25 có thể làm một ca lẻ đúng lên mà kéo cả tập đi xuống
— đúng loại hồi quy không test đơn lẻ nào bắt được.

NGƯỠNG ĐẶT DƯỚI MỨC ĐO ĐƯỢC HIỆN TẠI, có chủ ý. Đây là lưới chặn sập, không phải
mục tiêu phấn đấu. Đặt ngưỡng sát mức hiện tại thì mọi thay đổi corpus vô hại cũng
làm CI đỏ, và người ta sẽ học cách bỏ qua nó — một cái chuông báo cháy kêu suốt
ngày thì không ai còn nghe.

Số đo tại thời điểm viết (18/07/2026):

    Từ chối đúng   0.800   (12/15)
    Recall@1       0.737   (28/38)
    Recall@5       0.816   (31/38)

So với bộ eval gốc của đội (Recall@5 1.000, từ chối 1.000): chênh lệch này KHÔNG
phải lỗi, nó là khoảng cách giữa "đội tự soạn câu hỏi" và "người lạ gõ" — đúng thứ
bộ này sinh ra để đo. Xem `evals/smart_search_cases.json` và `docs/AI-SAFETY.md`.
"""

import pytest

from evals.run_smart_search_eval import run

# Ngưỡng sập. Xuống dưới mức này là chất lượng đã hỏng thật, không phải nhiễu.
MIN_REFUSAL = 0.70
MIN_RECALL_1 = 0.65
MIN_RECALL_5 = 0.75


@pytest.fixture(scope="module")
def report():
    return run()


def test_refusal_accuracy_holds(report):
    """Quan trọng nhất trong ba chỉ số: thà im lặng còn hơn chỉ sai đường."""
    assert report["refusal_accuracy"] >= MIN_REFUSAL, (
        f"Từ chối đúng tụt còn {report['refusal_accuracy']:.3f} "
        f"(ngưỡng {MIN_REFUSAL}). Engine đang trả lời những câu lẽ ra phải từ chối."
    )


def test_recall_at_1_holds(report):
    assert report["recall_at_1"] >= MIN_RECALL_1, (
        f"Recall@1 tụt còn {report['recall_at_1']:.3f} (ngưỡng {MIN_RECALL_1})."
    )


def test_recall_at_5_holds(report):
    assert report["recall_at_5"] >= MIN_RECALL_5, (
        f"Recall@5 tụt còn {report['recall_at_5']:.3f} (ngưỡng {MIN_RECALL_5})."
    )
