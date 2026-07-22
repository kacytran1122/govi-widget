"""Sinh hồ sơ kê khai GIẢ để trang /ho-so của portal có cái để duyệt khi chưa có lượt nộp thật.

    python scripts/seed_submissions.py             # chèn 120 hồ sơ rải trong 60 ngày
    python scripts/seed_submissions.py --count 40  # chèn ít hơn
    python scripts/seed_submissions.py --clean     # xoá sạch hồ sơ do script này sinh

CHỈ dùng cho dev/demo.

Bổ sung cho `seed_demo.py`, KHÔNG thay thế. Hai script ghi vào hai bảng khác nhau và
đó là hai chuyện khác nhau:

  - `seed_demo.py`  → `field_events`, nuôi màn tổng quan (Form Health). Một
    `form_handoff` ở đó nghĩa là "phiên kê khai đã bấm nộp sang hệ chuyên ngành",
    KHÔNG phải "có một hồ sơ để cán bộ mở".
  - script này      → `submissions`, nuôi trang /ho-so.

Nên đừng mong hai con số khớp nhau: chúng đo hai thứ khác nhau.

Đánh dấu để `--clean` xoá đúng: `submissions` không có cột `meta` như `field_events`,
mà `values` thì bị portal render nguyên vẹn (`submission-drawer.tsx` lặp
`Object.entries(values)` không lọc khoá nào) — nhét `_seed` vào đó là cán bộ thấy ngay
một dòng "_seed" trong mục "Người dân đã khai". Vì vậy id sinh tất định bằng `uuid5`
từ một namespace riêng: `--clean` dựng lại đúng dãy id đó mà xoá, không đụng hồ sơ thật.

KHÔNG seed `submission_documents`: file thật nằm ở GCS, chèn con trỏ trỏ vào object
không tồn tại thì nút tải giấy tờ trong drawer trả 404 — demo hỏng khó hiểu hơn là
không có giấy tờ nào.
"""

import argparse
import asyncio
import random
import sys
import uuid
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import insert, null, text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.database import AsyncSessionLocal, engine, mask_database_url  # noqa: E402
from app.models.submission import Submission  # noqa: E402

# Namespace riêng của seeder này. Đổi giá trị = mất dấu vết lứa cũ, `--clean` sẽ
# không xoá được chúng nữa — nên đừng đổi.
SEED_NS = uuid.UUID("6f3a1d24-9c7e-5b18-a0d3-2e51c8b47f90")

DEFAULT_COUNT = 120
DAYS = 60
BATCH = 200

HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô"]
DEM = ["Văn", "Thị", "Hữu", "Minh", "Thu", "Quang", "Ngọc", "Đức", "Hồng", "Anh"]
TEN = ["An", "Bình", "Cường", "Dung", "Giang", "Hà", "Khanh", "Lâm", "Mai", "Sơn", "Tuấn", "Yến"]

TINH = [
    "phường Cửa Nam, Hà Nội",
    "phường Bến Nghé, TP. Hồ Chí Minh",
    "phường Hải Châu, Đà Nẵng",
    "phường Ninh Kiều, Cần Thơ",
    "phường Trần Phú, Hải Phòng",
]

# Phân bố trạng thái — nhiều hồ sơ chờ duyệt để cán bộ có việc mà làm, một ít đã
# quyết. `draft` hiếm: extension chỉ tạo submission lúc người dân bấm nộp.
STATUS_WEIGHTS = [
    ("submitted", 42),
    ("validated", 24),
    ("approved", 20),
    ("rejected", 10),
    ("draft", 4),
]

REVIEWERS = ["admin", "canbo.hn", "canbo.dn"]

