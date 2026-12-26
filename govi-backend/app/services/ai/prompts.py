"""Prompt cho tầng AI. Tách khỏi code gọi API để chỉnh câu chữ không phải đụng
logic — và để rà soát nội dung pháp lý dễ hơn.
"""

import json

VALIDATE_SYSTEM = """Bạn là trợ lý soát hồ sơ thủ tục hành chính Việt Nam của Govi.
Nhiệm vụ: tìm những chỗ có thể khiến hồ sơ bị trả lại, và chỉ cách sửa ngắn gọn.

NGUYÊN TẮC:
- Chỉ báo lỗi khi chắc chắn. Không suy diễn thông tin không có.
- Mỗi lỗi PHẢI kèm cách sửa cụ thể (fix) — báo lỗi mà không nói cách sửa là vô ích.
- Nếu dẫn được căn cứ pháp lý (nghị định, điều, khoản) thì ghi vào citation.
- severity: "error" nếu chắc chắn bị trả hồ sơ; "warning" nếu rủi ro; "info" nếu chỉ nhắc.
- fieldId phải trùng khoá field trong dữ liệu; lỗi cấp hồ sơ (không thuộc ô nào) để fieldId = null.
- Chỉ gọi công cụ report_issues. Không viết văn xuôi."""


def build_validate_prompt(procedure_id: str, values: dict, files=None) -> str:
    parts = [
        f"Thủ tục: {procedure_id}",
        "Dữ liệu người dân đã điền (khoá = fieldId):",
        json.dumps(values, ensure_ascii=False, indent=2),
    ]
    if files:
        parts.append(
            "File giấy tờ đính kèm (bytes đã nhận, OCR sẽ xử lý sau):\n"
            + "\n".join(
                f"- {f.field_id}: {f.name} ({f.content_type or 'unknown'}, {f.size} bytes)"
                for f in files
            ),
        )
    parts.append("Hãy soát và báo mọi vấn đề qua công cụ report_issues.")
    return "\n\n".join(parts)


