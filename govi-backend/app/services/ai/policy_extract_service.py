"""LLM đọc văn bản pháp luật -> thẻ chính sách NHÁP (Govi Radar).

AI KHÔNG BAO GIỜ ĐƯỢC TỰ CÔNG BỐ DIỄN GIẢI PHÁP LUẬT. Service này chỉ sinh bản
nháp để cán bộ đối chiếu và sửa; nó không lưu, không xuất bản. Xem
docs/policy-radar-spec.md §5.4.

────────────────────────────────────────────────────────────────────────────
VÌ SAO TRÍCH HAI CHẶNG

Chặng 1 — ĐỌC HIỂU: liệt kê từng điều kiện bằng lời, mỗi điều kiện BẮT BUỘC neo
vào một điều/khoản. Đầu ra phẳng, không lồng nhau.

Chặng 2 — ÁNH XẠ: từng điều kiện một, dịch sang một lá predicate. Schema phẳng,
và tên thuộc tính là `enum` ngay trong tool schema nên model **về mặt cấu trúc**
không thể bịa thuộc tính mới — chặn ở tầng API, không phải kiểm hậu kỳ.

Một lượt sinh thẳng cây AST lồng nhau thì structured output kém ổn định, và một
điều kiện hỏng làm hỏng cả thẻ. Tách hai chặng: hỏng CỤC BỘ — điều kiện nào
không dịch được thì rơi vào `unmapped_conditions` cho người duyệt xử lý tay,
phần còn lại vẫn dùng được.
────────────────────────────────────────────────────────────────────────────
"""

from __future__ import annotations

from datetime import date

from app.core.exceptions import AppError
from app.schemas.common import Citation
from app.schemas.policy import PolicyDraft
from app.services.ai.client import call_tool
from app.services.radar import predicate as P
from app.services.radar.vocabulary import ATTRIBUTES, OPERATORS_BY_KIND, Sensitivity

MAX_CONDITIONS = 12  # trần chặn hoá đơn khi gặp văn bản dài bất thường


class PolicyExtractError(AppError):
    status_code = 422
    code = "policy_extract_failed"


# ─────────────────────────────────────────────────────────────────────────
# Chặng 1 — đọc hiểu
# ─────────────────────────────────────────────────────────────────────────

READ_SYSTEM = """Bạn đọc văn bản quy phạm pháp luật Việt Nam và rút ra ĐIỀU KIỆN THỤ HƯỞNG.

QUY TẮC BẤT DI BẤT DỊCH:
1. CHỈ dùng thông tin có trong văn bản được cấp. Không suy diễn, không viện dẫn
   trí nhớ, không bổ sung điều kiện "thường thấy".
2. MỖI điều kiện phải neo được vào một điều/khoản cụ thể. Không neo được thì
   KHÔNG đưa vào danh sách.
3. Tách điều kiện thành từng ý ĐƠN LẺ, mỗi ý một mục. Không gộp hai ý vào một câu.
4. `benefitPlain` viết bằng lời thường ngày cho người dân đọc, không chép nguyên
   văn pháp lý.
5. Văn bản không nêu rõ đối tượng áp dụng thì trả danh sách điều kiện RỖNG —
   thà trống còn hơn đoán."""

READ_DOCUMENT_TOOL = {
    "name": "read_document",
    "description": "Báo cáo thông tin văn bản và danh sách điều kiện thụ hưởng.",
    "parameters": {
        "type": "object",
        "properties": {
            "title": {"type": "string", "description": "Tên chính sách, ngắn gọn"},
            "issuer": {"type": "string", "description": "Cơ quan ban hành"},
            "docNo": {"type": "string", "description": "Số hiệu văn bản"},
            "effectiveFrom": {
                "type": "string",
                "description": "yyyy-mm-dd, bỏ trống nếu không nêu",
            },
            "deadline": {"type": "string", "description": "Hạn nộp hồ sơ, yyyy-mm-dd"},
            "benefitPlain": {"type": "string", "description": "Quyền lợi, bằng lời thường ngày"},
            "summaryPlain": {"type": "string"},
            "combinator": {
                "type": "string",
                "enum": ["all", "any"],
                "description": "all = phải thoả mọi điều kiện; any = chỉ cần một",
            },
            "conditions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string", "description": "Điều kiện, một ý đơn lẻ"},
                        "citation": {"type": "string", "description": "vd 'Điều 2 khoản 1'"},
                    },
                    "required": ["text", "citation"],
                },
            },
        },
        "required": ["title", "issuer", "docNo", "benefitPlain", "combinator", "conditions"],
    },
}