# Ghi chú duyệt tách theo thủ tục — trộn chung thì hồ sơ giấy phép rượu lại mang
# ghi chú "đã xác minh nơi tạm trú", mở drawer ra là thấy ngay dữ liệu bịa.
REVIEW_NOTES = {
    "1.004194": {
        "approved": [
            "Hồ sơ đầy đủ, đã đối chiếu giấy tờ gốc.",
            "Đã xác minh nơi tạm trú với công an khu vực.",
            "Chủ hộ đã xác nhận đồng ý cho đăng ký tạm trú.",
        ],
        "rejected": [
            "Thiếu giấy tờ chứng minh chỗ ở hợp pháp, đề nghị bổ sung.",
            "Số định danh không khớp Cơ sở dữ liệu quốc gia về dân cư.",
            "Tờ khai CT01 chưa có chữ ký của chủ hộ.",
        ],
    },
    "2.001646": {
        "approved": [
            "Hồ sơ đầy đủ, đã đối chiếu bản chính giấy đăng ký doanh nghiệp.",
            "Đã thẩm định điều kiện cơ sở vật chất tại địa điểm sản xuất.",
            "Duyệt theo đề nghị của bộ phận một cửa.",
        ],
        "rejected": [
            "Quy mô sản xuất dưới 3 triệu lít/năm, thuộc thẩm quyền Sở Công Thương.",
            "Thiếu bản cam kết bảo vệ môi trường của cơ sở sản xuất.",
            "Cán bộ kỹ thuật chưa có bằng cấp phù hợp theo Nghị định 105/2017/NĐ-CP.",
        ],
    },
}

# Issue theo shape app/schemas/common.py, LƯU camelCase đúng như intake service ghi
# (`model_dump(by_alias=True)`) — `SubmissionListItem.from_model` đọc thẳng khoá này.
# `fix` là bắt buộc trong schema, không được bỏ trống.
ISSUE_POOL = {
    "1.004194": [
        {
            "fieldId": "so_dinh_danh",
            "severity": "error",
            "code": "cccd_length",
            "message": "Số định danh cá nhân phải đủ 12 chữ số.",
            "fix": "Kiểm tra lại mặt trước thẻ CCCD gắn chip và nhập đủ 12 chữ số, không có dấu cách.",
        },
        {
            "fieldId": "ngay_sinh",
            "severity": "error",
            "code": "date_format",
            "message": "Ngày sinh trên tờ khai không khớp ngày sinh đọc được từ ảnh CCCD.",
            "fix": "Sửa ngày sinh cho khớp giấy tờ, hoặc chụp lại ảnh CCCD rõ nét hơn.",
        },
        {
            "fieldId": "quan_he_chu_ho",
            "severity": "warning",
            "code": None,
            "message": "Quan hệ với chủ hộ ghi chung chung, cán bộ có thể hỏi lại.",
            "fix": 'Ghi rõ quan hệ, ví dụ "con", "cháu ruột", "người thuê nhà".',
        },
        {
            "fieldId": "noi_tam_tru",
            "severity": "warning",
            "code": "required_missing",
            "message": "Địa chỉ nơi tạm trú thiếu số nhà hoặc tên đường.",
            "fix": "Ghi đầy đủ số nhà, tên đường, phường/xã, tỉnh/thành phố.",
            "citation": {
                "text": "Điều 28 Luật Cư trú 2020 — hồ sơ đăng ký tạm trú",
                "url": "https://vbpl.vn/bocongan/Pages/vbpq-toanvan.aspx?ItemID=145936",
            },
        },
    ],
    "2.001646": [
        {
            "fieldId": "ma_so_thue",
            "severity": "error",
            "code": "required_missing",
            "message": "Mã số thuế phải là 10 chữ số (hoặc 13 chữ số nếu là đơn vị trực thuộc).",
            "fix": "Nhập lại mã số thuế theo Giấy chứng nhận đăng ký doanh nghiệp.",
        },
        {
            "fieldId": "quy_mo_san_xuat",
            "severity": "error",
            "code": None,
            "message": "Quy mô dưới 3 triệu lít/năm thuộc thẩm quyền Sở Công Thương, không phải Bộ.",
            "fix": "Nộp hồ sơ tại Sở Công Thương nơi đặt cơ sở sản xuất.",
            "citation": {
                "text": "Điều 8 Nghị định 105/2017/NĐ-CP",
                "url": "https://vbpl.vn/bocongthuong/Pages/vbpq-toanvan.aspx?ItemID=127311",
            },
        },
        {
            "fieldId": "trinh_do_chuyen_mon",
            "severity": "warning",
            "code": None,
            "message": "Chưa nêu rõ cán bộ kỹ thuật có bằng cấp về công nghệ thực phẩm hay không.",
            "fix": "Ghi rõ trình độ và chuyên ngành đào tạo, kèm bản sao bằng cấp.",
        },
        {
            "fieldId": "dia_diem_san_xuat",
            "severity": "info",
            "code": None,
            "message": "Địa điểm sản xuất khác địa chỉ trụ sở chính.",
            "fix": "Không sao, nhưng cần đính kèm giấy tờ chứng minh quyền sử dụng địa điểm sản xuất.",
        },
    ],
}


