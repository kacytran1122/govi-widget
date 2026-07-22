"""Đo gợi ý có tác dụng thật không — so nhóm THẤY callout với nhóm bị NÍN.

Xem docs/insight-spec.md §5. Không có phần này thì cả tính năng là niềm tin,
không phải kết quả.

VÌ SAO KHÔNG SO "phiên có nudge" VỚI "phiên không có nudge":
cách đó sai hệ thống. Nudge chỉ hiện cho người đang bí, nên nhóm "không có nudge"
vốn đã dễ hơn từ đầu — phép so sẽ kết luận nudge làm mọi thứ tệ đi kể cả khi nó
đang cứu người. Nhóm đối chứng ĐÚNG là những phiên đã qua HẾT chốt chặn §3.4
(tức là đã đủ điều kiện hiện) nhưng bị nín ngẫu nhiên. Extension bắn `nudge_shown`
kèm `meta.holdout` cho CẢ hai nhóm, chính là để có phép so này.

Cú pháp SQL giữ PORTABLE như `candidates.py`: kéo hàng về rồi gộp bằng Python.
Lọc trên cột JSON (`meta->>'holdout'`) mỗi DB một kiểu, mà ở quy mô này thì
chênh lệch không đáng để đánh đổi lấy việc test không chạy được trên SQLite.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from math import erfc, sqrt

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.core.config import settings
from app.models.field_event import FieldEvent
from app.models.field_insight import FieldInsight


@dataclass(frozen=True)
class Arm:
    """Một nhánh của phép so."""

    sessions: int
    error_rate: float
    abandon_rate: float


@dataclass(frozen=True)
class Effect:
    """Kết quả đo cho MỘT gợi ý đang phát sóng.

    `enough_sample=False` thì mọi con số bên dưới CHỈ để tham khảo nội bộ, portal
    phải ghi thẳng "chưa đủ dữ liệu" chứ không được hiện phần trăm. Hiện một con
    số rút từ 3 phiên đối chứng còn tệ hơn không hiện gì: nó trông như bằng chứng.
    """

    shown: Arm
    held: Arm
    enough_sample: bool
    #  <0 nghĩa là nhóm thấy callout ÍT lỗi hơn → gợi ý đang có tác dụng.
    error_delta: float | None
    abandon_delta: float | None
    # Xác suất thấy chênh lệch này (hoặc lớn hơn) NẾU gợi ý thật ra chẳng làm gì.
    # None khi một nhánh rỗng. Xem `_p_value`.
    p_value: float | None = None
    # `error_delta` có phân biệt được với nhiễu không. Đây mới là thứ cán bộ cần
    # đọc, không phải con số phần trăm.
    significant: bool = False


def _rate(hits: int, total: int) -> float:
    return hits / total if total else 0.0


def _relative_delta(shown: float, held: float) -> float | None:
    """Chênh lệch TƯƠNG ĐỐI so với nhóm đối chứng.

    Đối chứng bằng 0 thì không có mẫu số — trả None thay vì chia cho 0 hay bịa
    ra 100%. "Nhóm đối chứng không ai lỗi" là thông tin, không phải lỗi tính.
    """
    if held == 0:
        return None
    return (shown - held) / held


#: Ngưỡng quen thuộc. Không phải chân lý, nhưng phải chốt MỘT chỗ thay vì để
#: mỗi người đọc tự định nghĩa "chênh lệch đáng kể" theo cảm giác.
P_VALUE_THRESHOLD = 0.05


def _p_value(shown: Arm, held: Arm) -> float | None:
    """Kiểm định hai tỉ lệ (z-test), hai phía. Trả xác suất thấy chênh lệch này
    hoặc lớn hơn NẾU gợi ý thật ra không có tác dụng gì.

    VÌ SAO CẦN: `error_delta` một mình đánh lừa người đọc. Nhánh đối chứng chỉ
    ~25 phiên, nên chênh 60% giữa hai nhánh xảy ra khá thường xuyên hoàn toàn do
    ngẫu nhiên. Đã gặp thật: một gợi ý cho delta +64.8% trông như đang phản tác
    dụng, p=0.26 — tức không phân biệt được với nhiễu. Không có con số này thì
    cán bộ sẽ gỡ một gợi ý đang chạy tốt.

    Tự cài chứ không kéo scipy về: đúng một công thức mười dòng, không đáng thêm
    một phụ thuộc nặng vào image.
    """
    n1, n2 = shown.sessions, held.sessions
    if n1 == 0 or n2 == 0:
        return None
    p1, p2 = shown.error_rate, held.error_rate
    pooled = (p1 * n1 + p2 * n2) / (n1 + n2)
    se = sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
    if se == 0:
        return None  # hai nhánh cùng 0% hoặc cùng 100% — không có gì để kiểm
    return erfc(abs((p1 - p2) / se) / sqrt(2))


def sessions_needed(effect: "Effect") -> int | None:
    """Còn thiếu bao nhiêu phiên đối chứng nữa mới đủ ngưỡng mẫu.

    Để panel nói được "cần thêm ~N phiên" thay vì bỏ mặc cán bộ chờ vô định.
    """
    missing = settings.insight_effect_min_held - effect.held.sessions
    return missing if missing > 0 else None


def compute(
    shown_sessions: set,
    held_sessions: set,
    error_sessions: set,
    abandon_sessions: set,
    *,
    min_shown: int,
    min_held: int,
) -> Effect:
    """HÀM THUẦN — toàn bộ phép so test được bằng số, không cần dựng DB.

    Đếm theo PHIÊN chứ không theo sự kiện: một người sửa sai 5 lần ở cùng một ô
    vẫn là một phiên gặp lỗi. Đếm theo sự kiện thì vài phiên cá biệt sẽ lái cả
    kết luận.
    """
    shown = Arm(
        sessions=len(shown_sessions),
        error_rate=_rate(len(shown_sessions & error_sessions), len(shown_sessions)),
        abandon_rate=_rate(len(shown_sessions & abandon_sessions), len(shown_sessions)),
    )
    held = Arm(
        sessions=len(held_sessions),
        error_rate=_rate(len(held_sessions & error_sessions), len(held_sessions)),
        abandon_rate=_rate(len(held_sessions & abandon_sessions), len(held_sessions)),
    )

    enough = shown.sessions >= min_shown and held.sessions >= min_held
    p = _p_value(shown, held)
    return Effect(
        shown=shown,
        held=held,
        enough_sample=enough,
        error_delta=_relative_delta(shown.error_rate, held.error_rate),
        abandon_delta=_relative_delta(shown.abandon_rate, held.abandon_rate),
        p_value=p,
        # Đủ mẫu VÀ qua kiểm định mới gọi là có tín hiệu. Hai điều kiện khác
        # nhau: đủ mẫu là "đã đo đủ lâu", qua kiểm định là "chênh lệch không
        # phải do may rủi". Thiếu một trong hai thì câu trả lời trung thực là
        # "chưa kết luận được", không phải một con số phần trăm.
        significant=enough and p is not None and p < P_VALUE_THRESHOLD,
    )


def _since(bucket: dict[str, set], name: str, mark: datetime) -> set:
    """Phiên thuộc nhóm `name` và xảy ra SAU mốc duyệt."""
    return {sid for sid, at in bucket.get(name, set()) if at is not None and at >= mark}


async def collect(
    session: AsyncSession, insights: list[FieldInsight]
) -> dict[str, Effect]:
    """Đo cho một loạt gợi ý trong MỘT lượt quét bảng.

    Trả `{str(insight.id): Effect}`. Gợi ý chưa từng được duyệt (`reviewed_at`
    trống) thì không có mốc bắt đầu → bỏ qua, không trả khoá.

    Chỉ tính sự kiện SAU `reviewed_at`: trước lúc duyệt thì chưa ai thấy callout,
    gộp cả giai đoạn đó vào là tự pha loãng kết quả của chính mình.
    """
    live = [i for i in insights if i.reviewed_at is not None]
    if not live:
        return {}

    pairs = {(i.procedure_id, i.field_id) for i in live}
    # Mốc sớm nhất trong lô — kéo một lần rồi lọc theo từng gợi ý trong Python.
    earliest = min(i.reviewed_at for i in live)

    stmt = select(
        FieldEvent.procedure_id,
        FieldEvent.field_id,
        FieldEvent.type,
        FieldEvent.session_id,
        FieldEvent.meta,
        FieldEvent.created_at,
    ).where(
        FieldEvent.created_at >= earliest,
        FieldEvent.field_id.is_not(None),
        FieldEvent.type.in_(
            ["nudge_shown", "field_error", "field_abandon"]
        ),
    )
    rows = [r for r in (await session.execute(stmt)).all() if (r[0], r[1]) in pairs]

    # (procedure, field) → {sự kiện: {(session_id, created_at)}}
    buckets: dict[tuple[str, str], dict[str, set]] = defaultdict(
        lambda: defaultdict(set)
    )
    for procedure, fid, etype, session_id, meta, created_at in rows:
        key = (procedure, fid)
        if etype == "nudge_shown":
            # `holdout` do extension gắn. Thiếu khoá → coi như ĐÃ HIỆN: dữ liệu
            # cũ từ trước khi có holdout không được phép trôi vào nhóm đối chứng
            # và làm nhóm đó trông tốt lên.
            arm = "held" if (meta or {}).get("holdout") is True else "shown"
            buckets[key][arm].add((session_id, created_at))
        else:
            buckets[key][etype].add((session_id, created_at))

    out: dict[str, Effect] = {}
    for insight in live:
        bucket = buckets.get((insight.procedure_id, insight.field_id), {})
        mark = insight.reviewed_at
        out[str(insight.id)] = compute(
            _since(bucket, "shown", mark),
            _since(bucket, "held", mark),
            _since(bucket, "field_error", mark),
            _since(bucket, "field_abandon", mark),
            min_shown=settings.insight_effect_min_shown,
            min_held=settings.insight_effect_min_held,
        )
    return out


def should_auto_retire(effect: Effect) -> bool:
    """Gợi ý đã chạy đủ lâu mà KHÔNG cải thiện gì thì tự rút.

    Spec §5: "gợi ý sai phải tự rút, không nằm đó mãi." Ngưỡng cố ý cao
    (`insight_effect_retire_after`, mặc định 500 phiên) — rút nhầm một gợi ý
    đang tốt vì n nhỏ còn tệ hơn để nó chạy thêm một tuần.

    "Không cải thiện" = lỗi ở nhóm thấy callout KHÔNG thấp hơn nhóm đối chứng.
    Chưa đủ mẫu đối chứng thì KHÔNG rút — thiếu bằng chứng không phải bằng chứng
    ngược lại.
    """
    if not effect.enough_sample:
        return False
    if effect.shown.sessions < settings.insight_effect_retire_after:
        return False
    return effect.error_delta is not None and effect.error_delta >= 0