# ─────────────────────────────────────────────────────────────────────────
# Chặng 2 — ánh xạ từng điều kiện sang từ vựng
# ─────────────────────────────────────────────────────────────────────────

MAP_SYSTEM = """Bạn dịch MỘT điều kiện pháp lý sang từ vựng thuộc tính có sẵn.

QUY TẮC:
1. Chỉ dùng thuộc tính trong danh sách cho phép. Không có thuộc tính nào diễn
   đạt được điều kiện thì đặt `mappable = false` — ĐỪNG chọn đại một thuộc tính
   gần đúng. Sai một thuộc tính là nhắc nhầm hàng nghìn người.
2. `because` là câu sẽ hiện cho người dân đọc, xưng "bạn", ngắn và cụ thể.
   Ví dụ: "bạn đang có hộ kinh doanh".
3. Chọn toán tử hợp với kiểu dữ liệu của thuộc tính."""


def _attr_catalog() -> str:
    lines = []
    for spec in ATTRIBUTES.values():
        ops = "/".join(OPERATORS_BY_KIND[spec.kind])
        note = f" — {spec.note}" if spec.note else ""
        lines.append(f"- {spec.name} ({spec.kind.value}): {spec.label}. Toán tử: {ops}{note}")
    return "\n".join(lines)


MAP_CONDITION_TOOL = {
    "name": "map_condition",
    "description": "Dịch một điều kiện sang thuộc tính + toán tử + giá trị.",
    "parameters": {
        "type": "object",
        "properties": {
            "mappable": {
                "type": "boolean",
                "description": "false nếu không thuộc tính nào diễn đạt được điều kiện này",
            },
            # ENUM Ở ĐÂY LÀ CHỐT CHẶN: model không thể sinh tên thuộc tính lạ.
            "attr": {"type": "string", "enum": sorted(ATTRIBUTES)},
            "op": {
                "type": "string",
                "enum": [
                    "eq",
                    "ne",
                    "in",
                    "gt",
                    "gte",
                    "lt",
                    "lte",
                    "between",
                    "contains",
                    "count_gte",
                    "has",
                ],
            },
            "valueText": {"type": "string", "description": "Giá trị chữ (eq/ne/contains)"},
            "valueNumber": {
                "type": "number",
                "description": "Giá trị số, hoặc cận dưới của between",
            },
            "valueHigh": {"type": "number", "description": "Cận trên của between"},
            "valueList": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Danh sách giá trị cho toán tử in",
            },
            "because": {"type": "string", "description": "Câu giải thích cho người dân"},
        },
        "required": ["mappable"],
    },
}


def _build_leaf(m: dict) -> dict | None:
    """Ráp một lá predicate từ kết quả ánh xạ. Trả None nếu không dùng được.

    Kiểm ở đây thay vì tin model: tên thuộc tính có thật, toán tử hợp kiểu, đủ
    giá trị. Cái gì không chắc thì bỏ — điều kiện sẽ được báo là chưa ánh xạ
    được, và người duyệt xử lý tay.
    """
    if not m.get("mappable"):
        return None

    spec = ATTRIBUTES.get(m.get("attr") or "")
    op = m.get("op")
    if spec is None or op not in OPERATORS_BY_KIND[spec.kind]:
        return None

    meta = {"because": m["because"].strip()} if (m.get("because") or "").strip() else {}
    name = spec.name

    if op == "has":
        return {"has": name, **meta}

    if op == "in":
        values = m.get("valueList") or []
        return {"in": [name, values], **meta} if values else None

    if op == "between":
        lo, hi = m.get("valueNumber"), m.get("valueHigh")
        return {"between": [name, lo, hi], **meta} if lo is not None and hi is not None else None

    if op in ("contains",):
        v = m.get("valueText")
        return {"contains": [name, v], **meta} if v is not None else None

    # Toán tử một giá trị: lấy đúng kiểu của thuộc tính.
    if spec.kind.value == "number" or op == "count_gte":
        v = m.get("valueNumber")
    elif spec.kind.value == "bool":
        v = m.get("valueText") == "true" if m.get("valueText") is not None else None
    else:
        v = m.get("valueText")
    return {op: [name, v], **meta} if v is not None else None