def ten_nguoi() -> str:
    return f"{random.choice(HO)} {random.choice(DEM)} {random.choice(TEN)}"


def values_tam_tru() -> dict:
    """Khoá khớp `id` khai trong govi-widget/apps/extension/forms.js."""
    ho_ten = ten_nguoi()
    return {
        "ho_ten": ho_ten,
        "ngay_sinh": f"{1965 + random.randrange(40)}-{random.randrange(1, 13):02d}-{random.randrange(1, 29):02d}",
        "gioi_tinh": random.choice(["Nam", "Nữ"]),
        "so_dinh_danh": "".join(str(random.randrange(10)) for _ in range(12)),
        "so_dien_thoai": f"09{random.randrange(10**8):08d}",
        "email": f"nguoidan{random.randrange(1000):03d}@gmail.com",
        "noi_tam_tru": f"số {random.randrange(1, 200)} đường Lê Lợi, {random.choice(TINH)}",
        "thoi_han_tam_tru": random.choice(["06 tháng", "12 tháng", "24 tháng"]),
        "quan_he_chu_ho": random.choice(["Con", "Cháu ruột", "Người thuê nhà", "Em ruột"]),
        "ho_ten_chu_ho": ten_nguoi(),
        "so_dinh_danh_chu_ho": "".join(str(random.randrange(10)) for _ in range(12)),
        "loai_dang_ky": "Cá nhân, hộ gia đình",
    }


def values_ruou() -> dict:
    ten_dn = f"Công ty {random.choice(['TNHH', 'Cổ phần'])} {random.choice(['Đồng Xanh', 'Minh Long', 'Việt Thành', 'Sao Mai', 'Bình An'])}"
    return {
        "ten_doanh_nghiep": ten_dn,
        "ma_so_thue": f"{random.randrange(10**9, 10**10)}",
        "so_dien_thoai": f"02{random.randrange(10**8):08d}",
        "dia_chi_tru_so": f"số {random.randrange(1, 200)} đường Nguyễn Trãi, {random.choice(TINH)}",
        "dia_diem_san_xuat": f"Lô {random.randrange(1, 30)}, Khu công nghiệp {random.choice(['Tân Bình', 'Quang Minh', 'Hoà Khánh'])}",
        "nguoi_dai_dien": ten_nguoi(),
        "chuc_danh": random.choice(["Giám đốc", "Tổng giám đốc", "Chủ tịch HĐQT"]),
        "email": "lienhe@congty.com.vn",
        "quy_mo_san_xuat": str(random.choice([500_000, 1_200_000, 2_500_000, 3_500_000, 6_000_000])),
        "chung_loai_ruou": random.choice(["Rượu vang", "Rượu gạo", "Rượu trái cây lên men"]),
        "can_bo_ky_thuat": ten_nguoi(),
        "trinh_do_chuyen_mon": random.choice(
            ["Kỹ sư Công nghệ thực phẩm", "Cử nhân Hoá học", "Thạc sĩ Công nghệ sinh học"]
        ),
    }


PROCEDURES = [
    {"id": "1.004194", "values": values_tam_tru, "weight": 62},
    {"id": "2.001646", "values": values_ruou, "weight": 38},
]


def pick(weighted: list[tuple[str, int]]) -> str:
    return random.choices([v for v, _ in weighted], weights=[w for _, w in weighted])[0]


