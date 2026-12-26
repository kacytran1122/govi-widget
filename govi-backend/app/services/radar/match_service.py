"""Đường KÉO: hồ sơ của MỘT công dân × mọi tín hiệu -> danh sách thẻ.

    fetch_profile -> build_attributes -> ba nguồn tín hiệu -> xếp hạng -> cắt

Chi phí thực nằm ở lời gọi `fetch_profile` ra ngoài; phần khớp là vài trăm micro
giây trong RAM (N chính sách × 1 hồ sơ).

BẤT BIẾN RIÊNG TƯ: hàm này nhận hồ sơ đầy đủ nhưng CHỈ trả `Signal` — câu chữ đã
chưng cất. Tập thuộc tính đã tính không bao giờ được đính vào kết quả. Xem
`tests/test_radar_api.py::test_response_never_leaks_profile_data`.
"""

from __future__ import annotations

from collections.abc import Collection
from datetime import date, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.policy import Policy
from app.repositories.policy import PolicyRepository
from app.schemas.common import Citation
from app.schemas.radar import LinkedProcedure, Signal, SignalKind, SignalsResponse
from app.services.profile_service import fetch_profile
from app.services.radar import predicate as P
from app.services.radar.expiry_service import build_expiry_signals, next_transition_on, urgency_for
from app.services.radar.life_event_service import build_life_event_signals
from app.services.radar.vocabulary import ATTRIBUTES, build_attributes, days_until

# Gấp nhất lên đầu — người dân thường chỉ đọc thẻ trên cùng.
URGENCY_ORDER = {"qua_han": 0, "gap": 1, "khan": 2, "som": 3, "thong_tin": 4}

# Thẻ không gắn hạn xếp sau mọi thẻ có hạn (số lớn giả trong khoá sắp xếp).
_NO_DEADLINE = 10**9

DEFAULT_LIMIT = 20


def rank(signals: list[Signal]) -> list[Signal]:
    """Khẩn cấp trước, rồi tới hạn gần trước. `slug` chốt hạ để thứ tự TẤT ĐỊNH —
    cùng đầu vào phải cho cùng thứ tự, nếu không cache và test đều không tin được."""
    return sorted(
        signals,
        key=lambda s: (
            URGENCY_ORDER.get(s.urgency, 99),
            s.days_left if s.days_left is not None else _NO_DEADLINE,
            s.slug,
        ),
    )


def _source_caveat(used_attrs: set[str]) -> str | None:
    """Ghép cảnh báo nguồn nếu predicate dựa vào dữ liệu KHÔNG lấy từ CSDL quốc
    gia về dân cư (nghề nghiệp, học vấn — đã bị bỏ khỏi Điều 9 Luật Căn cước 2023).
    Người dân có quyền biết kết luận dựa trên nguồn nào."""
    notes = {ATTRIBUTES[a].note for a in used_attrs if a in ATTRIBUTES and ATTRIBUTES[a].note}
    return " ".join(sorted(notes)) if notes else None


def _procedure(policy: Policy) -> LinkedProcedure | None:
    if not policy.linked_procedures:
        return None
    first = policy.linked_procedures[0]
    if not isinstance(first, dict):
        return None
    try:
        return LinkedProcedure.model_validate(first)
    except ValueError:
        return None


def _citations(policy: Policy) -> list[Citation]:
    out: list[Citation] = []
    for raw in policy.citations or []:
        if not isinstance(raw, dict):
            continue
        try:
            out.append(Citation.model_validate(raw))
        except ValueError:
            continue
    return out


def build_policy_signals(
    policies: list[Policy], attrs: dict[str, Any], today: date
) -> tuple[list[Signal], int]:
    """Chạy predicate của từng chính sách trên tập thuộc tính.

    Trả `(thẻ khớp, số chính sách KHÔNG ĐỦ DỮ LIỆU để xét)`.

    Con số thứ hai không phải phụ phẩm: nó là bằng chứng nguồn dữ liệu nào chưa
    liên thông — một đầu ra có giá trị cho cơ quan quản lý (spec §4.3).
    """
    signals: list[Signal] = []
    insufficient = 0

    for policy in policies:
        verdict = P.evaluate(policy.predicate, attrs)
        if verdict is None:
            insufficient += 1
            continue
        if verdict is False:
            continue

        days_left = days_until(policy.deadline, today) if policy.deadline else None
        urgency = (urgency_for(days_left) or "thong_tin") if days_left is not None else "thong_tin"
        used = P.validate(policy.predicate).used_attrs

        signals.append(
            Signal(
                # `version` nằm trong slug: publish lại là thẻ MỚI, không bị bộ
                # chống-nhắc-trùng nuốt mất bản đã sửa.
                slug=f"quyen_loi:{policy.slug}:{policy.version}",
                kind="quyen_loi",
                urgency=urgency,
                title=policy.title,
                detail=policy.benefit_plain,
                why=P.explain(policy.predicate, attrs),
                deadline=policy.deadline,
                days_left=days_left,
                citations=_citations(policy),
                procedure=_procedure(policy),
                next_transition_on=(
                    next_transition_on(policy.deadline, days_left)
                    if policy.deadline and days_left is not None
                    else None
                ),
                source_caveat=_source_caveat(used),
            )
        )

    return signals, insufficient


class RadarService:
    def __init__(self, session: AsyncSession) -> None:
        self.policies = PolicyRepository(session)

    async def signals_for(
        self,
        citizen_id: str | None,
        today: date | None = None,
        limit: int = DEFAULT_LIMIT,
        kinds: Collection[SignalKind] | None = None,
    ) -> SignalsResponse:
        """Ba nguồn tín hiệu gộp lại, xếp hạng, cắt theo `limit`.

        `kinds` lọc theo LOẠI tín hiệu, mặc định `None` = lấy cả ba. Nó CHẶN
        NGAY Ở KHÂU DỰNG chứ không lọc kết quả cuối: cô lập một nhánh để soi
        thì nhánh kia phải không chạy chút nào, chứ không phải chạy xong mới
        bỏ đi — như vậy lỗi bên nhánh không quan tâm cũng không làm hỏng phép
        đo. Nó chỉ thu hẹp được, không bao giờ mở rộng, nên để mở cho
        extension như phần còn lại của endpoint này là an toàn.
        """
        today = today or date.today()
        want = set(kinds) if kinds else None

        def wanted(kind: SignalKind) -> bool:
            return want is None or kind in want

        # Kéo -> dùng -> VỨT. Hồ sơ không được lưu xuống đâu cả, và không đi
        # tiếp xuống trình duyệt: chỉ `Signal` rời khỏi hàm này.
        profile = fetch_profile(citizen_id)
        attrs = build_attributes(profile, today=today)

        signals: list[Signal] = []
        if wanted("han_giay_to"):
            signals += build_expiry_signals(profile, today=today)
        if wanted("su_kien_doi"):
            signals += build_life_event_signals(profile, today=today)

        insufficient = 0
        if wanted("quyen_loi"):
            policy_signals, insufficient = build_policy_signals(
                await self.policies.list_active(today), attrs, today
            )
            signals += policy_signals

        ranked = rank(signals)
        return SignalsResponse(
            signals=ranked[:limit],
            total=len(ranked),
            insufficient_data_count=insufficient,
            computed_at=datetime.now().isoformat(timespec="seconds"),
            as_of=today,
        )