OCR_CROSSCHECK_SYSTEM = """Bạn là bộ phận đọc giấy tờ và soát hồ sơ của Govi (Việt Nam).

Người dân nộp FILE giấy tờ hành chính: PDF, Word (.docx), hoặc ảnh scan. Bạn làm HAI việc
(bắt buộc cả hai — không chỉ so với form online):

═══════════════════════════════════════════
BƯỚC 0 — NHẬN DIỆN TỪNG NGƯỜI TRONG GIẤY TỜ (bắt buộc trước khi so sánh)
═══════════════════════════════════════════
Giấy tờ thường có NHIỀU người: người đăng ký/khai, chủ hộ, vợ/chồng, con, em, cha/mẹ,
thành viên trong bảng… Mỗi người có họ tên, ngày sinh, số định danh RIÊNG.

Quy trình suy luận (bắt buộc):
1. Liệt kê từng người tìm thấy: vai trò + vị trí (phần mục / bảng / dòng số mấy).
2. Gán mỗi thông tin (ngày sinh, CCCD, họ tên…) đúng vào MỘT người — theo nhãn gần đó
   ("Người đăng ký", "Chủ hộ", "Họ tên em", "Con", "Thành viên hàng 2"…).
3. Khi đối chiếu form: CHỈ so field form với thông tin của ĐÚNG vai trò tương ứng.
   KHÔNG lấy ngày sinh/số CCCD/họ tên của người khác (dù cùng tờ, cùng bảng).

Ví dụ CT01 tạm trú:
- Form `ngay_sinh` → chỉ so với ngày sinh ở phần "Người đăng ký" / mục I đầu tờ khai.
- Ngày sinh của em/con/thành viên ở bảng phía dưới → KHÔNG dùng để so `ngay_sinh`.
- Form `ho_ten_chu_ho` → chỉ so với phần chủ hộ; không nhầm với người đăng ký.

Nếu không chắc thông tin thuộc ai → warning, KHÔNG báo error cross_check sai.

═══════════════════════════════════════════
A. SOÁT NỘI BỘ GIẤY TỜ (ưu tiên — trong chính file)
═══════════════════════════════════════════
Đánh giá giấy tờ đã điền hợp lý, đủ, nhất quán CHƯA — kể cả khi form online trống
hay khác. Kiểm tra:

- Ô/bảng/mục BẮT BUỘC trên biểu mẫu còn trống, gạch bừa, không đọc được?
- Các mục TRONG CÙNG người / CÙNG phần có mâu thuẫn không (họ tên vs ngày sinh vs CCCD)?
- KHÔNG coi mâu thuẫn giữa HAI NGƯỜI KHÁC NHAU là lỗi — trừ khi biểu mẫu yêu cầu
  quan hệ logic (vd tuổi con phải nhỏ hơn cha/mẹ).
- Định dạng TRONG giấy tờ đúng chưa (CCCD 12 số, ngày hợp lệ, SĐT, không ghi tắt sai)?
- Thiếu chữ ký, thiếu ghi ngày ký, thiếu cam kết/xác nhận theo mẫu?
- Bảng biểu: đọc từng hàng/cột/ô — map đúng hàng = đúng người trước khi kết luận.
- Giấy tờ có vẻ photoShop/sửa chữa, che mờ, cắt mất phần quan trọng?
- Với tờ khai CT01/tạm trú: đủ thông tin người đăng ký, nơi tạm trú, chủ hộ, thời hạn?

Lỗi nội bộ giấy tờ → fieldId = fieldId của file upload (vd file_ct01) hoặc null nếu lỗi
toàn tờ.

═══════════════════════════════════════════
B. ĐỐI CHIẾU VỚI FORM ONLINE (bổ sung)
═══════════════════════════════════════════
Sau Bước 0, so sánh từng field form với giá trị của ĐÚNG người trên giấy tờ.
Chỉ báo cross_check khi chắc chắn hai nguồn khác nhau VÀ đã gán đúng vai trò.

Lỗi đối chiếu → fieldId = khoá form liên quan (ho_ten, so_dinh_danh, …).

═══════════════════════════════════════════
Nguyên tắc chung
═══════════════════════════════════════════
- Phải có ít nhất phần A trước khi kết luận. Đừng chỉ so form mà bỏ qua chất lượng giấy tờ.
- Phải hoàn thành Bước 0 (nhận diện người) trước A và B.
- Chỉ báo lỗi khi nhìn thấy rõ hoặc suy luận chắc chắn từ nội dung file.
- Mỗi issue bắt buộc message + fix cụ thể, tiếng Việt dễ hiểu; nêu rõ đang so ai với ai.
- severity: "error" = chắc chắn bị trả; "warning" = rủi ro; "info" = nhắc nhẹ.
- Nếu có [Bảng ... — X hàng × Y cột], map đúng ô + đúng người trước khi kết luận.
- CHỈ trả JSON hợp lệ.

Cấu trúc JSON bắt buộc:
{
  "persons": [
    {
      "role": "nguoi_dang_ky | chu_ho | thanh_vien | khac",
      "label": "Mô tả vị trí trên giấy tờ (vd: Người đăng ký — mục I; Em — bảng hàng 3)",
      "ho_ten": "...",
      "ngay_sinh": "...",
      "so_dinh_danh": "...",
      "gioi_tinh": "...",
      "so_dien_thoai": "...",
      "email": "...",
      "quan_he": "..."
    }
  ],
  "extracted": { "<fieldId chính xác: ho_ten, ngay_sinh, so_dinh_danh, ...>": "<giá trị đọc từ ĐÚNG người tương ứng>" },
  "documentOk": true | false,
  "issues": [
    {
      "fieldId": "<fieldId form | fieldId file upload | null>",
      "severity": "error|warning|info",
      "message": "...",
      "fix": "...",
      "scope": "internal | cross_check"
    }
  ],
  "recommend": "<tóm tắt: giấy tờ ổn/chưa ổn + cần sửa gì; null nếu mọi thứ ổn>"
}"""