# ─────────────────────────────────────────────────────────────────────────


def _parse_date(raw) -> date | None:
    try:
        return date.fromisoformat((raw or "").strip())
    except (ValueError, AttributeError, TypeError):
        return None


async def extract_policy(text: str, *, client=None, source_url: str | None = None) -> PolicyDraft:
    """Văn bản -> thẻ chính sách nháp. KHÔNG lưu, KHÔNG xuất bản."""
    text = (text or "").strip()
    if not text:
        raise PolicyExtractError("Chưa có nội dung văn bản để trích.")

    # ── Chặng 1 ──────────────────────────────────────────────────────────
    reading = await call_tool(
        system=READ_SYSTEM,
        user=f"Văn bản cần đọc:\n\n{text}",
        tool=READ_DOCUMENT_TOOL,
        client=client,
    )

    conditions = (reading.get("conditions") or [])[:MAX_CONDITIONS]
    if not conditions:
        # Không điều kiện = khớp mọi công dân. Không bao giờ được trôi qua.
        raise PolicyExtractError(
            "Không rút được điều kiện thụ hưởng nào có neo điều/khoản. "
            "Hãy dán đúng phần 'Đối tượng áp dụng' của văn bản, hoặc soạn tay."
        )

    # ── Chặng 2 ──────────────────────────────────────────────────────────
    catalog = _attr_catalog()
    leaves: list[dict] = []
    unmapped: list[str] = []

    for cond in conditions:
        mapping = await call_tool(
            system=MAP_SYSTEM,
            user=(
                f"Thuộc tính cho phép:\n{catalog}\n\n"
                f"Điều kiện cần dịch: {cond.get('text', '')}"
            ),
            tool=MAP_CONDITION_TOOL,
            client=client,
        )
        leaf = _build_leaf(mapping)
        if leaf is None:
            unmapped.append(cond.get("text", ""))
        else:
            leaves.append(leaf)

    combinator = reading.get("combinator") if reading.get("combinator") in ("all", "any") else "all"
    predicate = {combinator: leaves}

    # Chạm dân tộc/tôn giáo -> gắn cờ NGAY từ khâu trích, để hàng đợi duyệt hiện
    # cờ đỏ chứ không đợi tới lúc bấm xuất bản mới báo.
    used = P.validate(predicate).used_attrs if leaves else set()
    sensitive = any(
        ATTRIBUTES[a].sensitivity is Sensitivity.LOCKED for a in used if a in ATTRIBUTES
    )

    return PolicyDraft(
        title=reading.get("title", ""),
        issuer=reading.get("issuer", ""),
        doc_no=reading.get("docNo", ""),
        benefit_plain=reading.get("benefitPlain", ""),
        summary_plain=reading.get("summaryPlain", "") or "",
        effective_from=_parse_date(reading.get("effectiveFrom")),
        deadline=_parse_date(reading.get("deadline")),
        predicate=predicate,
        citations=[
            Citation(text=c["citation"]) for c in conditions if (c.get("citation") or "").strip()
        ],
        linked_procedures=[],
        sensitivity="elevated" if sensitive else "normal",
        unmapped_conditions=unmapped,
        # Độ tự tin ĐẾM ĐƯỢC (tỉ lệ điều kiện dịch được), không để model tự chấm —
        # model chấm điểm cho chính mình thì con số đó vô nghĩa.
        confidence=round(len(leaves) / len(conditions), 3),
        source_text=text[:20000],
        source_url=source_url,
        status="draft",
    )
