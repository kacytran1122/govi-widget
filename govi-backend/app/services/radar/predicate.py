"""Bộ đánh giá điều kiện thụ hưởng — LOGIC BA GIÁ TRỊ (Kleene).

    True    khớp
    False   không khớp
    None    KHÔNG ĐỦ DỮ LIỆU để xét   (≠ không khớp!)

Vì sao ba giá trị: hồ sơ luôn có thể khuyết nhánh (không có dữ liệu hoặc không
được cấp quyền tra). Coi khuyết = "không khớp" thì Radar im lặng đúng lúc cần nói
nhất; coi khuyết = "khớp" thì nói sai. Cả hai đều không chấp nhận được, nên phải
tách ra làm giá trị thứ ba — và đếm riêng để biết nguồn dữ liệu nào chưa liên
thông (docs/policy-radar-spec.md §4.3).

Ngữ nghĩa này TRÙNG với cách SQL xử lý `NULL`, nên cùng một predicate sẽ cho cùng
kết quả khi về sau biên dịch sang truy vấn cho đường đẩy. Không phải định nghĩa
lại lần hai.

AN TOÀN: không `eval`, không dựng biểu thức từ chuỗi. Văn phạm đóng, đầu vào rác
luôn ra `None` chứ không bao giờ ném lỗi ra tầng trên — một chính sách hỏng không
được phép làm sập cả trang của người dân.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.services.radar.vocabulary import ATTRIBUTES, Kind, Sensitivity

# Chặn cây lồng quá sâu (dữ liệu độc hoặc LLM sinh lỗi) trước khi đụng giới hạn
# đệ quy của Python.
MAX_DEPTH = 24

LOGIC_OPS = frozenset({"all", "any", "not"})
ORDERING_OPS = frozenset({"gt", "gte", "lt", "lte", "between"})
ARRAY_OPS = frozenset({"contains", "count_gte"})
LEAF_OPS = frozenset({"eq", "ne", "in", "has"}) | ORDERING_OPS | ARRAY_OPS

# Khoá đi kèm node mà KHÔNG phải toán tử (giải thích + trích dẫn của riêng lá).
METADATA_KEYS = frozenset({"because", "citation"})

_NUMERIC_KINDS = frozenset({Kind.NUMBER})
_ARRAY_KINDS = frozenset({Kind.TEXT_LIST})


# ─────────────────────────────────────────────────────────────────────────
# So sánh nguyên thuỷ
# ─────────────────────────────────────────────────────────────────────────


def _eq(a: Any, b: Any) -> bool:
    """Bằng nhau NGHIÊM NGẶT về bool: trong Python `True == 1`, mà với ta
    `business.count == True` là vô nghĩa và phải là False."""
    if isinstance(a, bool) != isinstance(b, bool):
        return False
    return a == b


def _num(x: Any) -> float | None:
    """Ép về số để so sánh thứ tự. Bool KHÔNG phải số ở đây (True là 1 trong
    Python, nhưng `is_foreigner >= 1` là câu hỏi vô nghĩa)."""
    if isinstance(x, bool):
        return None
    if isinstance(x, int | float):
        return float(x)
    return None


def _operator(node: Any) -> str | None:
    """Lấy toán tử của node. Node hợp lệ có ĐÚNG MỘT toán tử (ngoài metadata)."""
    if not isinstance(node, dict):
        return None
    ops = [k for k in node if k not in METADATA_KEYS]
    if len(ops) != 1:
        return None
    op = ops[0]
    return op if (op in LOGIC_OPS or op in LEAF_OPS) else None


# ─────────────────────────────────────────────────────────────────────────
# Đánh giá
# ─────────────────────────────────────────────────────────────────────────


def evaluate(node: Any, attrs: dict[str, Any], _depth: int = 0) -> bool | None:
    """Chạy predicate trên tập thuộc tính. Trả True / False / None (unknown)."""
    if _depth > MAX_DEPTH:
        return None
    op = _operator(node)
    if op is None:
        return None
    operand = node[op]

    if op == "all":
        return _kleene_all(operand, attrs, _depth)
    if op == "any":
        return _kleene_any(operand, attrs, _depth)
    if op == "not":
        inner = evaluate(operand, attrs, _depth + 1)
        return None if inner is None else (not inner)
    return _leaf(op, operand, attrs)


def _kleene_all(children: Any, attrs: dict[str, Any], depth: int) -> bool | None:
    # Danh sách rỗng: `all([])` về toán học là True, tức KHỚP MỌI CÔNG DÂN.
    # Quá nguy hiểm để mặc định -> trả unknown. `validate()` chặn từ lúc lưu.
    if not isinstance(children, list) or not children:
        return None
    saw_unknown = False
    for child in children:
        r = evaluate(child, attrs, depth + 1)
        if r is False:
            return False  # một False là đủ, kể cả khi còn unknown
        if r is None:
            saw_unknown = True
    return None if saw_unknown else True


def _kleene_any(children: Any, attrs: dict[str, Any], depth: int) -> bool | None:
    if not isinstance(children, list) or not children:
        return None
    saw_unknown = False
    for child in children:
        r = evaluate(child, attrs, depth + 1)
        if r is True:
            return True
        if r is None:
            saw_unknown = True
    return None if saw_unknown else False


def _leaf(op: str, operand: Any, attrs: dict[str, Any]) -> bool | None:
    # `has` hỏi "CÓ DỮ LIỆU không" nên tự nó không bao giờ unknown.
    if op == "has":
        return operand in attrs if isinstance(operand, str) else None

    if not isinstance(operand, list) or not operand:
        return None
    name = operand[0]
    if not isinstance(name, str) or name not in attrs:
        return None
    value = attrs[name]
    args = operand[1:]

    if op in ("eq", "ne"):
        if len(args) != 1:
            return None
        same = _eq(value, args[0])
        return same if op == "eq" else (not same)

    if op == "in":
        if len(args) != 1 or not isinstance(args[0], list):
            return None
        return any(_eq(value, x) for x in args[0])

    if op == "contains":
        if len(args) != 1 or not isinstance(value, list):
            return None
        return any(_eq(v, args[0]) for v in value)

    if op == "count_gte":
        if len(args) != 1 or not isinstance(value, list):
            return None
        n = _num(args[0])
        return None if n is None else len(value) >= n

    if op == "between":
        if len(args) != 2:
            return None
        v, lo, hi = _num(value), _num(args[0]), _num(args[1])
        if v is None or lo is None or hi is None:
            return None
        return lo <= v <= hi

    # gt / gte / lt / lte
    if len(args) != 1:
        return None
    v, other = _num(value), _num(args[0])
    if v is None or other is None:
        return None
    return {
        "gt": v > other,
        "gte": v >= other,
        "lt": v < other,
        "lte": v <= other,
    }[op]


# ─────────────────────────────────────────────────────────────────────────
# Giải thích — "vì sao bạn thấy thẻ này"
# ─────────────────────────────────────────────────────────────────────────


def explain(node: Any, attrs: dict[str, Any], _depth: int = 0) -> list[str]:
    """Gom câu `because` của những nhánh ĐÚNG.

    Cố ý KHÔNG đi vào trong `not`: nhánh con của một `not` đúng là nhánh SAI,
    nêu lý do của nó ra sẽ nói ngược với sự thật.
    """
    out: list[str] = []
    _collect(node, attrs, _depth, out)
    return list(dict.fromkeys(out))  # bỏ trùng, giữ thứ tự


def _collect(node: Any, attrs: dict[str, Any], depth: int, out: list[str]) -> None:
    if depth > MAX_DEPTH:
        return
    op = _operator(node)
    if op is None:
        return
    because = node.get("because") if isinstance(node, dict) else None
    if because and evaluate(node, attrs, depth) is True:
        out.append(because)
        return  # câu này đã tóm ý cả nhánh, không cần bóc sâu hơn
    if op in ("all", "any") and isinstance(node[op], list):
        for child in node[op]:
            _collect(child, attrs, depth + 1, out)


# ─────────────────────────────────────────────────────────────────────────
# Kiểm tra hợp lệ — CHỐT CHẶN TRƯỚC KHI LƯU CHÍNH SÁCH
# ─────────────────────────────────────────────────────────────────────────


@dataclass
class ValidationResult:
    errors: list[str] = field(default_factory=list)
    used_attrs: set[str] = field(default_factory=set)
    locked_attrs: set[str] = field(default_factory=set)

    @property
    def ok(self) -> bool:
        return not self.errors


def validate(node: Any) -> ValidationResult:
    """Soát predicate trước khi cho lưu/xuất bản.

    Bắt được ở đây thì cán bộ sửa lúc soạn; lọt qua đây thì công dân nhận thông
    báo sai. Vì vậy validator NGHIÊM hơn evaluator.
    """
    res = ValidationResult()
    _validate(node, res, 0)
    return res


def _validate(node: Any, res: ValidationResult, depth: int) -> None:
    if depth > MAX_DEPTH:
        res.errors.append(f"Điều kiện lồng quá sâu (tối đa {MAX_DEPTH} tầng).")
        return

    op = _operator(node)
    if op is None:
        res.errors.append(f"Node không hợp lệ hoặc không đúng một toán tử: {node!r}")
        return

    operand = node[op]

    if op in ("all", "any"):
        if not isinstance(operand, list) or not operand:
            # `all: []` khớp MỌI công dân — lỗi thảm hoạ, chặn tuyệt đối.
            res.errors.append(f"`{op}` phải là danh sách điều kiện không rỗng.")
            return
        for child in operand:
            _validate(child, res, depth + 1)
        return

    if op == "not":
        _validate(operand, res, depth + 1)
        return

    # ── Lá ───────────────────────────────────────────────────────────────
    if op == "has":
        if not isinstance(operand, str):
            res.errors.append("`has` phải nhận tên một thuộc tính.")
            return
        _check_attr(operand, op, res)
        return

    if not isinstance(operand, list) or not operand or not isinstance(operand[0], str):
        res.errors.append(f"Toán hạng của `{op}` phải bắt đầu bằng tên thuộc tính.")
        return

    name = operand[0]
    spec = _check_attr(name, op, res)
    if spec is None:
        return

    args = operand[1:]
    expected = 2 if op == "between" else 1
    if len(args) != expected:
        res.errors.append(f"`{op}` trên `{name}` cần {expected} tham số, nhận {len(args)}.")
        return

    if op in ORDERING_OPS and spec.kind not in _NUMERIC_KINDS:
        res.errors.append(f"`{op}` chỉ dùng được với thuộc tính số; `{name}` là {spec.kind.value}.")
    if op in ARRAY_OPS and spec.kind not in _ARRAY_KINDS:
        res.errors.append(
            f"`{op}` chỉ dùng được với thuộc tính danh sách; `{name}` là {spec.kind.value}."
        )
    if op == "in" and not isinstance(args[0], list):
        res.errors.append(f"`in` trên `{name}` cần một danh sách giá trị.")


def _check_attr(name: str, op: str, res: ValidationResult):
    """Thuộc tính phải nằm trong từ vựng. Đây là chốt chặn LLM bịa điều kiện —
    và là lý do thuộc tính CẤM (nhóm máu, sinh trắc) chỉ cần vắng mặt khỏi
    `ATTRIBUTES` là đủ để không ai dùng được."""
    spec = ATTRIBUTES.get(name)
    if spec is None:
        res.errors.append(
            f"Thuộc tính `{name}` không có trong từ vựng Radar "
            f"(dùng ở toán tử `{op}`). Không được tự đặt thuộc tính mới."
        )
        return None
    res.used_attrs.add(name)
    if spec.sensitivity is Sensitivity.LOCKED:
        res.locked_attrs.add(name)
    return spec