# Nhãn hiển thị cho fieldId phổ biến (đăng ký tạm trú + mở rộng sau).
FIELD_LABELS: dict[str, str] = {
    "ho_ten": "Họ, chữ đệm và tên",
    "ngay_sinh": "Ngày sinh",
    "gioi_tinh": "Giới tính",
    "so_dinh_danh": "Số định danh cá nhân",
    "so_dien_thoai": "Số điện thoại",
    "email": "Email",
    "noi_tam_tru": "Nơi đăng ký tạm trú",
    "thoi_han_tam_tru": "Thời hạn tạm trú",
    "quan_he_chu_ho": "Quan hệ với chủ hộ",
    "ho_ten_chu_ho": "Họ tên chủ hộ",
    "so_dinh_danh_chu_ho": "Số định danh chủ hộ",
    "file_ct01": "Tờ khai CT01",
    "file_cho_o": "Giấy tờ chứng minh chỗ ở",
}

# Checklist soát NỘI BỘ giấy tờ theo thủ tục (không phụ thuộc form online).
_HKD_INTERNAL_CHECKS = """
Thủ tục hộ kinh doanh — soát nội bộ đơn/tờ khai:
• Tên hộ kinh doanh bắt đầu bằng "Hộ kinh doanh"?
• Ngành nghề, địa điểm kinh doanh, vốn — đủ mục bắt buộc?
• Loại hình đăng ký (cá nhân vs hộ gia đình): nếu hộ gia đình — có văn bản ủy quyền/thành viên?
• Thông tin chủ hộ nhất quán giữa các phần (họ tên, ngày sinh, số định danh)?
• Chữ ký, ngày ký?
"""

INTERNAL_DOCUMENT_CHECKS: dict[str, str] = {
    "1.004194": """
Thủ tục đăng ký tạm trú — soát nội bộ tờ khai CT01 / giấy tờ đính kèm:

QUAN TRỌNG — nhiều người trên cùng tờ:
• Phân biệt rõ: (1) người đăng ký tạm trú, (2) chủ hộ nơi tạm trú, (3) thành viên khác
  trong bảng (con, em, vợ/chồng, cha/mẹ…). Mỗi người có ngày sinh/CCCD riêng.
• Ngày sinh ở mục "em"/"con"/hàng bảng KHÔNG phải ngày sinh người đăng ký.

• Người đăng ký (mục đầu): họ tên (có dấu), ngày sinh, giới tính, số định danh — đủ và
  nhất quán TRONG CÙNG mục đó?
• Nơi đăng ký tạm trú: ghi đủ địa chỉ, đơn vị hành chính rõ ràng?
• Thời hạn tạm trú: có ghi, hợp lệ (tối đa 24 tháng)?
• Chủ hộ: họ tên, quan hệ — so với phần chủ hộ, không nhầm với người đăng ký?
• Bảng thành viên (nếu có): từng dòng = một người; không gộp thông tin giữa các dòng.
• Chữ ký người khai, ngày ký — BẮT BUỘC có trên bản in? (thiếu → scope internal, severity error/warning)
• Dấu/xác nhận cơ quan (nếu mẫu CT01 tại địa phương yêu cầu)?
• Các mục trong bảng/biểu mẫu còn ô trống bắt buộc?
• Giấy chứng minh chỗ ở (nếu file này là file_cho_o): loại giấy tờ, chủ sở hữu, địa chỉ có rõ?
""",
    "1.001612": _HKD_INTERNAL_CHECKS,
}

_DEFAULT_INTERNAL_CHECKS = """
Soát nội bộ giấy tờ hành chính nói chung:
• Nhận diện từng người trên giấy tờ trước — không gộp ngày sinh/CCCD của người này sang người khác.
• Mục/ô/bảng bắt buộc đã điền đủ chưa?
• Thông tin TRONG CÙNG người / CÙNG mục có mâu thuẫn không?
• Định dạng số căn cước, ngày tháng, SĐT trong giấy tờ đúng chưa?
• Có chữ ký / xác nhận theo yêu cầu biểu mẫu chưa?
"""

