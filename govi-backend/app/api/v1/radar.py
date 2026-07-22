"""Govi Radar — đường KÉO: trả các việc công dân nên làm, ngay lúc họ có mặt.

Gộp ba nguồn tín hiệu (hạn giấy tờ, mốc đời người, chính sách khớp) thành một
danh sách thẻ đã xếp hạng. Xem docs/policy-radar-spec.md §5.4.

⚠️ KHÔNG AUTH LÀ CHỦ Ý, KHÔNG PHẢI LỖ BẢO MẬT BỊ BỎ QUÊN.

Người gọi route này là extension chạy trong trình duyệt của người dân. Ở giai
đoạn hiện tại chưa có phiên đăng nhập nào để mà kiểm: extension chỉ chèn form vào
Cổng Dịch vụ công, chưa tích hợp danh tính của cổng. Bắt token ở đây bây giờ
nghĩa là ghim một bí mật vào gói extension phát cho mọi người — thứ đó không phải
xác thực, chỉ là bí mật công khai và tạo cảm giác an toàn giả.

VÌ SAO CHẤP NHẬN ĐƯỢC TRONG LÚC CHỜ — điều kiện tiên quyết là KHÔNG CÓ DỮ LIỆU
THẬT SAU ENDPOINT NÀY:
  · `fetch_profile()` đọc `_PROFILES` — vài hồ sơ persona dựng sẵn trong RAM,
    không nối CSDL quốc gia về dân cư. `citizen_id` ở query chỉ để đổi persona
    khi demo, không tra được ai có thật.
  · Chỉ ĐỌC, không có đường ghi.
  · Response là `Signal` — câu chữ đã chưng cất. Hồ sơ và tập thuộc tính đã tính
    KHÔNG BAO GIỜ rời khỏi `match_service`; xem bất biến riêng tư ở docstring của
    `signals_for()` và `tests/test_radar_api.py::test_response_never_leaks_profile_data`.
  · Điều kiện thụ hưởng nằm ở phía server, chỉ kết luận đi xuống trình duyệt.
Cùng mức phơi bày với `/insights` và `/telemetry/events` — cả ba đều là đường của
extension/người dân, đối lập với nhóm `/policies`, `/submissions`, `/admin/*`
vốn đã nằm sau `require_admin`.

KẾ HOẠCH SIẾT — GẮN VỚI VNeID, KHÔNG PHẢI "ĐỂ SAU CHO ĐẸP":
việc nối `fetch_profile()` vào CSDL dân cư thật và việc bắt xác thực ở đây là
MỘT thay đổi, không được tách rời. Ngày extension đăng nhập được bằng VNeID:
`citizen_id` biến mất khỏi query (suy ra từ `sub` của token, không do người gọi
khai), route nhận `Depends` kiểm token như `/admin/*`, và mỗi công dân chỉ đọc
được thẻ của chính mình. Đến lúc đó sửa đúng file này + `background.js` phía
extension. Nối dữ liệu thật mà chưa siết = IDOR đọc hồ sơ toàn dân theo số định
danh — nên hai việc phải đi cùng nhau.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import RadarServiceDep
from app.schemas.policy import AttributeInfo, OperatorInfo, VocabularyResponse
from app.schemas.radar import SignalKind, SignalsResponse
from app.services.radar.vocabulary import (
    ATTRIBUTES,
    OPERATOR_LABELS,
    OPERATORS_BY_KIND,
)

router = APIRouter(prefix="/radar", tags=["radar"])

# "Tua thời gian" để demo: xem thẻ đổi bậc khẩn cấp khi tới gần hạn.
AsOfParam = Annotated[
    date | None,
    Query(description="Tính thẻ như thể hôm nay là ngày này (yyyy-mm-dd)."),
]


# Lọc theo loại tín hiệu — lặp lại được: `?kind=quyen_loi&kind=han_giay_to`.
# Có để SOI TỪNG NHÁNH khi kiểm thử: ba nguồn tín hiệu trộn chung một danh sách
# nên nhìn kết quả đầy đủ rất khó biết thẻ nào do nhánh nào sinh ra. Bỏ trống =
# cả ba, tức hành vi của extension không đổi.
KindParam = Annotated[
    list[SignalKind] | None,
    Query(description="Chỉ lấy các loại tín hiệu này. Bỏ trống = tất cả."),
]


@router.get("/signals", response_model=SignalsResponse)
async def get_signals(
    service: RadarServiceDep,
    citizen_id: str | None = None,
    as_of: AsOfParam = None,
    kind: KindParam = None,
) -> SignalsResponse:
    return await service.signals_for(citizen_id, today=as_of, kinds=kind)


@router.get("/vocabulary", response_model=VocabularyResponse)
async def get_vocabulary() -> VocabularyResponse:
    """Từ vựng thuộc tính cho bộ chọn điều kiện ở portal.

    Portal đọc từ đây thay vì chép tay sang TypeScript — hai bản sẽ lệch nhau,
    và lệch từ vựng nghĩa là cán bộ soạn ra điều kiện mà backend từ chối.
    Thêm thuộc tính mới chỉ phải sửa một chỗ: `vocabulary.py`.
    """
    return VocabularyResponse(
        attributes=[
            AttributeInfo(
                name=spec.name,
                kind=spec.kind.value,
                label=spec.label,
                sensitivity=spec.sensitivity.value,
                note=spec.note,
                operators=list(OPERATORS_BY_KIND[spec.kind]),
            )
            for spec in ATTRIBUTES.values()
        ],
        operators=[OperatorInfo(op=op, label=label) for op, label in OPERATOR_LABELS.items()],
    )
