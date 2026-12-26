"""Hàm THUẦN biến số liệu thô thành phán đoán "ô này có cần cứu không".

Không chạm DB, không gọi AI, không đọc đồng hồ. Mọi thứ tiêm vào — nhờ vậy toàn
bộ phần "quyết định" của tính năng test được bằng số, không cần dựng DB hay mock
LLM. Xem docs/insight-spec.md §2.2 và §1.3.
"""

from dataclasses import dataclass, field

# Ngưỡng "ô này cần cứu". Đây là HEURISTIC để XẾP HẠNG, không phải đo lường
# tuyệt đối — chỉnh được mà không sợ sai về mặt nghiệp vụ.
REPEAT_EDIT_THRESHOLD = 0.30  # tỉ lệ lần rời ô mà người dân đã sửa ≥ 2 lần
ERROR_RATE_THRESHOLD = 0.25  # lỗi / phiên chạm ô
ABANDON_RATE_THRESHOLD = 0.10  # bỏ cuộc tại đúng ô này / phiên chạm ô
P90_DWELL_THRESHOLD_MS = 15_000  # nhìn lâu mà không xong

# Ngưỡng ngập ngừng suy từ p90: 0.6× vì đây là thời gian IM LẶNG khi đang focus,
# không phải tổng thời gian ở ô. Chặn hai đầu — dưới 6s là giật mình, trên 25s
# là quá muộn (người dân đã bỏ đi hoặc đã tự xoay xở xong).
TRIGGER_IDLE_RATIO = 0.6
TRIGGER_IDLE_MIN_MS = 6_000
TRIGGER_IDLE_MAX_MS = 25_000

# Evidence lệch dưới mức này coi như "chưa đổi đáng kể" → không sinh lại gợi ý.
MATERIAL_CHANGE_RATIO = 0.20


@dataclass(frozen=True)
class Evidence:
    """Bằng chứng thống kê của MỘT ô trong MỘT thủ tục, trong một cửa sổ ngày."""

    procedure_id: str
    field_id: str
    sessions_touched: int
    p90_dwell_ms: int
    avg_edit_count: float
    repeat_edit_rate: float
    error_rate: float
    abandon_rate: float
    top_error_code: str | None
    window_days: int
    error_codes: dict[str, int] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "sessionsAnalyzed": self.sessions_touched,
            "p90DwellMs": self.p90_dwell_ms,
            "avgEditCount": round(self.avg_edit_count, 2),
            "repeatEditRate": round(self.repeat_edit_rate, 4),
            "errorRate": round(self.error_rate, 4),
            "abandonRate": round(self.abandon_rate, 4),
            "topErrorCode": self.top_error_code,
            "windowDays": self.window_days,
            "errorCodes": self.error_codes,
        }


def percentile(values: list[int], p: float) -> int:
    """Phân vị theo nội suy tuyến tính (khớp `percentile_cont` của Postgres).

    Tính ở Python thay vì SQL vì `percentile_cont` là cú pháp riêng Postgres mà
    test chạy SQLite — và ở quy mô này, kéo vài nghìn số về tính là không đáng kể.
    Đổi lại: phần quyết định thành hàm thuần, test được bằng số.
    """
    if not values:
        return 0
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    pos = (len(ordered) - 1) * p
    low = int(pos)
    high = min(low + 1, len(ordered) - 1)
    frac = pos - low
    return int(round(ordered[low] + (ordered[high] - ordered[low]) * frac))


def needs_help(ev: Evidence) -> bool:
    """Ô này có đáng sinh gợi ý không. Thoả BẤT KỲ tín hiệu nào là đủ —
    bốn tín hiệu bắt bốn kiểu bí khác nhau, không cái nào thay được cái nào."""
    return (
        ev.repeat_edit_rate >= REPEAT_EDIT_THRESHOLD
        or ev.error_rate >= ERROR_RATE_THRESHOLD
        or ev.abandon_rate >= ABANDON_RATE_THRESHOLD
        or ev.p90_dwell_ms >= P90_DWELL_THRESHOLD_MS
    )


def trigger_idle_ms(ev: Evidence) -> int:
    raw = round(ev.p90_dwell_ms * TRIGGER_IDLE_RATIO)
    return max(TRIGGER_IDLE_MIN_MS, min(int(raw), TRIGGER_IDLE_MAX_MS))


def stat_prefix(ev: Evidence) -> str:
    """Dòng số liệu hiện cho người dân.

    SINH BẰNG TEMPLATE, KHÔNG QUA LLM (spec §1.3). LLM bịa số rất giỏi và rất tự
    tin; không bao giờ để nó chạm vào thống kê. Thứ tự ưu tiên = tín hiệu nào
    nói lên nhiều nhất về cái khó của ô.
    """
    if ev.repeat_edit_rate >= REPEAT_EDIT_THRESHOLD:
        return f"{ev.repeat_edit_rate:.0%} người dân sửa lại ô này ít nhất 2 lần"
    if ev.error_rate >= ERROR_RATE_THRESHOLD:
        return f"{ev.error_rate:.0%} hồ sơ bị báo lỗi ở ô này"
    if ev.abandon_rate >= ABANDON_RATE_THRESHOLD:
        return f"{ev.abandon_rate:.0%} người dân dừng lại ở đúng ô này"
    return f"Ô này người dân thường mất {ev.p90_dwell_ms / 1000:.0f} giây để điền xong"


def materially_changed(new: Evidence, old: dict | None) -> bool:
    """Evidence mới có khác bản đã duyệt đủ nhiều để sinh lại gợi ý không.

    Không có luật này thì mỗi lượt chạy lại đẻ ra một draft gần y hệt, và màn
    duyệt của cán bộ ngập rác trong vài ngày.
    """
    if not old:
        return True
    pairs = (
        (new.repeat_edit_rate, old.get("repeatEditRate")),
        (new.error_rate, old.get("errorRate")),
        (new.abandon_rate, old.get("abandonRate")),
        (new.p90_dwell_ms, old.get("p90DwellMs")),
    )
    for current, previous in pairs:
        if previous is None:
            return True
        if previous == 0:
            if current != 0:
                return True
            continue
        if abs(current - previous) / abs(previous) >= MATERIAL_CHANGE_RATIO:
            return True
    return False