def build_rows(count: int) -> list[dict]:
    rows: list[dict] = []

    for i in range(count):
        proc = random.choices(PROCEDURES, weights=[p["weight"] for p in PROCEDURES])[0]
        status = pick(STATUS_WEIGHTS)

        # Giờ hành chính 8–17. `min(..., now)` vì hồ sơ của chính hôm nay dễ rơi vào
        # khung giờ chưa tới (chạy seed lúc 9h sáng thì "14h hôm nay" là tương lai),
        # mà /ho-so sắp theo updated_at nên mấy dòng đó nhảy lên đầu bảng.
        now = datetime.now()
        created = min(
            (now - timedelta(days=random.randrange(DAYS))).replace(
                hour=8 + random.randrange(10),
                minute=random.randrange(60),
                second=random.randrange(60),
                microsecond=0,
            ),
            now - timedelta(minutes=random.randrange(10, 240)),
        )

        # `draft` là hồ sơ chưa qua AI — đúng như luồng thật: intake chỉ gắn
        # ai_issues khi /ai/validate chạy được.
        scanned = status != "draft"
        issues: list[dict] = []
        if scanned and random.random() < 0.62:
            pool = ISSUE_POOL[proc["id"]]
            issues = random.sample(pool, k=random.randrange(1, min(3, len(pool)) + 1))

        values = proc["values"]()

        row = {
            "id": uuid.uuid5(SEED_NS, f"submission-{i}"),
            "procedure_id": proc["id"],
            # Tên hiển thị ở cột "Người kê khai" phải là chính người trong tờ khai,
            # không phải một cái tên sinh riêng.
            "citizen_name": values.get("ho_ten") or values.get("nguoi_dai_dien"),
            "values": values,
            "status": status,
            # `null()` chứ không phải `None`: với cột JSON, `None` được ghi thành
            # JSON scalar `null` (khác SQL NULL), trong khi intake thật ghi SQL NULL.
            # Lệch chỗ này thì `where ai_issues is null` trượt đúng mấy hồ sơ draft.
            "ai_issues": issues if scanned else null(),
            "ai_scanned_at": created if scanned else None,
            "reviewed_by": None,
            "reviewed_at": None,
            "review_note": None,
            "overrode_ai_issues": False,
            "created_at": created,
            "updated_at": created,
        }

        if status in ("approved", "rejected"):
            # Kẹp vào hiện tại: hồ sơ nộp hôm qua mà "đã duyệt" ở ngày mai thì
            # /ho-so sắp theo updated_at sẽ đẩy mấy dòng tương lai lên đầu bảng.
            # `max(..., created)` để bản kẹp không đẩy mốc duyệt xuống trước mốc nộp.
            reviewed = max(
                created,
                min(
                    created + timedelta(hours=random.randrange(2, 72)),
                    now - timedelta(minutes=random.randrange(5, 120)),
                ),
            )
            row["reviewed_by"] = random.choice(REVIEWERS)
            row["reviewed_at"] = reviewed
            row["updated_at"] = reviewed
            row["review_note"] = random.choice(REVIEW_NOTES[proc["id"]][status])
            # Duyệt trong khi AI còn cảnh báo `error` — được phép, và chính là dữ
            # liệu để sau này đo AI cảnh báo đúng bao nhiêu phần trăm.
            row["overrode_ai_issues"] = status == "approved" and any(
                i["severity"] == "error" for i in issues
            )

        rows.append(row)

    return rows


def seed_ids(count: int) -> list[uuid.UUID]:
    return [uuid.uuid5(SEED_NS, f"submission-{i}") for i in range(count)]


async def clean(count: int) -> None:
    # Xoá rộng hơn `--count` phòng khi lứa trước chèn nhiều hơn lần này.
    ids = seed_ids(max(count, 1000))
    async with AsyncSessionLocal() as session:
        await session.execute(
            text("delete from submission_documents where submission_id = any(:ids)"),
            {"ids": ids},
        )
        result = await session.execute(
            text("delete from submissions where id = any(:ids)"), {"ids": ids}
        )
        await session.commit()
        print(f"Đã xoá {result.rowcount} hồ sơ demo.")


async def seed(count: int) -> None:
    rows = build_rows(count)
    async with AsyncSessionLocal() as session:
        for start in range(0, len(rows), BATCH):
            await session.execute(insert(Submission), rows[start : start + BATCH])
        await session.commit()
    print(
        f"Đã chèn {len(rows)} hồ sơ demo. "
        f"Xoá lại: python scripts/seed_submissions.py --clean"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--count", type=int, default=DEFAULT_COUNT, help="Số hồ sơ cần chèn")
    parser.add_argument("--clean", action="store_true", help="Xoá hồ sơ demo do script này sinh")
    args = parser.parse_args()

    print(f"Database: {mask_database_url(settings.database_url)}")

    async def run() -> None:
        await (clean(args.count) if args.clean else seed(args.count))
        await engine.dispose()

    asyncio.run(run())


if __name__ == "__main__":
    main()