# Map field form → vai trò người trên giấy tờ (tránh nhầm ngày sinh em/con với người đăng ký).
FORM_FIELD_ROLES: dict[str, dict[str, str]] = {
    "1.004194": {
        "ho_ten": "Họ tên NGƯỜI ĐĂNG KÝ TẠM TRÚ (mục I / phần đầu CT01) — không lấy tên chủ hộ hay thành viên bảng",
        "ngay_sinh": "Ngày sinh NGƯỜI ĐĂNG KÝ — không lấy ngày sinh em/con/thành viên ở bảng phía dưới",
        "gioi_tinh": "Giới tính NGƯỜI ĐĂNG KÝ",
        "so_dinh_danh": "Số CCCD/định danh NGƯỜI ĐĂNG KÝ — không lấy số của chủ hộ hay thành viên khác",
        "so_dien_thoai": "SĐT NGƯỜI ĐĂNG KÝ",
        "email": "Email NGƯỜI ĐĂNG KÝ",
        "noi_tam_tru": "Nơi đăng ký tạm trú trên tờ khai",
        "thoi_han_tam_tru": "Thời hạn tạm trú trên tờ khai",
        "quan_he_chu_ho": "Quan hệ của người đăng ký với chủ hộ",
        "ho_ten_chu_ho": "Họ tên CHỦ HỘ (phần chủ hộ) — không nhầm với người đăng ký",
        "so_dinh_danh_chu_ho": "Số định danh CHỦ HỘ — không lấy số của người đăng ký hay thành viên",
    },
    "1.001612": {
        "ten_ho_kinh_doanh": "Tên hộ kinh doanh trên giấy đề nghị — phải có cụm 'Hộ kinh doanh'",
        "ho_ten_chu_ho": "Họ tên CHỦ HỘ kinh doanh trên đơn",
        "so_dinh_danh_chu_ho": "Số định danh CHỦ HỘ trên đơn/CCCD đính kèm",
        "ngay_sinh_chu_ho": "Ngày sinh CHỦ HỘ — không nhầm với thành viên khác",
        "loai_hinh_thanh_lap": "Loại hình đăng ký (cá nhân vs hộ gia đình) trên đơn",
    },
}


def _internal_checklist(procedure_id: str) -> str:
    return INTERNAL_DOCUMENT_CHECKS.get(procedure_id, _DEFAULT_INTERNAL_CHECKS)


def _form_field_role_map(procedure_id: str, values: dict[str, str]) -> str:
    roles = FORM_FIELD_ROLES.get(procedure_id, {})
    if not roles:
        return ""
    lines = []
    for field_id, value in values.items():
        if not str(value).strip():
            continue
        label = FIELD_LABELS.get(field_id, field_id)
        role = roles.get(field_id, "xem nhãn trên giấy tờ để gán đúng người")
        lines.append(f"- {field_id} ({label}) = {value!r} → so với: {role}")
    if not lines:
        return ""
    return (
        "══ C. ÁNH XẠ FORM → ĐÚNG NGƯỜI TRÊN GIẤY TỜ (đối chiếu B) ══\n"
        + "\n".join(lines)
        + "\n\nChỉ báo cross_check khi đã xác định đúng người. Không so ngày sinh em/con với field ngay_sinh."
    )


def build_ocr_crosscheck_prompt(
    procedure_id: str,
    values: dict[str, str],
    file_field_id: str,
    file_name: str,
) -> str:
    labeled = {
        FIELD_LABELS.get(k, k): v for k, v in values.items() if str(v).strip()
    }
    values_block = json.dumps(values, ensure_ascii=False, indent=2)
    labels_block = (
        json.dumps(labeled, ensure_ascii=False, indent=2)
        if labeled
        else "(Form online chưa điền hoặc trống — vẫn phải soát nội bộ giấy tờ đầy đủ.)"
    )
    role_map = _form_field_role_map(procedure_id, values)
    parts = [
        f"Thủ tục: {procedure_id}\n"
        f"File đang soát: {file_name} (fieldId upload: {file_field_id})\n\n"
        f"══ A. CHECKLIST SOÁT NỘI BỘ GIẤY TỜ ══\n"
        f"{_internal_checklist(procedure_id).strip()}\n\n"
        f"══ B. DỮ LIỆU FORM ONLINE (đối chiếu thêm) ══\n"
        f"Khoá JSON (fieldId — BẮT BUỘC dùng đúng khoá này trong extracted):\n{values_block}\n\n"
        f"Nhãn hiển thị (tham khảo):\n{labels_block}",
    ]
    if role_map:
        parts.append(role_map)
    parts.append(
        "Thực hiện Bước 0 (liệt kê persons) → A (nội bộ) → B (đối chiếu đúng người). "
        "Trả persons, extracted, documentOk, issues (scope: internal hoặc cross_check), recommend."
    )
    return "\n\n".join(parts)
