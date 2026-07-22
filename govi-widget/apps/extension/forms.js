/**
 * Định nghĩa form theo dữ liệu thuần (JSON-shaped) — thêm thủ tục mới chỉ là
 * thêm một khoá ma_thu_tuc vào đây, không đụng code render.
 *
 * Schema một form:
 *   {
 *     procedure, code, intro,
 *     legalBasis?: [ { text, url? } ],   // căn cứ pháp lý cấp thủ tục
 *     sections: [ { title, fields: [Field] } ],
 *     uploads:  [ Upload ]
 *   }
 * Field: { id, label, type, required?, half?, placeholder?, hint?, options?,
 *          inputmode?, maxlength?, pattern?, min?, max?, future?,
 *          citation?: { text, url? } }
 *   future: chỉ dùng cho type "date" — ô CHO PHÉP ngày trong tương lai (ngày dự
 *   kiến bắt đầu làm việc, ngày hết hạn hộ chiếu, thời hạn tạm ngừng...). Mặc
 *   định validate.js coi ngày tương lai là lỗi gõ nhầm năm (mã date_future).
 *   type ∈ text | date | tel | email | number | textarea | select
 *   min/max: chỉ áp dụng type "number" — mọi field number hiện có đều mang
 *   min: 0 (không có đại lượng nào trong các thủ tục hiện tại hợp lệ khi âm).
 * Upload: { id, label, required?, requiredWhen?, note?, template?,
 *           citation?: { text, url? } }
 *   requiredWhen: "fieldId=Giá trị select" — upload chỉ hiện & bắt buộc khi khớp.
 *   template: đường dẫn tới file mẫu đóng gói sẵn trong extension, khai trong
 *   web_accessible_resources của manifest.json để trang chèn được link tải.
 *   - Mẫu chỉ riêng một thủ tục: "mau-don/<ma_thu_tuc>/<id_upload>__<ten>.docx".
 *   - Mẫu dùng chung nhiều thủ tục (cùng nghị định/thông tư): đặt một bản duy
 *     nhất ở "mau-don/_shared/<ten>.docx", các form liên quan cùng trỏ template
 *     về đường dẫn đó — sửa mẫu một chỗ, không rải bản sao lệch nhau.
 *
 * id là khoá widget Govi đọc (data-govi-field) — cũng là `fieldId` gửi lên backend.
 * Sau khi thêm/sửa form:
 *   pnpm sync:catalog      → forms-catalog.json
 *   pnpm sync:legal-basis  → legal-basis.generated.js
 */
(() => {
  window.GOVI = window.GOVI || {};

  window.GOVI.forms = {
    "1.004194": {
      procedure: "Đăng ký tạm trú",
      code: "1.004194",
      legalBasis: [
        { text: "Luật Cư trú số 68/2020/QH14", url: "https://vanban.chinhphu.vn" },
        { text: "Thông tư 53/2025/TT-BCA hướng dẫn Luật Cư trú" },
      ],
      intro:
        "Kê khai theo Tờ khai thay đổi thông tin cư trú (Mẫu CT01, Thông tư 53/2025/TT-BCA). Nộp tại Công an cấp xã, giải quyết trong 03 ngày làm việc; lệ phí 7.000 đồng nếu nộp trực tuyến, 10.000 đồng/người nếu nộp trực tiếp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đăng ký",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước.", citation: { text: "Luật Cư trú 2020, Điều 9 — số định danh cá nhân" } },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Nơi tạm trú và chủ hộ",
          fields: [
            { id: "noi_tam_tru", label: "Nơi đề nghị đăng ký tạm trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố", hint: "Ghi theo đơn vị hành chính hiện hành sau sắp xếp từ 01/7/2025." },
            { id: "thoi_han_tam_tru", label: "Thời hạn tạm trú", type: "select", required: true, half: true, placeholder: "Chọn thời hạn", options: ["06 tháng", "12 tháng", "24 tháng"], hint: "Tối đa 02 năm, được gia hạn.", citation: { text: "Luật Cư trú 2020, Điều 35 — thời hạn tạm trú tối đa 24 tháng" } },
            { id: "quan_he_chu_ho", label: "Quan hệ với chủ hộ", type: "text", required: true, half: true, placeholder: "Người thuê nhà, con, cháu..." },
            { id: "ho_ten_chu_ho", label: "Họ tên chủ hộ nơi tạm trú", type: "text", required: true, half: true },
            { id: "so_dinh_danh_chu_ho", label: "Số định danh của chủ hộ", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "loai_dang_ky", label: "Hình thức đăng ký tạm trú", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Cá nhân, hộ gia đình", "Theo danh sách (nhiều người cùng một chỗ ở)", "Tại nơi đơn vị đóng quân, nhà ở công vụ trong Công an nhân dân, Quân đội nhân dân"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "y_kien_cha_me", label: "Ý kiến đồng ý của cha, mẹ hoặc người giám hộ (nếu người đăng ký chưa thành niên)", type: "text", required: false, placeholder: "Họ tên cha, mẹ hoặc người giám hộ đã ghi ý kiến đồng ý trong tờ khai", hint: "Người chưa thành niên phải có ý kiến đồng ý ghi trong tờ khai, trừ khi đã có ý kiến đồng ý bằng văn bản riêng. Trẻ em phải đăng ký cư trú trong tối đa 60 ngày kể từ ngày đăng ký khai sinh." },
          ],
        },
      ],
      uploads: [
        { id: "file_ct01", label: "Tờ khai thay đổi thông tin cư trú (Mẫu CT01)", required: true, template: "mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc", note: "Bản đã điền và ký. Ảnh chụp hoặc PDF rõ nét. Đăng ký theo danh sách thì mỗi người một tờ khai.", citation: { text: "Thông tư 53/2025/TT-BCA — Mẫu CT01" } },
        { id: "file_cho_o", label: "Giấy tờ chứng minh chỗ ở hợp pháp", required: false, note: "Không bắt buộc nếu đăng ký về hộ gia đình và chủ hộ đồng ý, hoặc khi cơ quan khai thác được thông tin từ VNeID, Cơ sở dữ liệu quốc gia về dân cư, đất đai. Văn bản cho thuê, cho mượn, cho ở nhờ KHÔNG bắt buộc phải công chứng hoặc chứng thực — đừng mất tiền đi công chứng." },
        { id: "file_van_ban_de_nghi_danh_sach", label: "Văn bản đề nghị đăng ký tạm trú kèm danh sách người tạm trú", required: false, note: "Chỉ nộp khi đăng ký theo danh sách. Ghi rõ thông tin về chỗ ở hợp pháp; danh sách gồm họ tên, ngày tháng năm sinh, giới tính, số định danh cá nhân và thời hạn tạm trú của từng người. 1 bản chính và 1 bản sao." },
        { id: "file_gioi_thieu_don_vi", label: "Giấy giới thiệu đăng ký tạm trú của đơn vị (Công an nhân dân, Quân đội nhân dân)", required: false, note: "Chỉ nộp khi đăng ký tại nơi đơn vị đóng quân, nhà ở công vụ. Quân đội: giấy giới thiệu của đơn vị cấp trung đoàn và tương đương trở lên. Công an: giấy giới thiệu của Thủ trưởng đơn vị quản lý trực tiếp, ghi rõ đơn vị có chỗ ở cho cán bộ chiến sĩ (ký tên, đóng dấu)." },
        { id: "file_quyet_dinh_quoc_tich", label: "Quyết định của Chủ tịch nước cho nhập hoặc trở lại quốc tịch Việt Nam", required: false, note: "Chỉ nộp khi người nước ngoài được nhập quốc tịch hoặc người gốc Việt Nam được trở lại quốc tịch Việt Nam đăng ký tạm trú lần đầu, trừ trường hợp đã khai thác được thông tin trong Cơ sở dữ liệu quốc tịch." },
      ],
    },

    "2.001646": {
      procedure: "Cấp Giấy phép sản xuất rượu công nghiệp (quy mô dưới 3 triệu lít/năm)",
      code: "2.001646",
      legalBasis: [
        { text: "Nghị định 17/2020/NĐ-CP về kinh doanh rượu", url: "https://vanban.chinhphu.vn" },
      ],
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy phép sản xuất rượu công nghiệp (Mẫu số 01 ban hành kèm Nghị định 17/2020/NĐ-CP). Nộp tại Sở Công Thương nơi đặt cơ sở sản xuất. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "dia_diem_san_xuat", label: "Địa điểm cơ sở sản xuất", type: "text", required: true, placeholder: "Ghi rõ nếu khác trụ sở chính", hint: "Đây là nơi Sở Công Thương xuống kiểm tra điều kiện thực tế." },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Quy mô sản xuất và cán bộ kỹ thuật",
          fields: [
            { id: "quy_mo_san_xuat", label: "Quy mô sản xuất dự kiến (lít/năm)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 500000", hint: "Phải dưới 3.000.000 lít/năm — trên mức này phải xin giấy phép tại Bộ Công Thương, không phải Sở.", citation: { text: "Nghị định 17/2020/NĐ-CP, Điều 9 — quy mô dưới 3 triệu lít/năm thuộc thẩm quyền Sở Công Thương" } },
            { id: "chung_loai_ruou", label: "Chủng loại sản phẩm rượu dự kiến sản xuất", type: "text", required: true, half: true, placeholder: "Rượu trắng, rượu vang, rượu mùi..." },
            { id: "can_bo_ky_thuat", label: "Họ tên cán bộ kỹ thuật phụ trách", type: "text", required: true, half: true, citation: { text: "Nghị định 17/2020/NĐ-CP, Điều 10 — cán bộ kỹ thuật phụ trách sản xuất" } },
            { id: "trinh_do_chuyen_mon", label: "Trình độ chuyên môn cán bộ kỹ thuật", type: "text", required: true, half: true, placeholder: "Kỹ sư công nghệ thực phẩm..." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép sản xuất rượu công nghiệp (Mẫu số 01)", required: true, note: "1 bản chính, theo Nghị định 17/2020/NĐ-CP.", template: "mau-don/_shared/Mau-so-01-ruou-ND17-2020.docx", citation: { text: "Nghị định 17/2020/NĐ-CP — Mẫu số 01" } },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Có thể bỏ qua nếu Sở Công Thương tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_dtm", label: "Quyết định phê duyệt báo cáo ĐTM hoặc giấy xác nhận kế hoạch/cam kết bảo vệ môi trường", required: true, note: "Bản sao." },
        { id: "file_can_bo_ky_thuat", label: "Bằng cấp chuyên môn và quyết định tuyển dụng/hợp đồng lao động của cán bộ kỹ thuật", required: true, note: "Bản sao." },
        { id: "file_cong_bo_san_pham", label: "Bản công bố sản phẩm rượu và giấy chứng nhận an toàn thực phẩm (ATTP, GMP, HACCP, ISO 22000...)", required: true, note: "Bản sao." },
        { id: "file_nhan_hang_hoa", label: "Bản liệt kê tên hàng hóa rượu kèm bản sao nhãn hàng hóa", required: true, note: "1 bản chính, 1 bản sao." },
      ],
    },

    "2.000637": {
      procedure: "Cấp Giấy chứng nhận đủ điều kiện đầu tư trồng cây thuốc lá",
      code: "2.000637",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy chứng nhận đủ điều kiện đầu tư trồng cây thuốc lá (Phụ lục 4, Thông tư 57/2018/TT-BCT). Nộp tại Sở Công Thương. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Quy mô đầu tư trồng cây thuốc lá",
          fields: [
            { id: "dia_ban_trong", label: "Địa bàn đầu tư trồng cây thuốc lá", type: "text", required: true, placeholder: "Xã/phường, tỉnh/thành phố" },
            { id: "dien_tich_dau_tu", label: "Diện tích đầu tư trồng (ha/năm)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 120", hint: "Phải đạt tối thiểu 100 ha mỗi năm theo quy định." },
            { id: "san_luong_du_kien", label: "Sản lượng nguyên liệu dự kiến (tấn/năm)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 200" },
            { id: "so_nguoi_trong", label: "Số hộ/người trồng cây thuốc lá theo hợp đồng", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy chứng nhận đủ điều kiện đầu tư trồng cây thuốc lá (Phụ lục 4)", required: true, note: "1 bản chính, theo Thông tư 57/2018/TT-BCT.", template: "mau-don/2.000637/file_don_de_nghi__Phu-luc-4.docx" },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký kinh doanh (bản sao)", required: false, note: "Có thể bỏ qua nếu Sở Công Thương tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_bang_ke_nguoi_trong", label: "Bản kê danh sách người trồng cây thuốc lá, địa điểm, diện tích (Phụ lục 6, có xác nhận UBND cấp xã)", required: true, note: "1 bản chính, 1 bản sao.", template: "mau-don/2.000637/file_bang_ke_nguoi_trong__Phu-luc-6.docx" },
        { id: "file_hop_dong_dau_tu", label: "Hợp đồng đầu tư trồng cây thuốc lá và Bảng kê tổng hợp diện tích, sản lượng dự kiến (Phụ lục 5)", required: true, note: "1 bản chính, 1 bản sao.", template: "mau-don/2.000637/file_hop_dong_dau_tu__Phu-luc-5.docx" },
      ],
    },

    "2.000626": {
      procedure: "Cấp Giấy phép mua bán nguyên liệu thuốc lá",
      code: "2.000626",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy phép mua bán nguyên liệu thuốc lá (Phụ lục 8, Thông tư 57/2018/TT-BCT). Nộp tại Sở Công Thương. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Đối tác nhập/xuất khẩu ủy thác",
          fields: [
            { id: "doanh_nghiep_doi_tac", label: "Tên doanh nghiệp đối tác trong hợp đồng nguyên tắc", type: "text", required: true, hint: "Doanh nghiệp sản xuất/chế biến thuốc lá (nhập khẩu ủy thác) hoặc doanh nghiệp đủ điều kiện trồng/chế biến (xuất khẩu ủy thác)." },
            { id: "loai_uy_thac", label: "Loại hình ủy thác", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Nhập khẩu ủy thác", "Xuất khẩu ủy thác"] },
            { id: "so_hop_dong_nguyen_tac", label: "Số, ngày hợp đồng nguyên tắc/thỏa thuận", type: "text", required: true, half: true, placeholder: "Ví dụ: 12/2026/HĐNT ngày 10/01/2026" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép mua bán nguyên liệu thuốc lá (Phụ lục 8)", required: true, note: "1 bản chính, theo Thông tư 57/2018/TT-BCT.", template: "mau-don/2.000626/file_don_de_nghi__Phu-luc-8.docx" },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký kinh doanh (bản sao)", required: false, note: "Có thể bỏ qua nếu Sở Công Thương tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_hop_dong_nguyen_tac", label: "Hợp đồng nguyên tắc/thỏa thuận nhập khẩu hoặc xuất khẩu ủy thác nguyên liệu thuốc lá", required: true, note: "Bản sao." },
      ],
    },

    "2.000591": {
      procedure: "Cấp Giấy chứng nhận đủ điều kiện an toàn thực phẩm đối với cơ sở sản xuất, kinh doanh thực phẩm",
      code: "2.000591",
      intro:
        "Kê khai theo Đơn đề nghị Mẫu số 01a Mục I Phụ lục Nghị định 17/2020/NĐ-CP. Nộp tại Ủy ban nhân dân cấp tỉnh (qua Sở Công Thương). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin cơ sở",
          fields: [
            { id: "ten_co_so", label: "Tên cơ sở sản xuất, kinh doanh thực phẩm", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "loai_co_so", label: "Loại hình cơ sở", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Cơ sở sản xuất", "Cơ sở kinh doanh", "Cơ sở vừa sản xuất vừa kinh doanh"], hint: "Quyết định nộp Mẫu số 02a, 02b hay cả hai ở phần hồ sơ bên dưới." },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_co_so", label: "Địa chỉ cơ sở sản xuất, kinh doanh", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
          ],
        },
        {
          title: "Sản phẩm và nhân sự",
          fields: [
            { id: "nhom_san_pham", label: "Nhóm sản phẩm thực phẩm sản xuất/kinh doanh", type: "text", required: true, placeholder: "Ví dụ: bánh kẹo, đồ uống không cồn..." },
            { id: "so_nguoi_truc_tiep_sxkd", label: "Số người trực tiếp sản xuất, kinh doanh", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy chứng nhận (Mẫu số 01a)", required: true, note: "1 bản chính.", template: "mau-don/2.000591/file_don_de_nghi__Mau-so-01a.docx" },
        { id: "file_thuyet_minh_san_xuat", label: "Bản thuyết minh cơ sở vật chất, trang thiết bị (Mẫu số 02a — cơ sở sản xuất)", required: false, note: "Bắt buộc nếu bạn chọn “Cơ sở sản xuất” hoặc “Cơ sở vừa sản xuất vừa kinh doanh” ở mục Loại hình cơ sở phía trên. Nếu vừa sản xuất vừa kinh doanh, nộp cả mẫu này lẫn Mẫu số 02b bên dưới. 1 bản chính, 1 bản sao.", template: "mau-don/2.000591/file_thuyet_minh_san_xuat__Mau-so-02a.docx" },
        { id: "file_thuyet_minh_kinh_doanh", label: "Bản thuyết minh cơ sở vật chất, trang thiết bị (Mẫu số 02b — cơ sở kinh doanh)", required: false, note: "Bắt buộc nếu bạn chọn “Cơ sở kinh doanh” hoặc “Cơ sở vừa sản xuất vừa kinh doanh” ở mục Loại hình cơ sở phía trên. Nếu vừa sản xuất vừa kinh doanh, nộp cả mẫu này lẫn Mẫu số 02a ở trên. 1 bản chính, 1 bản sao.", template: "mau-don/2.000591/file_thuyet_minh_kinh_doanh__Mau-so-02b.docx" },
        { id: "file_kham_suc_khoe", label: "Danh sách/giấy xác nhận đủ sức khỏe của chủ cơ sở và người trực tiếp sản xuất, kinh doanh", required: true, note: "Do cơ sở y tế cấp huyện trở lên cấp. 1 bản chính, 1 bản sao." },
        { id: "file_tap_huan_attp", label: "Giấy xác nhận đã tập huấn kiến thức về an toàn thực phẩm", required: true, note: "Của người trực tiếp sản xuất, kinh doanh, có xác nhận của cơ sở. 1 bản chính, 1 bản sao." },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký kinh doanh / đăng ký doanh nghiệp / đầu tư (bản sao)", required: false, note: "Có thể bỏ qua nếu cơ quan giải quyết tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_bao_cao_khac_phuc", label: "Báo cáo kết quả khắc phục (Mẫu số 04)", required: false, note: "Chỉ nộp nếu lần thẩm định trước có kết luận “Chờ hoàn thiện”.", template: "mau-don/2.000591/file_bao_cao_khac_phuc__Mau-so-04.docx" },
      ],
    },

    "2.000557": {
      procedure: "Cấp Giấy xác nhận đủ điều kiện làm thương nhân phân phối xăng dầu",
      code: "2.000557",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy xác nhận đủ điều kiện làm thương nhân phân phối xăng dầu (Mẫu số 5, Nghị định 83/2014/NĐ-CP). Nộp tại Bộ Công Thương. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hệ thống phân phối xăng dầu",
          fields: [
            { id: "thuong_nhan_cung_cap", label: "Thương nhân cung cấp xăng dầu (bên ký hợp đồng mua bán)", type: "text", required: true, placeholder: "Tên thương nhân đầu mối/thương nhân phân phối cung cấp xăng dầu" },
            { id: "so_cua_hang_so_huu", label: "Số cửa hàng bán lẻ thuộc sở hữu", type: "number", min: 0, required: true, half: true, hint: "Tối thiểu 03 cửa hàng thuộc sở hữu." },
            { id: "so_cua_hang_thue", label: "Số cửa hàng bán lẻ thuê (thời hạn thuê từ 05 năm trở lên)", type: "number", min: 0, required: true, half: true, hint: "Tổng cửa hàng sở hữu + thuê tối thiểu 05." },
            { id: "so_cua_hang_dai_ly", label: "Số cửa hàng bán lẻ thuộc đại lý/thương nhân nhận quyền", type: "number", min: 0, required: true, half: true, hint: "Tối thiểu 10 cửa hàng, đã có Giấy chứng nhận đủ điều kiện bán lẻ xăng dầu." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy xác nhận đủ điều kiện làm thương nhân phân phối xăng dầu (Mẫu số 5)", required: true, note: "1 bản chính, theo Nghị định số 83/2014/NĐ-CP.", template: "mau-don/2.000557/file_don_de_nghi__Mau-so-5.doc" },
        { id: "file_hop_dong_mua_ban", label: "Hợp đồng mua bán xăng dầu với thương nhân cung cấp xăng dầu (bản sao)", required: true, note: "1 bản sao." },
        { id: "file_danh_sach_he_thong", label: "Danh sách hệ thống phân phối xăng dầu kèm tài liệu chứng minh", required: true, note: "1 bản chính, theo Khoản 5 Điều 13 Nghị định 83/2014/NĐ-CP (sửa đổi tại Khoản 10 Điều 1 Nghị định 95/2021/NĐ-CP)." },
      ],
    },

    "2.001610": {
      procedure: "Đăng ký thành lập doanh nghiệp tư nhân",
      code: "2.001610",
      intro:
        "Kê khai theo Giấy đề nghị đăng ký doanh nghiệp (Thông tư 68/2025/TT-BTC). Nộp tại Cơ quan Đăng ký kinh doanh cấp tỉnh nơi đặt trụ sở chính. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp tư nhân",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp tư nhân", type: "text", required: true, placeholder: "Ghi đầy đủ, ví dụ: Doanh nghiệp tư nhân..." },
            { id: "nganh_nghe_kinh_doanh", label: "Ngành, nghề kinh doanh", type: "text", required: true, placeholder: "Ngành, nghề kinh doanh chính" },
            { id: "von_dau_tu", label: "Vốn đầu tư (VNĐ)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 500000000" },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Chủ doanh nghiệp tư nhân",
          fields: [
            { id: "ho_ten_chu_dn", label: "Họ tên chủ doanh nghiệp tư nhân", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh_chu_dn", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh_ca_nhan", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Kê khai đúng theo Khoản 1 Điều 11 Nghị định 168/2025/NĐ-CP thì không cần nộp kèm bản sao giấy tờ pháp lý." },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ thường trú của chủ doanh nghiệp tư nhân", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký doanh nghiệp", required: true, note: "1 bản chính, theo mẫu tại Thông tư 68/2025/TT-BTC." },
        { id: "file_giay_to_phap_ly", label: "Bản sao giấy tờ pháp lý của cá nhân đối với chủ doanh nghiệp tư nhân", required: false, note: "Căn cước/hộ chiếu. Không bắt buộc nếu đã kê khai số định danh cá nhân ở trên." },
        { id: "file_van_ban_uy_quyen", label: "Văn bản ủy quyền cho cá nhân/tổ chức thực hiện thủ tục (nếu có người khác nộp hồ sơ thay)", required: false, note: "Không bắt buộc phải công chứng, chứng thực." },
      ],
    },

    "1.005280": {
      procedure: "Đăng ký thành lập hợp tác xã, liên hiệp hợp tác xã",
      code: "1.005280",
      intro:
        "Kê khai theo Giấy đề nghị đăng ký thành lập hợp tác xã, liên hiệp hợp tác xã (Luật Hợp tác xã 2023, Nghị định 92/2024/NĐ-CP). Nộp tại Ủy ban nhân dân cấp xã nơi đặt trụ sở chính. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin hợp tác xã, liên hiệp hợp tác xã",
          fields: [
            { id: "ten_htx", label: "Tên hợp tác xã / liên hiệp hợp tác xã dự kiến", type: "text", required: true, placeholder: "Ghi đầy đủ, ví dụ: Hợp tác xã..." },
            { id: "nganh_nghe_kinh_doanh", label: "Ngành, nghề kinh doanh chính", type: "text", required: true },
            { id: "von_dieu_le", label: "Vốn điều lệ (VNĐ)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 500000000" },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Người đại diện theo pháp luật",
          fields: [
            { id: "ho_ten_nguoi_dai_dien", label: "Họ tên người đại diện theo pháp luật", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "chuc_danh_dai_dien", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Chủ tịch Hội đồng quản trị..." },
            { id: "so_dinh_danh_dai_dien", label: "Số định danh cá nhân (nếu là người Việt Nam)", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Người nước ngoài nộp bản sao giấy tờ pháp lý thay vì số định danh." },
          ],
        },
        {
          title: "Thành viên và người được ủy quyền đăng ký",
          fields: [
            { id: "so_thanh_vien_chinh_thuc", label: "Số thành viên chính thức", type: "number", min: 0, required: true, half: true },
            { id: "so_thanh_vien_lien_ket", label: "Số thành viên liên kết góp vốn", type: "number", min: 0, required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_duoc_uy_quyen", label: "Người được ủy quyền đăng ký thành lập", type: "text", required: true, hint: "Người được ghi trong nghị quyết hội nghị thành lập, chịu trách nhiệm về nội dung kê khai." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký thành lập", required: true, note: "1 bản chính, theo mẫu tại Thông tư 09/2024/TT-BKHĐT hoặc Thông tư 43/2025/TT-BTC." },
        { id: "file_dieu_le", label: "Điều lệ hợp tác xã, liên hiệp hợp tác xã", required: true, note: "1 bản chính." },
        { id: "file_nghi_quyet_thanh_lap", label: "Nghị quyết hội nghị thành lập", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_thanh_vien", label: "Danh sách thành viên chính thức, thành viên liên kết góp vốn", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_dai_dien", label: "Danh sách, số định danh cá nhân của người đại diện theo pháp luật là người Việt Nam; hoặc danh sách, bản sao giấy tờ pháp lý của người đại diện là người nước ngoài", required: true, note: "1 bản chính." },
        { id: "file_gcn_dau_tu", label: "Bản sao Giấy chứng nhận đăng ký đầu tư", required: false, note: "Chỉ nộp nếu hợp tác xã, liên hiệp hợp tác xã được thành lập bởi cá nhân là nhà đầu tư nước ngoài hoặc tổ chức kinh tế có vốn đầu tư nước ngoài. 0 bản chính, 1 bản sao." },
        { id: "file_van_ban_uy_quyen", label: "Văn bản/hợp đồng ủy quyền thực hiện thủ tục đăng ký", required: false, note: "Nếu nộp qua người được ủy quyền lại: văn bản ủy quyền không cần công chứng. Nếu nộp qua tổ chức dịch vụ: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },

    "1.002010": {
      procedure: "Đăng ký hoạt động của tổ chức hành nghề luật sư",
      code: "1.002010",
      intro:
        "Kê khai theo Giấy đề nghị đăng ký hoạt động (Mẫu TP-LS-02-sđ). Nộp tại Sở Tư pháp nơi có Đoàn Luật sư mà Trưởng văn phòng/Giám đốc công ty luật là thành viên. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin tổ chức hành nghề luật sư",
          fields: [
            { id: "ten_to_chuc", label: "Tên tổ chức hành nghề luật sư", type: "text", required: true, placeholder: "Văn phòng luật sư... / Công ty luật..." },
            { id: "loai_hinh", label: "Loại hình tổ chức", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Văn phòng luật sư", "Công ty luật TNHH một thành viên", "Công ty luật TNHH hai thành viên trở lên", "Công ty luật hợp danh"] },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Người đứng đầu tổ chức",
          fields: [
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên Trưởng văn phòng luật sư / Giám đốc công ty luật", type: "text", required: true },
            { id: "so_chung_chi_hanh_nghe", label: "Số Chứng chỉ hành nghề luật sư", type: "text", required: true, half: true },
            { id: "doan_luat_su", label: "Đoàn Luật sư là thành viên", type: "text", required: true, half: true, placeholder: "Ví dụ: Đoàn Luật sư TP. Hà Nội" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký hoạt động theo mẫu thống nhất (Mẫu TP-LS-02-sđ)", required: true, note: "1 bản chính.", template: "mau-don/1.002010/file_giay_de_nghi__Mau-TP-LS-02-sd.docx" },
        { id: "file_du_thao_dieu_le", label: "Dự thảo Điều lệ của công ty luật", required: false, note: "1 bản chính. Chỉ áp dụng với công ty luật, không áp dụng với văn phòng luật sư." },
        { id: "file_chung_minh_tru_so", label: "Giấy tờ chứng minh về trụ sở của tổ chức hành nghề luật sư", required: true, note: "Bản sao." },
      ],
    },

    "1.001612": {
      procedure: "Đăng ký thành lập hộ kinh doanh",
      code: "1.001612",
      legalBasis: [
        { text: "Nghị định 168/2025/NĐ-CP về đăng ký doanh nghiệp", url: "https://vanban.chinhphu.vn" },
        { text: "Thông tư 68/2025/TT-BTC hướng dẫn đăng ký hộ kinh doanh" },
      ],
      intro:
        "Kê khai theo Giấy đề nghị đăng ký hộ kinh doanh (Thông tư 68/2025/TT-BTC, Nghị định 168/2025/NĐ-CP). Nộp tại Cơ quan đăng ký kinh doanh cấp xã nơi hộ kinh doanh đặt trụ sở. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin hộ kinh doanh",
          fields: [
            { id: "ten_ho_kinh_doanh", label: "Tên hộ kinh doanh", type: "text", required: true, placeholder: "Ghi đầy đủ, ví dụ: Hộ kinh doanh...", citation: { text: "Nghị định 168/2025/NĐ-CP — tên hộ kinh doanh phải có cụm “Hộ kinh doanh”" } },
            { id: "nganh_nghe_kinh_doanh", label: "Ngành, nghề kinh doanh chính", type: "text", required: true },
            { id: "von_kinh_doanh", label: "Vốn kinh doanh (VNĐ)", type: "number", min: 0, required: false, half: true, placeholder: "Nếu có" },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở hộ kinh doanh", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Chủ hộ kinh doanh",
          fields: [
            { id: "loai_hinh_thanh_lap", label: "Loại hình đăng ký", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Cá nhân đăng ký thành lập", "Các thành viên hộ gia đình đăng ký thành lập"], hint: "Nếu chọn hộ gia đình, cần nộp kèm văn bản ủy quyền của các thành viên cho một người làm chủ hộ kinh doanh.", citation: { text: "Nghị định 168/2025/NĐ-CP — hộ kinh doanh do hộ gia đình đăng ký" } },
            { id: "ho_ten_chu_ho", label: "Họ tên chủ hộ kinh doanh", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh_chu_ho", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh_chu_ho", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "dia_chi_thuong_tru_chu_ho", label: "Địa chỉ thường trú của chủ hộ kinh doanh", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký hộ kinh doanh", required: true, note: "1 bản chính, theo mẫu tại Thông tư 68/2025/TT-BTC.", citation: { text: "Thông tư 68/2025/TT-BTC — mẫu giấy đề nghị" } },
        { id: "file_uy_quyen_ho_gia_dinh", label: "Bản sao văn bản ủy quyền của các thành viên hộ gia đình cho một thành viên làm chủ hộ kinh doanh", requiredWhen: "loai_hinh_thanh_lap=Các thành viên hộ gia đình đăng ký thành lập", note: "Chỉ nộp nếu hộ kinh doanh do các thành viên hộ gia đình đăng ký thành lập. Phải được công chứng hoặc chứng thực. 0 bản chính, 1 bản sao.", citation: { text: "Nghị định 168/2025/NĐ-CP — văn bản ủy quyền hộ gia đình" } },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay chủ hộ)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu." },
        { id: "file_can_cuoc_nguoi_uy_quyen", label: "Bản sao thẻ Căn cước/Căn cước công dân còn hiệu lực của chủ hộ (người ủy quyền)", required: false, note: "Chỉ cần nếu chủ hộ chưa có tài khoản định danh điện tử để xác thực điện tử cho việc ủy quyền." },
      ],
    },

    "2.000024": {
      procedure: "Thông báo thành lập quỹ đầu tư khởi nghiệp sáng tạo (cấp tỉnh)",
      code: "2.000024",
      intro:
        "Kê khai theo Thông báo thành lập quỹ đầu tư khởi nghiệp sáng tạo (Mẫu số 01a và 01b, Phụ lục Nghị định 38/2018/NĐ-CP). Nộp tại cơ quan đăng ký kinh doanh nơi công ty quản lý quỹ đặt trụ sở chính, trong vòng 05 ngày làm việc kể từ khi quỹ được thành lập. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Công ty thực hiện quản lý quỹ",
          fields: [
            { id: "ten_cong_ty_quan_ly", label: "Tên công ty thực hiện quản lý quỹ", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin quỹ đầu tư khởi nghiệp sáng tạo",
          fields: [
            { id: "ten_quy", label: "Tên quỹ đầu tư khởi nghiệp sáng tạo", type: "text", required: true },
            { id: "quy_mo_von_gop", label: "Quy mô vốn đã góp (VNĐ)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 10000000000" },
            { id: "ngay_thanh_lap_quy", label: "Ngày quỹ được thành lập", type: "date", required: true, half: true },
            { id: "danh_sach_nha_dau_tu", label: "Danh sách nhà đầu tư góp vốn", type: "textarea", required: true, placeholder: "Họ tên/tên tổ chức, số CCCD hoặc mã số doanh nghiệp, số vốn góp — mỗi nhà đầu tư một dòng" },
          ],
        },
      ],
      uploads: [
        { id: "file_thong_bao_thanh_lap", label: "Thông báo thành lập quỹ đầu tư khởi nghiệp sáng tạo (Mẫu số 01a và 01b)", required: true, note: "1 bản chính, theo Phụ lục Nghị định 38/2018/NĐ-CP." },
        { id: "file_dieu_le_quy", label: "Điều lệ quỹ", required: true, note: "1 bản chính." },
        { id: "file_hop_dong_thue_quan_ly", label: "Hợp đồng thuê công ty thực hiện quản lý quỹ", required: false, note: "1 bản chính, nếu có." },
        { id: "file_xac_nhan_ngan_hang", label: "Giấy xác nhận của ngân hàng về quy mô vốn đã góp", required: true, note: "1 bản chính." },
        { id: "file_giay_to_nha_dau_tu", label: "Giấy tờ pháp lý của nhà đầu tư góp vốn", required: true, note: "Bản sao có chứng thực CMND/hộ chiếu/căn cước (nhà đầu tư cá nhân); quyết định thành lập, GCN đăng ký doanh nghiệp hoặc tài liệu tương đương (nhà đầu tư tổ chức)." },
        { id: "file_bien_ban_hop_gop_von", label: "Biên bản họp và quyết định của ĐHĐCĐ/HĐQT/HĐTV/chủ sở hữu về việc góp vốn vào quỹ, cử người đại diện phần vốn góp", required: true, note: "1 bản chính, kèm hồ sơ cá nhân của người đại diện phần vốn góp." },
      ],
    },

    "1.002759": {
      procedure: "Cấp lại, đổi, điều chỉnh thông tin trên sổ BHXH, thẻ BHYT",
      code: "1.002759",
      intro:
        "Kê khai theo Tờ khai tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK1-TS). Nộp cho đơn vị nơi đang làm việc hoặc cơ quan BHXH trực tiếp thu. Hồ sơ gốc có nhiều trường hợp con (cựu chiến binh, người có công, cộng nối thời gian trước 1995...) — form này kê khai trường hợp phổ biến nhất là điều chỉnh nhân thân hoặc cấp lại do mất, hỏng; trường hợp đặc thù hơn liên hệ trực tiếp cơ quan BHXH. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người tham gia",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "so_so_bhxh", label: "Số sổ BHXH (nếu đã có)", type: "text", required: false, half: true },
            { id: "so_the_bhyt", label: "Số thẻ BHYT (nếu đã có)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Nội dung đề nghị",
          fields: [
            { id: "loai_yeu_cau", label: "Loại yêu cầu", type: "select", required: true, placeholder: "Chọn loại yêu cầu", options: ["Cấp lại sổ BHXH do mất, hỏng", "Điều chỉnh thông tin trên sổ BHXH", "Cấp lại, đổi thẻ BHYT", "Điều chỉnh thông tin trên thẻ BHYT", "Gộp sổ BHXH"] },
            { id: "noi_nop_ho_so", label: "Nơi nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn nơi nộp", options: ["Đơn vị nơi đang làm việc", "Cơ quan BHXH trực tiếp thu", "UBND cấp xã", "Cơ sở giáo dục (học sinh, sinh viên)"] },
            { id: "noi_dung_dieu_chinh", label: "Nội dung đề nghị cấp lại/đổi/điều chỉnh", type: "textarea", required: true, placeholder: "Ghi rõ thông tin cũ và thông tin đề nghị điều chỉnh, ví dụ: họ tên cũ Nguyễn Văn A → đề nghị sửa thành Nguyễn Văn B" },
          ],
        },
      ],
      uploads: [
        { id: "file_tk1_ts", label: "Tờ khai tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK1-TS)", required: true, note: "1 bản chính." },
        { id: "file_can_cuoc", label: "Căn cước công dân hoặc hộ chiếu", required: false, note: "Bắt buộc nếu điều chỉnh họ, tên, chữ đệm, ngày tháng năm sinh, giới tính, dân tộc hoặc quốc tịch." },
        { id: "file_so_bhxh_cu", label: "Sổ BHXH cũ (bản chụp)", required: false, note: "Nếu còn giữ được — cần khi cấp lại do hỏng hoặc khi gộp nhiều sổ BHXH." },
        { id: "file_giay_to_lien_quan", label: "Giấy tờ khác chứng minh nội dung đề nghị điều chỉnh", required: false, note: "Tùy từng trường hợp cụ thể theo Phụ lục 01 kèm Quyết định 948/QĐ-BHXH — nếu không chắc cần giấy tờ gì, liên hệ cơ quan BHXH trước khi nộp." },
      ],
    },

    "1.002051": {
      procedure: "Đăng ký, điều chỉnh đóng BHXH, BHYT, BHTN, BHTNLĐ, BNN; cấp sổ BHXH, thẻ BHYT",
      code: "1.002051",
      intro:
        "Kê khai theo Tờ khai tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK1-TS, Quyết định 595/QĐ-BHXH và 490/QĐ-BHXH). Nộp cho đơn vị sử dụng lao động hoặc trực tiếp cho cơ quan BHXH cấp huyện/tỉnh nơi thường trú. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người tham gia",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ thường trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ma_so_bhxh", label: "Mã số BHXH đã có (nếu có)", type: "text", required: false, half: true, placeholder: "Để trống nếu tham gia lần đầu" },
          ],
        },
        {
          title: "Nơi tham gia và nội dung đăng ký",
          fields: [
            { id: "doi_tuong_tham_gia", label: "Đối tượng tham gia", type: "select", required: true, placeholder: "Chọn đối tượng", options: ["Người lao động tại đơn vị sử dụng lao động", "Người đi làm việc ở nước ngoài theo hợp đồng", "Người hưởng chế độ phu nhân/phu quân tại cơ quan đại diện Việt Nam ở nước ngoài", "Người bảo lưu thời gian đóng BHXH, đóng bổ sung tối đa 06 tháng"], hint: "Quyết định hồ sơ kèm theo và nơi nộp hồ sơ." },
            { id: "ten_don_vi_quan_ly", label: "Tên đơn vị quản lý / nơi nộp hồ sơ", type: "text", required: true, placeholder: "Đơn vị sử dụng lao động, đơn vị đưa NLĐ đi làm việc ở nước ngoài, hoặc cơ quan BHXH nơi thường trú" },
            { id: "noi_dung_dang_ky", label: "Nội dung đăng ký", type: "select", required: true, half: true, placeholder: "Chọn nội dung", options: ["Đăng ký tham gia lần đầu", "Điều chỉnh thông tin đã đăng ký"] },
            { id: "huong_quyen_loi_bhyt_cao_hon", label: "Thuộc đối tượng hưởng quyền lợi BHYT cao hơn", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm giấy tờ chứng minh theo Phụ lục 03, Quyết định 948/QĐ-BHXH." },
          ],
        },
      ],
      uploads: [
        { id: "file_tk1_ts", label: "Tờ khai tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK1-TS)", required: true, note: "1 bản chính. Áp dụng khi tham gia lần đầu hoặc có mã số BHXH nhưng chưa đủ thông tin." },
        { id: "file_chung_minh_quyen_loi_bhyt", label: "Giấy tờ chứng minh hưởng quyền lợi BHYT cao hơn (Phụ lục 03, Quyết định 948/QĐ-BHXH)", required: false, note: "Chỉ nộp nếu thuộc đối tượng hưởng quyền lợi BHYT cao hơn." },
        { id: "file_hop_dong_lao_dong_nuoc_ngoai", label: "Hợp đồng lao động ở nước ngoài (hoặc văn bản gia hạn/hợp đồng ký mới tại nước tiếp nhận lao động)", required: false, note: "Chỉ nộp nếu là người đi làm việc ở nước ngoài theo hợp đồng." },
        { id: "file_so_bhxh", label: "Sổ BHXH đã cấp", required: false, note: "Nộp khi điều chỉnh thông tin trên sổ đã có, xác nhận quá trình đóng, hoặc gộp các sổ có thời gian đóng BHXH, BHTN trùng nhau." },
        { id: "file_tk3_ts", label: "Tờ khai đơn vị tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK3-TS)", required: false, note: "Đơn vị sử dụng lao động nộp khi đăng ký/điều chỉnh thông tin đơn vị." },
        { id: "file_d02_lt", label: "Báo cáo tình hình sử dụng lao động và danh sách tham gia BHXH, BHYT, BHTN (Mẫu D02-LT)", required: false, note: "Đơn vị sử dụng lao động nộp kèm khi đăng ký/điều chỉnh cho người lao động." },
      ],
    },

    "1.001667": {
      procedure: "Giải quyết hưởng chế độ ốm đau",
      code: "1.001667",
      intro:
        "Người lao động lập hồ sơ nộp cho đơn vị sử dụng lao động; đơn vị lập Danh sách đề nghị (Mẫu 01B-HSB) rồi nộp cho cơ quan BHXH nơi đơn vị đóng BHXH. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "ten_don_vi_sdld", label: "Tên đơn vị sử dụng lao động (nơi đóng BHXH)", type: "text", required: true },
          ],
        },
        {
          title: "Thông tin đợt ốm đau",
          fields: [
            { id: "doi_tuong_om", label: "Đối tượng nghỉ ốm", type: "select", required: true, half: true, placeholder: "Chọn đối tượng", options: ["Bản thân người lao động", "Con dưới 7 tuổi"] },
            { id: "hinh_thuc_dieu_tri", label: "Hình thức điều trị", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Điều trị nội trú", "Điều trị ngoại trú", "Khám, chữa bệnh ở nước ngoài"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "tu_ngay", label: "Nghỉ việc từ ngày", type: "date", required: true, half: true },
            { id: "den_ngay", label: "Đến ngày", type: "date", required: true, half: true },
            { id: "chan_doan_benh", label: "Chẩn đoán bệnh / lý do nghỉ", type: "text", required: true, placeholder: "Theo giấy ra viện hoặc giấy chứng nhận nghỉ việc hưởng BHXH" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_ra_vien", label: "Giấy ra viện của người lao động hoặc của con dưới 7 tuổi", required: false, note: "Bắt buộc nếu điều trị nội trú. Trường hợp tử vong tại cơ sở khám chữa bệnh thay bằng Giấy báo tử." },
        { id: "file_giay_chuyen_tuyen", label: "Giấy chuyển tuyến hoặc Giấy chuyển viện", required: false, note: "Chỉ nộp nếu có chuyển tuyến khám, chữa bệnh trong quá trình điều trị nội trú." },
        { id: "file_giay_chung_nhan_nghi_viec", label: "Giấy chứng nhận nghỉ việc hưởng BHXH", required: false, note: "Bắt buộc nếu điều trị ngoại trú. 1 bản chính (bản sao nếu cả cha và mẹ đều nghỉ việc chăm con)." },
        { id: "file_giay_kcb_nuoc_ngoai", label: "Bản dịch tiếng Việt giấy khám, chữa bệnh do cơ sở KCB nước ngoài cấp", required: false, note: "Chỉ nộp nếu khám, chữa bệnh ở nước ngoài." },
        { id: "file_danh_sach_01b_hsb", label: "Danh sách đề nghị giải quyết hưởng chế độ ốm đau, thai sản, DSPHSK (Mẫu 01B-HSB)", required: true, note: "1 bản chính, do đơn vị sử dụng lao động lập." },
      ],
    },

    "1.001632": {
      procedure: "Giải quyết hưởng chế độ TNLĐ, BNN đối với trường hợp bị TNLĐ lần đầu",
      code: "1.001632",
      intro:
        "Người lao động lập hồ sơ nộp cho đơn vị sử dụng lao động (hoặc cơ quan BHXH nếu đã nghỉ hưu, thôi việc); đơn vị lập Văn bản đề nghị (Mẫu 05A-HSB) nộp cho cơ quan BHXH nơi đóng BHXH. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "ten_don_vi_sdld", label: "Tên đơn vị sử dụng lao động (nơi đóng BHXH)", type: "text", required: true, hint: "Nếu đã nghỉ hưu: ghi cơ quan BHXH nơi đang chi trả lương hưu. Nếu đã thôi việc: ghi cơ quan BHXH nơi nộp hồ sơ." },
          ],
        },
        {
          title: "Thông tin vụ việc",
          fields: [
            { id: "loai_che_do", label: "Loại chế độ đề nghị", type: "select", required: true, half: true, placeholder: "Chọn loại chế độ", options: ["Tai nạn lao động (TNLĐ)", "Bệnh nghề nghiệp (BNN)"] },
            { id: "ngay_xay_ra_tnld", label: "Ngày xảy ra tai nạn / phát hiện bệnh nghề nghiệp", type: "date", required: true, half: true },
            { id: "hinh_thuc_dieu_tri", label: "Hình thức điều trị", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Điều trị nội trú", "Không điều trị nội trú"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "ty_le_suy_giam_knld", label: "Tỷ lệ suy giảm khả năng lao động theo giám định (%)", type: "number", min: 0, required: false, half: true, placeholder: "Theo Biên bản giám định y khoa, nếu đã có" },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi_05a", label: "Văn bản đề nghị giải quyết chế độ TNLĐ, BNN (Mẫu 05A-HSB) của đơn vị sử dụng lao động", required: true, note: "1 bản chính, do đơn vị sử dụng lao động lập." },
        { id: "file_don_de_nghi_bnn_mau01", label: "Đơn đề nghị về việc hưởng chế độ BNN (Mẫu 01, Nghị định 88/2020/NĐ-CP)", required: false, note: "Áp dụng đối với trường hợp bệnh nghề nghiệp. 1 bản chính." },
        { id: "file_giay_ra_vien", label: "Giấy ra viện hoặc trích sao hồ sơ bệnh án sau khi điều trị TNLĐ, BNN", required: false, note: "Bắt buộc nếu điều trị nội trú. Bản sao." },
        { id: "file_bien_ban_giam_dinh", label: "Biên bản giám định mức suy giảm khả năng lao động của Hội đồng GĐYK (hoặc bản sao Giấy chứng nhận nhiễm HIV/AIDS do tai nạn rủi ro nghề nghiệp)", required: true, note: "1 bản chính." },
        { id: "file_giay_kham_bnn", label: "Giấy khám bệnh nghề nghiệp", required: false, note: "Chỉ nộp nếu bị bệnh nghề nghiệp mà không điều trị nội trú." },
        { id: "file_chi_dinh_pttgsh", label: "Chỉ định của cơ sở khám chữa bệnh, cơ sở chỉnh hình, phục hồi chức năng về trang cấp phương tiện trợ giúp sinh hoạt", required: false, note: "Chỉ nộp nếu có nhu cầu cấp tiền mua phương tiện trợ giúp sinh hoạt (PTTGSH)." },
        { id: "file_hoa_don_phi_giam_dinh", label: "Hóa đơn, chứng từ thu phí giám định và bảng kê các nội dung giám định", required: false, note: "Chỉ nộp nếu đề nghị thanh toán phí giám định y khoa." },
      ],
    },

    "1.001613": {
      procedure: "Giải quyết hưởng bảo hiểm xã hội một lần",
      code: "1.001613",
      intro:
        "Người lao động lập hồ sơ theo Đơn đề nghị Mẫu số 14-HSB và nộp cho cơ quan BHXH. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "quoc_tich", label: "Quốc tịch", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Nước ngoài"], hint: "Người lao động là công dân nước ngoài chỉ cần nộp hồ sơ mục a, b, d, đ bên dưới." },
            { id: "so_dinh_danh", label: "Số định danh cá nhân / Số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là CCCD" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Lý do đề nghị hưởng",
          fields: [
            { id: "ly_do_huong", label: "Lý do đề nghị hưởng BHXH một lần", type: "select", required: true, placeholder: "Chọn lý do", options: ["Đủ điều kiện hưởng theo quy định của Luật BHXH", "Ra nước ngoài để định cư", "Mắc bệnh nguy hiểm đến tính mạng (ung thư, bại liệt, xơ gan cổ chướng, phong, lao nặng, HIV/AIDS...)", "Có thời gian phục vụ trong Quân đội trước 01/01/2007 hưởng phụ cấp khu vực"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
          ],
        },
      ],
      uploads: [
        { id: "file_so_bhxh", label: "Sổ BHXH", required: true, note: "1 bản chính." },
        { id: "file_don_de_nghi_14hsb", label: "Đơn đề nghị (Mẫu số 14-HSB)", required: true, note: "1 bản chính." },
        { id: "file_giay_xac_nhan_dinh_cu", label: "Giấy xác nhận thôi quốc tịch Việt Nam hoặc giấy tờ chứng minh định cư ở nước ngoài", required: false, note: "Chỉ nộp nếu ra nước ngoài để định cư: hộ chiếu do nước ngoài cấp, thị thực nhập cảnh định cư, hoặc giấy tờ đang làm thủ tục/đã có quốc tịch, thường trú nước ngoài từ 05 năm trở lên. Bản dịch tiếng Việt được chứng thực/công chứng." },
        { id: "file_ho_so_benh_an", label: "Trích sao/tóm tắt hồ sơ bệnh án hoặc Biên bản giám định mức suy giảm khả năng lao động từ 81% trở lên", required: false, note: "Chỉ nộp nếu mắc bệnh nguy hiểm đến tính mạng, thể hiện tình trạng không tự phục vụ được." },
        { id: "file_hoa_don_phi_giam_dinh", label: "Hóa đơn, chứng từ thu phí giám định y khoa kèm bảng kê nội dung giám định", required: false, note: "Chỉ nộp nếu đề nghị thanh toán phí giám định y khoa." },
        { id: "file_ban_khai_quan_doi", label: "Bản khai cá nhân về thời gian, địa bàn phục vụ trong Quân đội có hưởng phụ cấp khu vực (Mẫu số 04B-HBQP)", required: false, note: "Chỉ áp dụng người có thời gian phục vụ Quân đội trước 01/01/2007 tại địa bàn hưởng phụ cấp khu vực mà sổ BHXH không thể hiện đầy đủ." },
      ],
    },

    "2.001955": {
      procedure: "Đăng ký nội quy lao động của doanh nghiệp",
      code: "2.001955",
      intro:
        "Nộp trong vòng 10 ngày kể từ ngày ban hành nội quy lao động, tại cơ quan chuyên môn về nội vụ thuộc UBND cấp tỉnh (hoặc cấp xã nếu được ủy quyền) nơi doanh nghiệp đăng ký kinh doanh. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin nội quy lao động",
          fields: [
            { id: "so_luong_lao_dong", label: "Số lượng người lao động", type: "number", min: 0, required: true, half: true },
            { id: "ngay_ban_hanh_noi_quy", label: "Ngày ban hành nội quy lao động", type: "date", required: true, half: true, hint: "Phải nộp hồ sơ đăng ký trong vòng 10 ngày kể từ ngày này." },
            { id: "co_to_chuc_dai_dien_nld", label: "Doanh nghiệp có tổ chức đại diện người lao động tại cơ sở?", type: "select", required: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm văn bản góp ý của tổ chức này ở phần hồ sơ bên dưới." },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị đăng ký nội quy lao động", required: true, note: "1 bản chính." },
        { id: "file_noi_quy_lao_dong", label: "Nội quy lao động", required: true, note: "1 bản chính." },
        { id: "file_van_ban_ky_luat", label: "Văn bản quy định liên quan đến kỷ luật lao động và trách nhiệm vật chất", required: false, note: "1 bản chính, nếu có." },
        { id: "file_gop_y_to_chuc_dai_dien", label: "Văn bản góp ý của tổ chức đại diện người lao động tại cơ sở", required: false, note: "Bắt buộc nếu doanh nghiệp có tổ chức đại diện người lao động tại cơ sở." },
      ],
    },

    "2.000134": {
      procedure: "Khai báo với Sở Nội vụ địa phương khi đưa vào sử dụng các loại máy, thiết bị, vật tư có yêu cầu nghiêm ngặt về an toàn lao động",
      code: "2.000134",
      intro:
        "Trong vòng 30 ngày kể từ ngày đưa vào sử dụng, kê khai theo Phiếu khai báo sử dụng đối tượng kiểm định (Mẫu số 04, Phụ lục II, Nghị định 4/2023/NĐ-CP). Nộp tại Sở Nội vụ nơi sử dụng thiết bị. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin tổ chức, cá nhân khai báo",
          fields: [
            { id: "ten_to_chuc_ca_nhan", label: "Tên tổ chức / cá nhân sử dụng thiết bị", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "dia_chi_su_dung", label: "Địa chỉ nơi sử dụng thiết bị", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện / người liên hệ", type: "text", required: false, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin máy, thiết bị, vật tư",
          fields: [
            { id: "ten_thiet_bi", label: "Tên máy, thiết bị, vật tư có yêu cầu nghiêm ngặt về an toàn lao động", type: "text", required: true, placeholder: "Ví dụ: Thang máy, nồi hơi, cần trục tháp..." },
            { id: "so_luong_thiet_bi", label: "Số lượng", type: "number", min: 0, required: false, half: true },
            { id: "ngay_dua_vao_su_dung", label: "Ngày đưa vào sử dụng", type: "date", required: true, half: true, hint: "Phải khai báo trong vòng 30 ngày kể từ ngày này." },
            { id: "so_giay_chung_nhan_kiem_dinh", label: "Số Giấy chứng nhận kết quả kiểm định", type: "text", required: true, half: true },
            { id: "ngay_kiem_dinh", label: "Ngày kiểm định", type: "date", required: false, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_phieu_khai_bao", label: "Phiếu khai báo sử dụng đối tượng kiểm định (Mẫu số 04, Phụ lục II, Nghị định 4/2023/NĐ-CP)", required: true, note: "1 bản chính.", template: "mau-don/2.000134/file_phieu_khai_bao__Mau-so-04-Phu-luc-II.docx" },
        { id: "file_giay_cnkd", label: "Bản sao Giấy chứng nhận kết quả kiểm định của thiết bị", required: true, note: "1 bản sao (photocopy)." },
      ],
    },

    "1.005129": {
      procedure: "Đăng ký hợp đồng cung ứng lao động của doanh nghiệp hoạt động dịch vụ đưa người lao động Việt Nam đi làm việc ở nước ngoài theo hợp đồng",
      code: "1.005129",
      intro:
        "Kê khai theo Văn bản đăng ký hợp đồng cung ứng lao động (Mẫu số 02 Phụ lục I, Thông tư 09/2026/TT-BNV). Nộp tại Bộ Nội vụ, trực tiếp/bưu chính hoặc trực tuyến tại dichvucong.gov.vn. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Doanh nghiệp dịch vụ",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp dịch vụ", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "so_giay_phep_dvxklđ", label: "Số Giấy phép hoạt động dịch vụ đưa người lao động Việt Nam đi làm việc ở nước ngoài", type: "text", required: true, half: true },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hợp đồng cung ứng lao động",
          fields: [
            { id: "ten_ben_tiep_nhan", label: "Tên bên nước ngoài tiếp nhận lao động", type: "text", required: true },
            { id: "loai_ben_tiep_nhan", label: "Loại hình bên tiếp nhận", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Người sử dụng lao động", "Tổ chức dịch vụ việc làm"] },
            { id: "thi_truong", label: "Thị trường tiếp nhận lao động", type: "select", required: true, half: true, placeholder: "Chọn thị trường", options: ["Ma-lai-xi-a", "Đài Loan (Trung Quốc)", "Nhật Bản", "Hàn Quốc (thuyền viên tàu cá gần bờ)", "Thị trường khác"], hint: "Quyết định loại tài liệu chứng minh cần nộp ở phần hồ sơ bên dưới." },
            { id: "nganh_nghe_tuyen_dung", label: "Ngành, nghề, công việc tuyển dụng", type: "text", required: true, half: true },
            { id: "so_luong_lao_dong", label: "Số lượng lao động dự kiến đưa đi", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_dang_ky", label: "Văn bản đăng ký hợp đồng cung ứng lao động (Mẫu số 02 Phụ lục I, Thông tư 09/2026/TT-BNV)", required: true, note: "1 bản chính.", template: "mau-don/1.005129/file_van_ban_dang_ky__Mau-so-02-Phu-luc-I.docx" },
        { id: "file_hop_dong_cung_ung", label: "Bản sao hợp đồng cung ứng lao động kèm bản dịch tiếng Việt", required: true, note: "1 bản sao." },
        { id: "file_tai_lieu_chung_minh", label: "Tài liệu chứng minh việc đưa người lao động đi làm việc phù hợp pháp luật nước tiếp nhận", required: true, note: "Ma-lai-xi-a/Đài Loan: Phiếu thẩm định hồ sơ tuyển dụng của cơ quan đại diện Việt Nam. Nhật Bản/Hàn Quốc/thị trường khác: giấy phép kinh doanh (kèm bản dịch tiếng Việt) — nếu bên tiếp nhận là tổ chức dịch vụ việc làm thì nộp thêm giấy phép dịch vụ việc làm và thỏa thuận hợp tác/văn bản ủy quyền tuyển dụng từ người sử dụng lao động." },
      ],
    },

    "1.001643": {
      procedure: "Giải quyết hưởng chế độ TNLĐ, BNN đối với trường hợp đã bị TNLĐ, BNN nay tiếp tục bị TNLĐ hoặc BNN",
      code: "1.001643",
      intro:
        "Áp dụng khi người lao động đã từng được giải quyết chế độ TNLĐ, BNN nay tiếp tục bị TNLĐ hoặc BNN. Người lao động lập hồ sơ nộp cho đơn vị sử dụng lao động; đơn vị lập Văn bản đề nghị (Mẫu 05A-HSB) và nộp cho cơ quan BHXH trong vòng 30 ngày kể từ khi nhận đủ hồ sơ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "ten_don_vi_sdld", label: "Tên đơn vị sử dụng lao động (nơi đóng BHXH)", type: "text", required: true },
          ],
        },
        {
          title: "Thông tin lần bị TNLĐ, BNN gần nhất",
          fields: [
            { id: "loai_che_do", label: "Loại chế độ đề nghị (lần gần nhất)", type: "select", required: true, half: true, placeholder: "Chọn loại chế độ", options: ["Tai nạn lao động (TNLĐ)", "Bệnh nghề nghiệp (BNN)"] },
            { id: "ngay_xay_ra_gan_nhat", label: "Ngày xảy ra tai nạn / phát hiện bệnh nghề nghiệp (lần gần nhất)", type: "date", required: true, half: true },
            { id: "lan_truoc_don_vi_khac", label: "Lần TNLĐ, BNN trước đó xảy ra tại đơn vị SDLĐ khác và chưa được giải quyết chế độ?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm văn bản đề nghị giải quyết của đơn vị SDLĐ nơi xảy ra lần trước." },
            { id: "dieu_tri_xong_truoc_1_7_2016", label: "Điều trị xong, ra viện trước ngày 01/7/2016 mà chưa giám định mức suy giảm KNLĐ?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm biên bản điều tra TNLĐ hoặc kết quả đo đạc, quan trắc môi trường lao động (đối với BNN)." },
            { id: "de_nghi_cap_tiep_pttgsh", label: "Đang hưởng trợ cấp TNLĐ, BNN từ trước 01/01/2007, đã được trang cấp PTTGSH, nay đề nghị trang cấp tiếp?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Có", "Không"] },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi_05a", label: "Văn bản đề nghị giải quyết chế độ TNLĐ, BNN (Mẫu 05A-HSB) đối với lần bị TNLĐ, BNN sau cùng", required: true, note: "1 bản chính, do đơn vị sử dụng lao động lập." },
        { id: "file_van_ban_de_nghi_don_vi_khac", label: "Văn bản đề nghị giải quyết chế độ TNLĐ, BNN (Mẫu 05A-HSB) của đơn vị SDLĐ nơi xảy ra lần TNLĐ, BNN trước đó", required: false, note: "Chỉ nộp nếu lần trước đó xảy ra tại đơn vị SDLĐ khác và chưa được giải quyết chế độ. 1 bản chính." },
        { id: "file_giay_ra_vien", label: "Bản sao Giấy ra viện hoặc trích sao hồ sơ bệnh án của lần điều trị nội trú sau cùng", required: true, note: "1 bản sao." },
        { id: "file_bien_ban_dieu_tra_tnld", label: "Biên bản điều tra TNLĐ (kèm biên bản khám nghiệm hiện trường/biên bản tai nạn giao thông nếu có) hoặc kết quả đo đạc, quan trắc môi trường lao động (đối với BNN)", required: false, note: "Chỉ nộp nếu điều trị xong, ra viện trước ngày 01/7/2016 mà chưa được giám định mức suy giảm khả năng lao động. 1 bản chính, 1 bản sao." },
        { id: "file_bien_ban_giam_dinh_tong_hop", label: "Biên bản giám định tổng hợp mức suy giảm khả năng lao động của Hội đồng GĐYK", required: true, note: "1 bản chính. Kèm Biên bản giám định của lần trước nếu lần đó chưa đủ điều kiện hưởng trợ cấp." },
        { id: "file_chi_dinh_pttgsh", label: "Chỉ định của cơ sở khám chữa bệnh, cơ sở chỉnh hình, phục hồi chức năng về trang cấp phương tiện trợ giúp sinh hoạt", required: false, note: "Chỉ nộp nếu có nhu cầu cấp tiền mua phương tiện trợ giúp sinh hoạt (PTTGSH)." },
        { id: "file_hoa_don_pttgsh_truoc_2007", label: "Hóa đơn, chứng từ mua phương tiện trang cấp và vé tàu xe đi lại để làm/nhận phương tiện", required: false, note: "Chỉ nộp nếu đang hưởng trợ cấp TNLĐ, BNN từ trước 01/01/2007, đã được trang cấp PTTGSH, nay đề nghị trang cấp tiếp." },
        { id: "file_hoa_don_phi_giam_dinh", label: "Hóa đơn, chứng từ thu phí giám định và bảng kê các nội dung giám định", required: false, note: "Chỉ nộp nếu đề nghị thanh toán phí giám định y khoa." },
      ],
    },

    "1.115072": {
      procedure: "Hỗ trợ về kinh phí bảo hiểm thân tàu; thiết bị giám sát hành trình lắp đặt trên tàu cá; máy, thiết bị dùng trong bảo quản sản phẩm; máy, thiết bị dùng trong khai thác thủy sản",
      code: "1.115072",
      intro:
        "Kê khai theo Đơn đề nghị hỗ trợ (Phụ lục Nghị quyết 255/2019/NQ-HĐND, cần UBND phường/xã xác nhận trước khi nộp). Nộp tại Chi cục Thủy sản TP. Đà Nẵng (Bộ phận tiếp nhận và trả kết quả của Sở Nông nghiệp và Môi trường). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin chủ tàu",
          fields: [
            { id: "ho_ten_chu_tau", label: "Họ tên chủ tàu (hoặc tên tổ chức, người đại diện)", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "so_dinh_danh", label: "Số định danh cá nhân / CCCD", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Của chủ tàu; nếu là tổ chức thì của người đại diện." },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ thường trú (hoặc trụ sở nếu là tổ chức)", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin tàu cá",
          fields: [
            { id: "so_dang_ky_tau_ca", label: "Số đăng ký tàu cá", type: "text", required: true, half: true },
            { id: "cong_suat_may_chinh", label: "Tổng công suất máy chính (CV)", type: "number", min: 0, required: true, half: true, hint: "Từ 90CV trở lên theo điều kiện thực hiện." },
            { id: "chieu_dai_lon_nhat", label: "Chiều dài lớn nhất của tàu (m)", type: "number", min: 0, required: true, half: true, hint: "Từ 12m (bảo hiểm, máy/thiết bị) hoặc 15m (thiết bị giám sát hành trình) trở lên." },
            { id: "la_thanh_vien_to_doi", label: "Là thành viên tổ đội, nghiệp đoàn nghề cá, hợp tác xã khai thác thủy sản?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"] },
          ],
        },
        {
          title: "Nội dung đề nghị hỗ trợ",
          fields: [
            { id: "noi_dung_ho_tro", label: "Nội dung đề nghị hỗ trợ", type: "select", required: true, placeholder: "Chọn nội dung", options: ["Kinh phí bảo hiểm thân tàu", "Thiết bị giám sát hành trình lắp đặt trên tàu cá", "Máy, thiết bị dùng trong bảo quản sản phẩm", "Máy, thiết bị dùng trong khai thác thủy sản"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "so_tien_de_nghi_ho_tro", label: "Số tiền đề nghị hỗ trợ (VNĐ)", type: "number", min: 0, required: false, half: true, placeholder: "Nếu đã tính toán được" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị hỗ trợ có xác nhận của UBND phường/xã nơi chủ tàu thường trú", required: true, note: "1 bản chính, theo mẫu Phụ lục Nghị quyết 255/2019/NQ-HĐND." },
        { id: "file_can_cuoc", label: "Căn cước công dân/CMND của chủ tàu (hoặc giấy xác nhận thành lập tổ chức và CCCD người đại diện nếu là tổ chức)", required: true, note: "Bản sao đính kèm bản chính để đối chiếu." },
        { id: "file_giay_to_tau_ca", label: "Giấy chứng nhận an toàn kỹ thuật tàu cá, Giấy chứng nhận đăng ký tàu cá, Giấy phép khai thác thủy sản", required: true, note: "Bản sao đính kèm bản chính để đối chiếu." },
        { id: "file_dang_ky_hkd", label: "Giấy chứng nhận đăng ký hộ kinh doanh", required: false, note: "Chỉ áp dụng với tàu hậu cần đánh bắt nguồn lợi thủy sản." },
        { id: "file_gcn_bao_hiem", label: "Giấy chứng nhận bảo hiểm thân tàu do doanh nghiệp bảo hiểm cấp", required: false, note: "Chỉ nộp nếu đề nghị hỗ trợ kinh phí bảo hiểm thân tàu." },
        { id: "file_hop_dong_hoa_don_thiet_bi", label: "Hợp đồng, hóa đơn, chứng từ thanh toán tiền mua mới thiết bị/máy móc", required: false, note: "Chỉ nộp nếu đề nghị hỗ trợ thiết bị giám sát hành trình (kèm tiền thuê bao năm đầu) hoặc máy, thiết bị bảo quản/khai thác (kèm kết quả thẩm định giá)." },
        { id: "file_bien_ban_nghiem_thu", label: "Biên bản nghiệm thu sản phẩm được lắp đặt", required: false, note: "Chỉ nộp nếu đề nghị hỗ trợ thiết bị giám sát hành trình hoặc máy, thiết bị bảo quản/khai thác. Có xác nhận của chủ tàu, đơn vị thi công, Sở NN&MT, Sở Tài chính, Chi cục Thủy sản và UBND phường/xã." },
      ],
    },

    "1.007040": {
      procedure: "Khai thuế tiêu thụ đặc biệt đối với sản xuất, kinh doanh hàng hóa, dịch vụ chịu thuế TTĐB",
      code: "1.007040",
      intro:
        "Nộp chậm nhất ngày 20 của tháng tiếp theo tháng phát sinh nghĩa vụ thuế (hoặc trong 10 ngày kể từ ngày phát sinh nếu khai theo từng lần phát sinh). Kê khai theo Tờ khai thuế TTĐB (Mẫu số 01/TTĐB, Nghị định 373/2025/NĐ-CP). Gửi đến cơ quan thuế quản lý trực tiếp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người nộp thuế",
          fields: [
            { id: "ten_nnt", label: "Tên người nộp thuế", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "co_quan_thue_quan_ly", label: "Cơ quan thuế quản lý trực tiếp", type: "text", required: true },
          ],
        },
        {
          title: "Kỳ khai thuế",
          fields: [
            { id: "hinh_thuc_khai", label: "Hình thức khai thuế", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Khai theo tháng", "Khai theo từng lần phát sinh"], hint: "Khai theo từng lần phát sinh áp dụng khi: hàng xuất khẩu chưa nộp TTĐB nay bán trong nước; hoặc xe ô tô, tàu bay, du thuyền sản xuất trong nước không chịu thuế TTĐB nay chuyển mục đích sử dụng sang đối tượng chịu thuế." },
            { id: "ky_tinh_thue", label: "Kỳ tính thuế", type: "text", required: true, half: true, placeholder: "Ví dụ: 06/2026 (khai tháng) hoặc ngày phát sinh (khai từng lần)" },
            { id: "hang_hoa_dich_vu_chiu_thue", label: "Hàng hóa, dịch vụ chịu thuế TTĐB", type: "text", required: true, placeholder: "Ví dụ: rượu, bia, thuốc lá, ô tô, xổ số, casino..." },
            { id: "tong_doanh_thu_chiu_thue", label: "Tổng giá tính thuế TTĐB phát sinh trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "so_thue_ttdb_phai_nop", label: "Số thuế TTĐB phải nộp trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_01_ttdb", label: "Tờ khai thuế TTĐB (Mẫu số 01/TTĐB)", required: true, note: "1 bản chính, theo Phụ lục I, Nghị định 373/2025/NĐ-CP." },
        { id: "file_bang_phan_bo_01_3_ttdb", label: "Bảng phân bổ thuế TTĐB theo địa bàn tỉnh, thành phố từ hoạt động kinh doanh xổ số (Mẫu số 01-3/TTĐB)", required: false, note: "Chỉ nộp nếu có hoạt động kinh doanh xổ số." },
        { id: "file_bang_xac_dinh_01_2_ttdb", label: "Bảng xác định thuế TTĐB được khấu trừ (Mẫu số 01-2/TTĐB)", required: false, note: "Chỉ nộp nếu có số thuế TTĐB đã nộp ở khâu nguyên liệu/nhập khẩu được khấu trừ." },
      ],
    },

    "1.007037": {
      procedure: "Hoàn thuế giá trị gia tăng của doanh nghiệp, tổ chức",
      code: "1.007037",
      intro:
        "Kê khai theo Giấy đề nghị hoàn trả khoản thu NSNN (Mẫu số 01/HT, Phụ lục I Thông tư 80/2021/TT-BTC). Nộp tại cơ quan thuế quản lý trực tiếp, trực tiếp/bưu chính hoặc qua giao dịch điện tử. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp, tổ chức",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp, tổ chức", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Đề nghị hoàn thuế",
          fields: [
            { id: "loai_hoan_thue", label: "Trường hợp hoàn thuế", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Hoàn thuế GTGT đối với dự án đầu tư", "Hoàn thuế GTGT đối với hàng hóa, dịch vụ xuất khẩu", "Hoàn thuế GTGT theo quyết định của cơ quan có thẩm quyền"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ky_hoan_thue", label: "Kỳ đề nghị hoàn thuế", type: "text", required: true, half: true, placeholder: "Ví dụ: Tháng 6/2026 hoặc Quý II/2026" },
            { id: "so_tien_de_nghi_hoan", label: "Số tiền đề nghị hoàn (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "da_gui_hddt", label: "Đã gửi hóa đơn điện tử đến cơ quan thuế?", type: "select", required: true, placeholder: "Chọn", options: ["Có", "Chưa"], hint: "Nếu chưa, phải nộp thêm Bảng kê hóa đơn Mẫu 01-1/HT ở phần hồ sơ bên dưới." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi_hoan_01ht", label: "Giấy đề nghị hoàn trả khoản thu NSNN (Mẫu số 01/HT)", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_bang_ke_hoa_don_011ht", label: "Bảng kê hóa đơn, chứng từ hàng hóa, dịch vụ mua vào (Mẫu số 01-1/HT)", required: false, note: "Chỉ nộp nếu chưa gửi hóa đơn điện tử đến cơ quan thuế." },
        { id: "file_gcn_qsdd_gpxd", label: "Giấy chứng nhận quyền sử dụng đất/quyết định giao đất/hợp đồng thuê đất và giấy phép xây dựng", required: false, note: "Hoàn thuế dự án đầu tư — chỉ nộp nếu dự án có công trình xây dựng." },
        { id: "file_gcn_dang_ky_dau_tu", label: "Giấy chứng nhận đăng ký đầu tư / giấy chứng nhận đầu tư / giấy phép đầu tư", required: false, note: "Hoàn thuế dự án đầu tư — nếu thuộc trường hợp phải làm thủ tục cấp giấy chứng nhận đăng ký đầu tư." },
        { id: "file_quyet_dinh_thanh_lap_bqldt", label: "Quyết định thành lập/giao quản lý dự án đầu tư, hoặc Quy chế tổ chức và hoạt động của chi nhánh/Ban quản lý dự án", required: false, note: "Hoàn thuế dự án đầu tư — chỉ nộp nếu chi nhánh hoặc Ban quản lý dự án thực hiện hoàn thuế." },
        { id: "file_giay_phep_kinh_doanh_dk", label: "Giấy phép kinh doanh ngành, nghề đầu tư kinh doanh có điều kiện", required: false, note: "Hoàn thuế dự án đầu tư — chỉ nộp nếu ngành, nghề đầu tư thuộc diện kinh doanh có điều kiện." },
        { id: "file_chung_tu_gop_von", label: "Chứng từ góp vốn điều lệ", required: false, note: "Hoàn thuế dự án đầu tư." },
        { id: "file_danh_sach_to_khai_hai_quan", label: "Danh sách tờ khai hải quan đã thông quan (Mẫu số 01-2/HT)", required: false, note: "Chỉ nộp nếu đề nghị hoàn thuế hàng hóa, dịch vụ xuất khẩu." },
        { id: "file_quyet_dinh_co_quan_co_tham_quyen", label: "Quyết định của cơ quan có thẩm quyền", required: false, note: "Chỉ nộp nếu hoàn thuế theo quyết định của cơ quan có thẩm quyền." },
      ],
    },

    "1.007026": {
      procedure: "Khai thuế thu nhập doanh nghiệp tính theo tỷ lệ % trên doanh thu",
      code: "1.007026",
      intro:
        "Tạm nộp theo quý chậm nhất ngày 30 tháng đầu quý sau; khai quyết toán năm chậm nhất ngày cuối cùng của tháng thứ 3 kể từ khi kết thúc năm dương lịch/tài chính (ngày thứ 45 nếu giải thể, phá sản, chấm dứt hoạt động, tổ chức lại doanh nghiệp); khai theo từng lần phát sinh chậm nhất ngày thứ 10 kể từ ngày phát sinh nếu không kinh doanh thường xuyên. Kê khai theo Tờ khai thuế TNDN (Mẫu số 04/TNDN, Thông tư 80/2021/TT-BTC). Gửi đến cơ quan thuế quản lý trực tiếp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người nộp thuế",
          fields: [
            { id: "ten_nnt", label: "Tên người nộp thuế", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "co_quan_thue_quan_ly", label: "Cơ quan thuế quản lý trực tiếp", type: "text", required: true },
          ],
        },
        {
          title: "Kỳ khai thuế",
          fields: [
            { id: "hinh_thuc_khai", label: "Hình thức khai thuế", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Khai theo từng lần phát sinh (không kinh doanh thường xuyên)", "Khai quyết toán năm"], hint: "Khai theo từng lần phát sinh: chậm nhất ngày thứ 10 kể từ ngày phát sinh nghĩa vụ thuế, không phải khai quyết toán năm. Khai quyết toán năm: chậm nhất ngày cuối cùng của tháng thứ 3 kể từ khi kết thúc năm dương lịch/tài chính, hoặc ngày thứ 45 kể từ ngày có quyết định giải thể, phá sản, chấm dứt hoạt động, tổ chức lại doanh nghiệp." },
            { id: "ky_tinh_thue", label: "Kỳ tính thuế", type: "text", required: true, half: true, placeholder: "Ví dụ: Năm 2026, hoặc ngày phát sinh nếu khai từng lần" },
            { id: "doanh_thu_tinh_thue", label: "Doanh thu tính thuế TNDN trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "ty_le_thue_tndn", label: "Tỷ lệ % thuế TNDN trên doanh thu áp dụng", type: "number", min: 0, required: true, half: true, hint: "Theo ngành, nghề kinh doanh quy định tại pháp luật thuế TNDN." },
            { id: "so_thue_tndn_phai_nop", label: "Số thuế TNDN phải nộp trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_04_tndn", label: "Tờ khai thuế thu nhập doanh nghiệp theo phương pháp tỷ lệ trên doanh thu (Mẫu số 04/TNDN)", required: true, note: "1 bản chính, 1 bản sao, theo Thông tư 80/2021/TT-BTC." },
        { id: "file_bctc_nam", label: "Báo cáo tài chính năm (hoặc đến thời điểm có quyết định giải thể, phá sản, chấm dứt hoạt động, tổ chức lại doanh nghiệp)", required: false, note: "Chỉ nộp khi khai quyết toán thuế TNDN năm, trừ trường hợp không phải lập báo cáo tài chính theo quy định. Bản sao." },
      ],
    },

    "1.007022": {
      procedure: "Khai thuế giá trị gia tăng đối với phương pháp trực tiếp trên doanh thu",
      code: "1.007022",
      intro:
        "Kê khai theo Tờ khai thuế GTGT theo phương pháp trực tiếp trên doanh thu (Mẫu số 04/GTGT). Gửi cơ quan thuế trực tiếp quản lý chậm nhất ngày 20 tháng sau (khai theo tháng), ngày cuối tháng đầu quý sau (khai theo quý), hoặc ngày thứ 10 kể từ khi phát sinh nghĩa vụ thuế (khai theo lần phát sinh). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp, tổ chức",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp, tổ chức", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Kỳ khai thuế",
          fields: [
            { id: "ky_khai_thue", label: "Kỳ khai thuế", type: "select", required: true, half: true, placeholder: "Chọn kỳ khai", options: ["Theo tháng", "Theo quý", "Theo lần phát sinh"], hint: "Quyết định hạn nộp: ngày 20 tháng sau (tháng), ngày cuối tháng đầu quý sau (quý), hoặc ngày thứ 10 kể từ khi phát sinh (lần phát sinh)." },
            { id: "ky_tinh_thue", label: "Kỳ tính thuế cụ thể", type: "text", required: true, half: true, placeholder: "Ví dụ: Tháng 6/2026 hoặc Quý II/2026" },
            { id: "doanh_thu_tinh_thue", label: "Doanh thu tính thuế GTGT trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "ty_le_gtgt", label: "Tỷ lệ % để tính thuế GTGT trên doanh thu", type: "number", min: 0, required: true, half: true, placeholder: "Theo ngành, nghề kinh doanh, ví dụ: 3, 5 hoặc 10" },
            { id: "so_thue_gtgt_phai_nop", label: "Số thuế GTGT phải nộp (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "co_khoan_thu_ho", label: "Có khoản thu hộ cho cơ quan nhà nước có thẩm quyền giao?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Trường hợp có, khai riêng phần thuế GTGT đối với khoản thu hộ trên tờ khai." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_04_gtgt", label: "Tờ khai thuế GTGT theo phương pháp trực tiếp trên doanh thu (Mẫu số 04/GTGT)", required: true, note: "1 bản chính, 1 bản sao." },
      ],
    },

    "1.007016": {
      procedure: "Khai thuế Giá trị gia tăng đối với phương pháp trực tiếp trên giá trị gia tăng",
      code: "1.007016",
      intro:
        "Áp dụng đối với hoạt động mua bán, chế tác vàng bạc, đá quý tính thuế GTGT theo phương pháp trực tiếp trên GTGT. Nộp chậm nhất ngày 20 của tháng tiếp theo (khai theo tháng) hoặc ngày cuối cùng của tháng đầu quý tiếp theo (khai theo quý). Kê khai theo Tờ khai thuế GTGT Mẫu số 03/GTGT (Thông tư 80/2021/TT-BTC). Gửi đến cơ quan thuế quản lý trực tiếp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người nộp thuế",
          fields: [
            { id: "ten_nnt", label: "Tên người nộp thuế", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "co_quan_thue_quan_ly", label: "Cơ quan thuế quản lý trực tiếp", type: "text", required: true },
          ],
        },
        {
          title: "Kỳ khai thuế",
          fields: [
            { id: "ky_khai_thue", label: "Kỳ khai thuế", type: "select", required: true, half: true, placeholder: "Chọn kỳ khai", options: ["Theo tháng", "Theo quý"], hint: "Theo tháng: chậm nhất ngày 20 tháng tiếp theo. Theo quý: chậm nhất ngày cuối cùng của tháng đầu quý tiếp theo." },
            { id: "ky_tinh_thue", label: "Kỳ tính thuế cụ thể", type: "text", required: true, half: true, placeholder: "Ví dụ: Tháng 6/2026 hoặc Quý II/2026" },
            { id: "gtgt_phat_sinh_trong_ky", label: "Giá trị gia tăng phát sinh trong kỳ (VNĐ)", type: "number", min: 0, required: true, half: true, hint: "Giá thanh toán bán ra trừ giá thanh toán mua vào tương ứng của vàng, bạc, đá quý." },
            { id: "so_thue_gtgt_phai_nop", label: "Số thuế GTGT phải nộp (VNĐ)", type: "number", min: 0, required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_03_gtgt", label: "Tờ khai thuế GTGT đối với hoạt động mua bán, chế tác vàng bạc, đá quý theo phương pháp trực tiếp trên GTGT (Mẫu số 03/GTGT)", required: true, note: "1 bản chính, theo Thông tư 80/2021/TT-BTC." },
      ],
    },

    "3.000002": {
      procedure: "Cấp điện mới từ lưới điện trung áp",
      code: "3.000002",
      intro:
        "Kê khai theo Giấy đề nghị mua điện, nộp cho Tập đoàn Điện lực Việt Nam (Điện lực/Công ty Điện lực nơi đặt điểm đấu nối). Sau tiếp nhận, EVN khảo sát hiện trường, thỏa thuận đấu nối rồi ký Hợp đồng mua bán điện. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin khách hàng mua điện",
          fields: [
            { id: "ten_khach_hang", label: "Tên khách hàng (cá nhân hoặc tổ chức)", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ tùy thân/ĐKKD" },
            { id: "loai_khach_hang", label: "Loại khách hàng mua điện", type: "select", required: true, half: true, placeholder: "Chọn loại khách hàng", options: ["Mua điện sinh hoạt", "Mua điện ngoài sinh hoạt", "Mua buôn điện nông thôn"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_su_dung_dien", label: "Địa chỉ nơi sử dụng điện (lắp đặt công tơ)", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Nhu cầu đấu nối",
          fields: [
            { id: "cong_suat_de_nghi", label: "Công suất đề nghị cấp điện (kVA)", type: "number", min: 0, required: true, half: true },
            { id: "vi_tri_dau_noi", label: "Vị trí đấu nối mong muốn", type: "text", required: true, half: true, placeholder: "Gần trạm biến áp/cột điện nào, nếu biết" },
            { id: "muc_dich_su_dung", label: "Mục đích sử dụng điện", type: "text", required: false, placeholder: "Bắt buộc nếu là mua điện ngoài sinh hoạt: sản xuất, kinh doanh, dịch vụ..." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi_mua_dien", label: "Giấy đề nghị mua điện", required: true, note: "1 bản chính." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của cá nhân hoặc người đại diện hợp pháp của tổ chức", required: true, note: "CCCD, hộ chiếu hoặc giấy tờ tương đương. Bản sao." },
        { id: "file_giay_to_chu_the_hdmbd", label: "Giấy tờ xác định chủ thể hợp đồng mua bán điện", required: true, note: "Một trong: hộ khẩu thường trú, GCN quyền sở hữu nhà/quyền sử dụng đất, hợp đồng thuê nhà/đất từ 01 năm trở lên, GCN đăng ký doanh nghiệp/hộ kinh doanh... Bản sao." },
        { id: "file_thong_tin_dang_ky_dau_noi", label: "Thông tin đăng ký đấu nối", required: true, note: "1 bản chính." },
        { id: "file_giay_to_muc_dich_su_dung", label: "Giấy tờ xác định mục đích sử dụng điện", required: false, note: "Chỉ nộp nếu là khách hàng mua điện ngoài sinh hoạt: GCN đăng ký doanh nghiệp/hộ kinh doanh, giấy phép đầu tư, hoặc biên bản khảo sát cấp điện." },
        { id: "file_giay_phep_hoat_dong_dien_luc", label: "Giấy phép hoạt động Điện lực", required: false, note: "Chỉ nộp nếu mua buôn điện nông thôn với công suất lớn hơn 50kVA." },
      ],
    },

    "1.115592": {
      procedure: "Sử dụng đất kết hợp đa mục đích, gia hạn phương án sử dụng đất kết hợp đa mục đích",
      code: "1.115592",
      intro:
        "Cổng gốc không liệt kê chi tiết thành phần hồ sơ — form này dựng theo quy định chung của Luật Đất đai 2024 và Nghị định 102/2024/NĐ-CP, nên đối chiếu thêm với Quyết định 44/2026/QĐ-UBND (tỉnh Lai Châu) khi nộp thực tế. Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh/xã, hồ sơ chuyển UBND cấp xã nơi có đất xử lý. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người sử dụng đất",
          fields: [
            { id: "ho_ten_to_chuc", label: "Họ tên (hoặc tên tổ chức) người sử dụng đất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc GCN đăng ký doanh nghiệp" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin thửa đất",
          fields: [
            { id: "so_to_ban_do", label: "Số tờ bản đồ", type: "text", required: true, half: true },
            { id: "so_thua_dat", label: "Số thửa đất", type: "text", required: true, half: true },
            { id: "dia_chi_thua_dat", label: "Địa chỉ/vị trí thửa đất", type: "text", required: true, placeholder: "Thôn/tổ dân phố, xã/phường, tỉnh" },
            { id: "dien_tich_su_dung", label: "Diện tích (m²)", type: "number", min: 0, required: true, half: true },
            { id: "so_gcn_qsdd", label: "Số Giấy chứng nhận quyền sử dụng đất đã cấp (nếu có)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Phương án sử dụng đất kết hợp đa mục đích",
          fields: [
            { id: "loai_yeu_cau", label: "Loại yêu cầu", type: "select", required: true, half: true, placeholder: "Chọn loại yêu cầu", options: ["Đăng ký sử dụng đất kết hợp đa mục đích lần đầu", "Gia hạn phương án đã được chấp thuận"] },
            { id: "muc_dich_ket_hop", label: "Mục đích sử dụng kết hợp đề nghị", type: "text", required: true, half: true, placeholder: "Ví dụ: đất nông nghiệp kết hợp thương mại, dịch vụ, chăn nuôi..." },
            { id: "thoi_han_de_nghi", label: "Thời hạn đề nghị sử dụng kết hợp", type: "text", required: true, half: true, placeholder: "Ví dụ: 5 năm, đến ngày.../.../..." },
            { id: "mo_ta_phuong_an", label: "Mô tả phương án sử dụng đất kết hợp", type: "textarea", required: true, placeholder: "Nội dung, quy mô, cách thức tổ chức phương án sử dụng đất kết hợp đa mục đích" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị sử dụng đất kết hợp đa mục đích (hoặc gia hạn phương án)", required: true, note: "1 bản chính." },
        { id: "file_phuong_an_su_dung_dat", label: "Phương án sử dụng đất kết hợp đa mục đích", required: true, note: "1 bản chính." },
        { id: "file_gcn_qsdd", label: "Bản sao Giấy chứng nhận quyền sử dụng đất hoặc giấy tờ về quyền sử dụng đất", required: true, note: "Bản sao, xuất trình bản chính để đối chiếu hoặc bản sao có công chứng/chứng thực." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người sử dụng đất hoặc người đại diện hợp pháp của tổ chức", required: true, note: "CCCD, hộ chiếu hoặc giấy tờ tương đương. Bản sao." },
        { id: "file_phuong_an_da_duoc_chap_thuan", label: "Phương án sử dụng đất kết hợp đa mục đích đã được chấp thuận trước đó", required: false, note: "Chỉ nộp khi đề nghị gia hạn phương án đã có." },
      ],
    },

    "1.115591": {
      procedure: "Tổ chức kinh tế nhận chuyển nhượng, thuê quyền sử dụng đất, nhận góp vốn bằng quyền sử dụng đất để thực hiện dự án đầu tư",
      code: "1.115591",
      intro:
        "Cổng gốc không liệt kê chi tiết thành phần hồ sơ — form này dựng theo quy định chung của Luật Đất đai 2024 và Nghị định 102/2024/NĐ-CP về đăng ký biến động đất đai, nên đối chiếu thêm với Quyết định 44/2026/QĐ-UBND (tỉnh Lai Châu) khi nộp thực tế. Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh/xã, hồ sơ chuyển UBND cấp xã nơi có đất xử lý. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Tổ chức kinh tế nhận quyền",
          fields: [
            { id: "ten_to_chuc", label: "Tên tổ chức kinh tế", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin thửa đất và giao dịch",
          fields: [
            { id: "hinh_thuc_nhan_quyen", label: "Hình thức nhận quyền sử dụng đất", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Nhận chuyển nhượng quyền sử dụng đất", "Thuê quyền sử dụng đất", "Nhận góp vốn bằng quyền sử dụng đất"], hint: "Quyết định loại hợp đồng cần nộp ở phần hồ sơ bên dưới." },
            { id: "ben_chuyen_nhuong_cho_thue", label: "Bên chuyển nhượng / cho thuê / góp vốn quyền sử dụng đất", type: "text", required: true },
            { id: "so_to_ban_do_thua_dat", label: "Số tờ bản đồ, số thửa đất", type: "text", required: true, half: true },
            { id: "dia_chi_thua_dat", label: "Địa chỉ/vị trí thửa đất", type: "text", required: true, half: true, placeholder: "Thôn/tổ dân phố, xã/phường, tỉnh" },
            { id: "dien_tich", label: "Diện tích (m²)", type: "number", min: 0, required: true, half: true },
            { id: "muc_dich_su_dung_dat", label: "Mục đích sử dụng đất", type: "text", required: true, half: true },
            { id: "ten_du_an_dau_tu", label: "Tên dự án đầu tư thực hiện trên đất", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_dang_ky_bien_dong", label: "Đơn đăng ký biến động đất đai, tài sản gắn liền với đất (Mẫu số 11/ĐK)", required: true, note: "1 bản chính." },
        { id: "file_hop_dong_chuyen_nhuong_thue_gop_von", label: "Hợp đồng chuyển nhượng / thuê / góp vốn bằng quyền sử dụng đất", required: true, note: "Đã công chứng hoặc chứng thực theo quy định. 1 bản chính hoặc bản sao có công chứng/chứng thực." },
        { id: "file_giay_chung_nhan_goc", label: "Bản gốc Giấy chứng nhận quyền sử dụng đất đã cấp", required: true, note: "1 bản chính." },
        { id: "file_van_ban_chap_thuan", label: "Văn bản chấp thuận của cơ quan nhà nước có thẩm quyền cho tổ chức kinh tế nhận chuyển nhượng, thuê, nhận góp vốn quyền sử dụng đất để thực hiện dự án đầu tư", required: false, note: "Chỉ nộp nếu thuộc trường hợp phải có văn bản chấp thuận theo quy định của Luật Đất đai." },
        { id: "file_giay_to_phap_ly_to_chuc", label: "Giấy chứng nhận đăng ký doanh nghiệp / đăng ký đầu tư của tổ chức kinh tế", required: true, note: "Bản sao." },
        { id: "file_van_ban_dong_y_tai_san", label: "Văn bản của người sử dụng đất đồng ý cho chủ sở hữu tài sản gắn liền với đất được chuyển nhượng/góp vốn tài sản", required: false, note: "Chỉ nộp nếu giao dịch tài sản gắn liền với đất mà chủ sở hữu tài sản không đồng thời là người sử dụng đất." },
        { id: "file_chung_tu_nghia_vu_tai_chinh", label: "Chứng từ thực hiện nghĩa vụ tài chính về đất đai (nếu có)", required: false, note: "Nộp kèm nếu đã hoàn thành nghĩa vụ tài chính hoặc thuộc diện miễn, giảm." },
      ],
    },

    "1.115590": {
      procedure: "Đăng ký, cấp Giấy chứng nhận đối với toàn bộ diện tích đất đang sử dụng theo quy định tại điểm b và điểm c khoản 2 Điều 24 Nghị định số 101/2024/NĐ-CP",
      code: "1.115590",
      intro:
        "Cổng gốc không liệt kê chi tiết thành phần hồ sơ — form này dựng theo quy định chung về đăng ký, cấp Giấy chứng nhận lần đầu tại Nghị định 101/2024/NĐ-CP, nên đối chiếu thêm với Quyết định 44/2026/QĐ-UBND (tỉnh Lai Châu) khi nộp thực tế. Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh/xã, hồ sơ chuyển UBND cấp xã nơi có đất xử lý. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người sử dụng đất, chủ sở hữu tài sản",
          fields: [
            { id: "ho_ten_to_chuc", label: "Họ tên (hoặc tên tổ chức) người sử dụng đất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc GCN đăng ký doanh nghiệp" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thửa đất đề nghị cấp Giấy chứng nhận",
          fields: [
            { id: "so_to_ban_do", label: "Số tờ bản đồ", type: "text", required: true, half: true },
            { id: "so_thua_dat", label: "Số thửa đất", type: "text", required: true, half: true },
            { id: "dia_chi_thua_dat", label: "Địa chỉ/vị trí thửa đất", type: "text", required: true, placeholder: "Thôn/tổ dân phố, xã/phường, tỉnh" },
            { id: "dien_tich_de_nghi_cap", label: "Diện tích đề nghị cấp (m²)", type: "number", min: 0, required: true, half: true },
            { id: "muc_dich_su_dung_de_nghi", label: "Mục đích sử dụng đất đề nghị công nhận", type: "text", required: true, half: true },
            { id: "co_tai_san_gan_lien_voi_dat", label: "Có nhà ở, công trình xây dựng gắn liền với đất?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, nộp kèm giấy tờ về tài sản gắn liền với đất ở phần hồ sơ bên dưới." },
            { id: "nguon_goc_su_dung_dat", label: "Nguồn gốc, quá trình sử dụng đất", type: "textarea", required: true, placeholder: "Bắt buộc mô tả rõ nếu không có giấy tờ về quyền sử dụng đất — làm căn cứ để UBND cấp xã xác nhận nguồn gốc" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_dang_ky_04dk", label: "Đơn đăng ký, cấp Giấy chứng nhận quyền sử dụng đất, quyền sở hữu tài sản gắn liền với đất (Mẫu số 04/ĐK)", required: true, note: "1 bản chính." },
        { id: "file_giay_to_ve_qsdd", label: "Giấy tờ về quyền sử dụng đất (nếu có)", required: false, note: "Nếu không có, UBND cấp xã xác nhận nguồn gốc sử dụng đất theo hiện trạng và nội dung kê khai." },
        { id: "file_giay_to_tai_san_gan_lien", label: "Giấy tờ về tài sản gắn liền với đất (nếu đề nghị chứng nhận quyền sở hữu)", required: false, note: "Chỉ nộp nếu có nhà ở, công trình xây dựng gắn liền với đất và có nhu cầu chứng nhận quyền sở hữu." },
        { id: "file_so_do_trich_do", label: "Sơ đồ nhà ở, công trình xây dựng hoặc mảnh trích đo địa chính (nếu có)", required: false, note: "Nơi chưa có bản đồ địa chính, không có mảnh trích đo thì UBND cấp xã hướng dẫn liên hệ đơn vị đo đạc." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người sử dụng đất hoặc người đại diện hợp pháp của tổ chức", required: true, note: "CCCD, hộ chiếu hoặc giấy tờ tương đương. Bản sao." },
        { id: "file_chung_tu_nghia_vu_tai_chinh", label: "Chứng từ thực hiện nghĩa vụ tài chính về đất đai (nếu có)", required: false, note: "Nộp kèm nếu đã hoàn thành nghĩa vụ tài chính hoặc thuộc diện miễn, giảm." },
      ],
    },

    "1.115589": {
      procedure: "Cấp Giấy chứng nhận quyền sử dụng đất, quyền sở hữu tài sản gắn liền với đất đối với trường hợp người sử dụng đất đã thực hiện chuyển đổi quyền sử dụng đất nông nghiệp theo phương án \"dồn điền đổi thửa\" được cơ quan có thẩm quyền phê duyệt trước ngày 01 tháng 8 năm 2024",
      code: "1.115589",
      intro:
        "Cổng gốc không liệt kê chi tiết thành phần hồ sơ — form này dựng theo quy định chung về đăng ký, cấp Giấy chứng nhận lần đầu tại Nghị định 101/2024/NĐ-CP, nên đối chiếu thêm với Quyết định 44/2026/QĐ-UBND (tỉnh Lai Châu) khi nộp thực tế. Áp dụng cho trường hợp đã dồn điền đổi thửa theo phương án được phê duyệt trước ngày 01/8/2024. Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh/xã, hồ sơ chuyển cơ quan chuyên môn về nông nghiệp và môi trường cấp xã xử lý. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người sử dụng đất",
          fields: [
            { id: "ho_ten_to_chuc", label: "Họ tên (hoặc tên tổ chức) người sử dụng đất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc GCN đăng ký doanh nghiệp" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin thửa đất sau dồn điền đổi thửa",
          fields: [
            { id: "so_to_ban_do", label: "Số tờ bản đồ", type: "text", required: true, half: true },
            { id: "so_thua_dat", label: "Số thửa đất", type: "text", required: true, half: true },
            { id: "dia_chi_thua_dat", label: "Địa chỉ/vị trí thửa đất", type: "text", required: true, placeholder: "Thôn/tổ dân phố, xã/phường, tỉnh" },
            { id: "dien_tich_su_dung", label: "Diện tích (m²)", type: "number", min: 0, required: true, half: true },
            { id: "muc_dich_su_dung_dat", label: "Mục đích sử dụng đất", type: "text", required: true, half: true },
            { id: "so_gcn_cu", label: "Số Giấy chứng nhận đã cấp trước khi dồn điền đổi thửa (nếu có)", type: "text", required: false, half: true },
            { id: "ngay_phe_duyet_phuong_an", label: "Ngày phê duyệt phương án dồn điền đổi thửa", type: "date", required: true, half: true, hint: "Phải là ngày trước 01/8/2024." },
            { id: "co_quan_phe_duyet_phuong_an", label: "Cơ quan phê duyệt phương án dồn điền đổi thửa", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_dang_ky_04dk", label: "Đơn đăng ký, cấp Giấy chứng nhận quyền sử dụng đất, quyền sở hữu tài sản gắn liền với đất (Mẫu số 04/ĐK)", required: true, note: "1 bản chính." },
        { id: "file_phuong_an_don_dien_doi_thua", label: "Phương án dồn điền đổi thửa đã được cơ quan có thẩm quyền phê duyệt (trước ngày 01/8/2024)", required: true, note: "Bản sao, xuất trình bản chính để đối chiếu hoặc bản sao có công chứng/chứng thực." },
        { id: "file_bien_ban_giao_nhan_ruong_dat", label: "Biên bản giao nhận ruộng đất/thửa đất sau dồn điền đổi thửa", required: false, note: "Nếu có." },
        { id: "file_gcn_cu", label: "Bản gốc Giấy chứng nhận quyền sử dụng đất đã cấp trước khi dồn điền đổi thửa", required: false, note: "Chỉ nộp nếu thửa đất cũ đã được cấp Giấy chứng nhận." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người sử dụng đất hoặc người đại diện hợp pháp của tổ chức", required: true, note: "CCCD, hộ chiếu hoặc giấy tờ tương đương. Bản sao." },
        { id: "file_trich_do_dia_chinh", label: "Sơ đồ/trích đo bản đồ địa chính thửa đất sau dồn điền đổi thửa", required: false, note: "Nơi chưa có bản đồ địa chính, mảnh trích đo chưa được ký duyệt." },
        { id: "file_chung_tu_nghia_vu_tai_chinh", label: "Chứng từ thực hiện nghĩa vụ tài chính về đất đai (nếu có)", required: false, note: "Nộp kèm nếu đã hoàn thành nghĩa vụ tài chính hoặc thuộc diện miễn, giảm." },
      ],
    },

    "1.115586": {
      procedure: "Thu hồi Giấy chứng nhận đã cấp lần đầu không đúng quy định của pháp luật đất đai do người sử dụng đất, chủ sở hữu tài sản gắn liền với đất phát hiện và cấp lại Giấy chứng nhận sau khi thu hồi",
      code: "1.115586",
      intro:
        "Cổng gốc không liệt kê chi tiết thành phần hồ sơ — form này dựng theo quy định chung về thu hồi Giấy chứng nhận cấp không đúng quy định (Điều 152 Luật Đất đai 2024) và đăng ký, cấp lại Giấy chứng nhận tại Nghị định 101/2024/NĐ-CP, nên đối chiếu thêm với Quyết định 44/2026/QĐ-UBND (tỉnh Lai Châu) khi nộp thực tế. Áp dụng khi chính người sử dụng đất, chủ sở hữu tài sản phát hiện Giấy chứng nhận đã cấp lần đầu không đúng quy định và đề nghị thu hồi, cấp lại. Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh/xã, hồ sơ chuyển UBND cấp xã nơi có đất xử lý. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người sử dụng đất, chủ sở hữu tài sản",
          fields: [
            { id: "ho_ten_to_chuc", label: "Họ tên (hoặc tên tổ chức) người sử dụng đất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc GCN đăng ký doanh nghiệp" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Giấy chứng nhận đề nghị thu hồi",
          fields: [
            { id: "so_gcn_da_cap", label: "Số Giấy chứng nhận đã cấp đề nghị thu hồi", type: "text", required: true, half: true },
            { id: "ngay_cap_gcn", label: "Ngày cấp Giấy chứng nhận", type: "date", required: true, half: true },
            { id: "so_to_ban_do_thua_dat", label: "Số tờ bản đồ, số thửa đất", type: "text", required: true, half: true },
            { id: "dia_chi_thua_dat", label: "Địa chỉ/vị trí thửa đất", type: "text", required: true, half: true, placeholder: "Thôn/tổ dân phố, xã/phường, tỉnh" },
            { id: "noi_dung_khong_dung_quy_dinh", label: "Nội dung cấp không đúng quy định của pháp luật đất đai", type: "textarea", required: true, placeholder: "Mô tả rõ sai sót phát hiện được trên Giấy chứng nhận đã cấp, căn cứ pháp lý liên quan" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_thu_hoi", label: "Đơn/Văn bản đề nghị thu hồi Giấy chứng nhận đã cấp không đúng quy định và cấp lại", required: true, note: "1 bản chính." },
        { id: "file_gcn_da_cap", label: "Bản gốc Giấy chứng nhận đã cấp đề nghị thu hồi", required: true, note: "1 bản chính." },
        { id: "file_tai_lieu_chung_minh", label: "Tài liệu, giấy tờ chứng minh nội dung cấp không đúng quy định", required: false, note: "Nếu có, giúp cơ quan xác minh nhanh hơn." },
        { id: "file_don_dang_ky_04dk", label: "Đơn đăng ký, cấp Giấy chứng nhận quyền sử dụng đất, quyền sở hữu tài sản gắn liền với đất (Mẫu số 04/ĐK)", required: true, note: "1 bản chính, dùng để đăng ký cấp lại Giấy chứng nhận sau khi thu hồi." },
        { id: "file_giay_to_ve_qsdd", label: "Giấy tờ về quyền sử dụng đất, quyền sở hữu tài sản gắn liền với đất (nếu có)", required: false, note: "Phục vụ việc cấp lại Giấy chứng nhận đúng quy định." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người sử dụng đất hoặc người đại diện hợp pháp của tổ chức", required: true, note: "CCCD, hộ chiếu hoặc giấy tờ tương đương. Bản sao." },
        { id: "file_chung_tu_nghia_vu_tai_chinh", label: "Chứng từ thực hiện nghĩa vụ tài chính về đất đai (nếu có)", required: false, note: "Nộp kèm nếu đã hoàn thành nghĩa vụ tài chính hoặc thuộc diện miễn, giảm." },
      ],
    },

    "2.000063": {
      procedure: "Cấp Giấy phép thành lập Văn phòng đại diện của thương nhân nước ngoài tại Việt Nam",
      code: "2.000063",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy phép thành lập Văn phòng đại diện (Mẫu MĐ1, Bộ Công Thương). Nộp tại Sở Công Thương (hoặc Ban Quản lý Khu công nghệ cao/Khu công nghiệp) nơi dự kiến đặt trụ sở. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thương nhân nước ngoài",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân nước ngoài", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy đăng ký kinh doanh" },
            { id: "quoc_gia_thanh_lap", label: "Quốc gia/vùng lãnh thổ thành lập, đăng ký kinh doanh", type: "text", required: true, half: true },
            { id: "so_giay_dkkd", label: "Số Giấy đăng ký kinh doanh hoặc giấy tờ tương đương", type: "text", required: true, half: true },
            { id: "ngay_thanh_lap", label: "Ngày thành lập/đăng ký kinh doanh", type: "date", required: true, half: true, hint: "Phải hoạt động ít nhất 01 năm tính đến ngày nộp hồ sơ." },
            { id: "thoi_han_hoat_dong", label: "Thời hạn hoạt động theo Giấy đăng ký kinh doanh (nếu có)", type: "text", required: false, half: true, placeholder: "Ví dụ: đến ngày.../.../...", hint: "Nếu có ghi thời hạn, phải còn ít nhất 01 năm tính từ ngày nộp hồ sơ." },
            { id: "dia_chi_tru_so_chinh", label: "Địa chỉ trụ sở chính của thương nhân nước ngoài", type: "text", required: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Văn phòng đại diện dự kiến thành lập",
          fields: [
            { id: "ten_van_phong_dai_dien", label: "Tên Văn phòng đại diện dự kiến", type: "text", required: true },
            { id: "dia_diem_du_kien", label: "Địa điểm dự kiến đặt trụ sở Văn phòng đại diện", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "noi_dung_hoat_dong", label: "Nội dung hoạt động dự kiến của Văn phòng đại diện", type: "text", required: true, hint: "Phải phù hợp với cam kết của Việt Nam trong các điều ước quốc tế liên quan." },
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên người đứng đầu Văn phòng đại diện", type: "text", required: true, half: true },
            { id: "quoc_tich_nguoi_dung_dau", label: "Quốc tịch người đứng đầu", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Nước ngoài"], hint: "Quyết định giấy tờ tùy thân cần nộp: hộ chiếu/CCCD (Việt Nam) hoặc hộ chiếu (nước ngoài)." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_md1", label: "Đơn đề nghị cấp Giấy phép thành lập Văn phòng đại diện (Mẫu MĐ1)", required: true, note: "1 bản chính, do đại diện có thẩm quyền của thương nhân nước ngoài ký.", template: "mau-don/_shared/Mau-MD1-don-de-nghi-cap-phep.docx" },
        { id: "file_bao_cao_tai_chinh", label: "Bản sao báo cáo tài chính có kiểm toán hoặc văn bản xác nhận nghĩa vụ thuế/tài chính năm gần nhất", required: true, note: "Hoặc giấy tờ tương đương chứng minh sự tồn tại và hoạt động của thương nhân nước ngoài. Dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_giay_dkkd_thuong_nhan", label: "Bản sao Giấy đăng ký kinh doanh hoặc giấy tờ có giá trị tương đương của thương nhân nước ngoài", required: true, note: "Phải được cơ quan đại diện ngoại giao/lãnh sự Việt Nam ở nước ngoài chứng nhận hoặc hợp pháp hóa lãnh sự, dịch tiếng Việt và chứng thực." },
        { id: "file_van_ban_cu_bo_nhiem", label: "Văn bản của thương nhân nước ngoài cử/bổ nhiệm người đứng đầu Văn phòng đại diện", required: true, note: "1 bản chính. Dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_giay_to_tuy_than_nguoi_dung_dau", label: "Bản sao hộ chiếu (người nước ngoài) hoặc CCCD/hộ chiếu (người Việt Nam) của người đứng đầu Văn phòng đại diện", required: true, note: "Nếu là người nước ngoài: dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_tai_lieu_dia_diem", label: "Tài liệu về địa điểm dự kiến đặt trụ sở Văn phòng đại diện", required: true, note: "Bản sao biên bản ghi nhớ/thỏa thuận thuê địa điểm hoặc tài liệu chứng minh quyền khai thác, sử dụng địa điểm." },
      ],
    },

    "1.000376": {
      procedure: "Cấp Giấy phép thành lập Chi nhánh của thương nhân nước ngoài tại Việt Nam",
      code: "1.000376",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy phép thành lập Chi nhánh theo mẫu Bộ Công Thương. Nộp tại Ủy ban nhân dân cấp tỉnh nơi dự kiến đặt trụ sở. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thương nhân nước ngoài",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân nước ngoài", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy đăng ký kinh doanh" },
            { id: "quoc_gia_thanh_lap", label: "Quốc gia/vùng lãnh thổ thành lập, đăng ký kinh doanh", type: "text", required: true, half: true },
            { id: "so_giay_dkkd", label: "Số Giấy đăng ký kinh doanh hoặc giấy tờ tương đương", type: "text", required: true, half: true },
            { id: "ngay_thanh_lap", label: "Ngày thành lập/đăng ký kinh doanh", type: "date", required: true, half: true, hint: "Phải hoạt động ít nhất 05 năm tính đến ngày nộp hồ sơ." },
            { id: "thoi_han_hoat_dong", label: "Thời hạn hoạt động theo Giấy đăng ký kinh doanh (nếu có)", type: "text", required: false, half: true, placeholder: "Ví dụ: đến ngày.../.../...", hint: "Nếu có ghi thời hạn, phải còn ít nhất 01 năm tính từ ngày nộp hồ sơ." },
            { id: "dia_chi_tru_so_chinh", label: "Địa chỉ trụ sở chính của thương nhân nước ngoài", type: "text", required: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Chi nhánh dự kiến thành lập",
          fields: [
            { id: "ten_chi_nhanh", label: "Tên Chi nhánh dự kiến", type: "text", required: true },
            { id: "dia_diem_du_kien", label: "Địa điểm dự kiến đặt trụ sở Chi nhánh", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "noi_dung_hoat_dong", label: "Nội dung hoạt động dự kiến của Chi nhánh", type: "text", required: true, hint: "Phải phù hợp với cam kết mở cửa thị trường của Việt Nam và ngành, nghề kinh doanh của thương nhân nước ngoài." },
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên người đứng đầu Chi nhánh", type: "text", required: true, half: true },
            { id: "quoc_tich_nguoi_dung_dau", label: "Quốc tịch người đứng đầu", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Nước ngoài"], hint: "Quyết định giấy tờ tùy thân cần nộp: hộ chiếu/CCCD (Việt Nam) hoặc hộ chiếu (nước ngoài)." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép thành lập Chi nhánh theo mẫu của Bộ Công Thương", required: true, note: "1 bản chính, 1 bản sao. Do đại diện có thẩm quyền của thương nhân nước ngoài ký.", template: "mau-don/_shared/Mau-MD1-don-de-nghi-cap-phep.docx" },
        { id: "file_giay_dkkd_thuong_nhan", label: "Bản sao Giấy đăng ký kinh doanh hoặc giấy tờ có giá trị tương đương của thương nhân nước ngoài", required: true, note: "Phải được cơ quan đại diện ngoại giao/lãnh sự Việt Nam ở nước ngoài chứng nhận hoặc hợp pháp hóa lãnh sự, dịch tiếng Việt và chứng thực." },
        { id: "file_van_ban_cu_bo_nhiem", label: "Văn bản của thương nhân nước ngoài cử/bổ nhiệm người đứng đầu Chi nhánh", required: true, note: "1 bản chính. Dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_bao_cao_tai_chinh", label: "Bản sao báo cáo tài chính có kiểm toán hoặc văn bản xác nhận nghĩa vụ thuế/tài chính năm gần nhất", required: true, note: "Hoặc giấy tờ tương đương chứng minh sự tồn tại và hoạt động của thương nhân nước ngoài. Dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_dieu_le_chi_nhanh", label: "Bản sao Điều lệ hoạt động của Chi nhánh", required: true, note: "Dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_giay_to_tuy_than_nguoi_dung_dau", label: "Bản sao hộ chiếu (người nước ngoài) hoặc CCCD/hộ chiếu (người Việt Nam) của người đứng đầu Chi nhánh", required: true, note: "Nếu là người nước ngoài: dịch tiếng Việt và chứng thực theo pháp luật Việt Nam." },
        { id: "file_tai_lieu_dia_diem", label: "Tài liệu về địa điểm dự kiến đặt trụ sở Chi nhánh", required: true, note: "Bản sao biên bản ghi nhớ/thỏa thuận thuê địa điểm hoặc tài liệu chứng minh quyền khai thác, sử dụng địa điểm." },
      ],
    },

    "1.003360": {
      procedure: "Thủ tục thu hồi giấy phép hoạt động cung ứng dịch vụ trung gian thanh toán",
      code: "1.003360",
      intro:
        "Kê khai theo Đơn đề nghị thu hồi Giấy phép hoạt động cung ứng dịch vụ trung gian thanh toán (Mẫu số 15, Nghị định 52/2024/NĐ-CP). Gửi Ngân hàng Nhà nước; sau 10 ngày làm việc kể từ khi nhận đủ hồ sơ, Ngân hàng Nhà nước ra quyết định thu hồi Giấy phép. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin tổ chức",
          fields: [
            { id: "ten_to_chuc", label: "Tên tổ chức cung ứng dịch vụ trung gian thanh toán", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy phép" },
            { id: "so_giay_phep", label: "Số Giấy phép đề nghị thu hồi", type: "text", required: true, half: true },
            { id: "ngay_cap_giay_phep", label: "Ngày cấp Giấy phép", type: "date", required: true, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Lý do đề nghị thu hồi",
          fields: [
            { id: "ly_do_thu_hoi", label: "Lý do đề nghị thu hồi Giấy phép", type: "textarea", required: true, placeholder: "Nêu rõ căn cứ theo điểm a hoặc điểm b khoản 1 Điều 27 Nghị định 52/2024/NĐ-CP, ví dụ: tự nguyện chấm dứt cung ứng dịch vụ trung gian thanh toán" },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_thu_hoi", label: "Đơn đề nghị thu hồi Giấy phép hoạt động cung ứng dịch vụ trung gian thanh toán (Mẫu số 15)", required: true, note: "1 bản chính, theo Nghị định 52/2024/NĐ-CP.", template: "mau-don/1.003360/file_don_de_nghi_thu_hoi__Mau-so-15.docx" },
      ],
    },

    "1.000350": {
      procedure: "Cấp giấy chứng nhận đăng ký quyền xuất khẩu, quyền nhập khẩu của thương nhân nước ngoài không có hiện diện tại Việt Nam",
      code: "1.000350",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy chứng nhận đăng ký quyền xuất khẩu, quyền nhập khẩu (Mẫu MĐ-1, Phụ lục I Thông tư 28/2012/TT-BCT). Nộp tại Ủy ban nhân dân cấp tỉnh, do thương nhân nước ngoài hoặc cá nhân/tổ chức kinh tế đại diện thực hiện. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thương nhân nước ngoài",
          fields: [
            { id: "loai_thuong_nhan", label: "Loại hình thương nhân nước ngoài", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Cá nhân", "Tổ chức kinh tế"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_thuong_nhan", label: "Tên thương nhân nước ngoài (hoặc họ tên nếu là cá nhân)", type: "text", required: true, half: true },
            { id: "quoc_gia_dang_ky_kd", label: "Quốc gia/vùng lãnh thổ đăng ký kinh doanh", type: "text", required: true, half: true },
            { id: "von_kinh_doanh", label: "Vốn kinh doanh", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "so_tai_khoan_ngan_hang", label: "Số tài khoản ngân hàng của thương nhân nước ngoài", type: "text", required: true, half: true },
            { id: "ten_ngan_hang_quoc_gia", label: "Tên ngân hàng và quốc gia nơi mở tài khoản", type: "text", required: true, half: true },
          ],
        },
        {
          title: "Người/tổ chức đại diện tại Việt Nam",
          fields: [
            { id: "co_nguoi_dai_dien", label: "Có cá nhân, tổ chức kinh tế đại diện nộp hồ sơ tại Việt Nam?", type: "select", required: true, placeholder: "Chọn", options: ["Có", "Không, thương nhân tự nộp"] },
            { id: "ten_nguoi_to_chuc_dai_dien", label: "Tên cá nhân/tổ chức đại diện (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_lien_he_tai_vn", label: "Địa chỉ liên hệ tại Việt Nam", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Đề nghị đăng ký quyền xuất khẩu, quyền nhập khẩu",
          fields: [
            { id: "quyen_de_nghi", label: "Quyền đề nghị đăng ký", type: "select", required: true, half: true, placeholder: "Chọn quyền đề nghị", options: ["Quyền xuất khẩu", "Quyền nhập khẩu", "Cả quyền xuất khẩu và quyền nhập khẩu"] },
            { id: "nganh_hang_de_nghi", label: "Ngành hàng đề nghị đăng ký", type: "text", required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_md1", label: "Đơn đề nghị cấp Giấy chứng nhận đăng ký quyền xuất khẩu, quyền nhập khẩu (Mẫu MĐ-1)", required: true, note: "1 bản chính, theo Thông tư 28/2012/TT-BCT.", template: "mau-don/1.000350/file_don_de_nghi_md1__Denghicapchungnhan.docx" },
        { id: "file_ban_giai_trinh_dieu_kien", label: "Bản giải trình và hồ sơ chứng minh đáp ứng điều kiện tại Điều 7 Nghị định 90/2007/NĐ-CP", required: true, note: "1 bản chính." },
        { id: "file_xac_nhan_von_tai_khoan", label: "Văn bản xác nhận vốn kinh doanh, số tài khoản tại ngân hàng nơi thương nhân mở tài khoản", required: true, note: "1 bản chính." },
        { id: "file_giay_to_ca_nhan", label: "Bản sao giấy chứng minh thư, hộ chiếu hoặc chứng thực cá nhân hợp pháp khác của thương nhân nước ngoài", required: false, note: "Chỉ nộp nếu thương nhân nước ngoài là cá nhân." },
        { id: "file_gdkkd_va_nguoi_dai_dien", label: "Bản sao Giấy chứng nhận đăng ký kinh doanh, giấy tờ tùy thân của người đại diện theo pháp luật và báo cáo tài chính năm trước đó", required: false, note: "Chỉ nộp nếu thương nhân nước ngoài là tổ chức kinh tế." },
      ],
    },

    "1.000226": {
      procedure: "Bổ sung lượng hàng hóa được miễn trừ áp dụng biện pháp phòng vệ thương mại",
      code: "1.000226",
      intro:
        "Kê khai theo Đơn đề nghị miễn trừ (bổ sung) áp dụng biện pháp phòng vệ thương mại (Phụ lục II, Thông tư 26/2025/TT-BCT). Nộp tại Cục Phòng vệ thương mại, Bộ Công Thương. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Tổ chức, cá nhân đề nghị",
          fields: [
            { id: "ten_to_chuc_ca_nhan", label: "Tên tổ chức (hoặc họ tên cá nhân) đề nghị", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp hoặc căn cước" },
            { id: "ma_so_thue_dinh_danh", label: "Mã số thuế / Số định danh cá nhân", type: "text", required: true, half: true },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật (nếu là tổ chức)", type: "text", required: false, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hàng hóa đề nghị miễn trừ bổ sung",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa đề nghị miễn trừ bổ sung", type: "text", required: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "vu_viec_pvtm", label: "Vụ việc phòng vệ thương mại liên quan (tên/số quyết định áp dụng biện pháp)", type: "text", required: true, half: true },
            { id: "so_quyet_dinh_mien_tru_truoc", label: "Số Quyết định miễn trừ đã được cấp trước đó", type: "text", required: true, half: true, hint: "Đây là hồ sơ đề nghị bổ sung thêm lượng hàng hóa vào quyết định miễn trừ đã có." },
            { id: "luong_de_nghi_bo_sung", label: "Lượng hàng hóa đề nghị miễn trừ bổ sung", type: "number", min: 0, required: true, half: true, placeholder: "Ghi rõ đơn vị tính ở phần mô tả trong đơn đề nghị" },
            { id: "ly_do_de_nghi", label: "Lý do đề nghị miễn trừ", type: "select", required: true, placeholder: "Chọn lý do", options: ["Hàng hóa trong danh sách được xem xét miễn trừ theo quyết định áp dụng biện pháp", "Ngành sản xuất trong nước không sản xuất được", "Hàng hóa có đặc điểm khác biệt, không thể thay thế bằng hàng sản xuất trong nước", "Là sản phẩm đặc biệt của hàng hóa tương tự/cạnh tranh trực tiếp sản xuất trong nước", "Hàng hóa tương tự trong nước không được bán trong điều kiện thông thường/thiếu hụt nguồn cung", "Phục vụ mục đích nghiên cứu, phát triển và mục đích phi thương mại khác"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị miễn trừ (bổ sung) áp dụng biện pháp phòng vệ thương mại (Phụ lục II, Thông tư 26/2025/TT-BCT)", required: true, note: "1 bản chính.", template: "mau-don/1.000226/file_don_de_nghi__DondeNghiMientru.docx" },
        { id: "file_bao_cao_nhap_xuat_ton", label: "Báo cáo nhập xuất tồn của hàng hóa đề nghị miễn trừ và sản phẩm được sản xuất từ hàng hóa đó, trong năm gần nhất và năm hiện tại", required: true, note: "1 bản chính." },
        { id: "file_ke_hoach_san_xuat", label: "Kế hoạch sản xuất trong thời gian tiếp theo", required: true, note: "1 bản chính." },
        { id: "file_bang_ke_nhap_khau", label: "Bản tự theo dõi trừ lùi lượng nhập khẩu được miễn trừ và Bảng kê khối lượng, số lượng, trị giá nhập khẩu theo từng tờ khai", required: true, note: "1 bản chính." },
        { id: "file_tai_lieu_khac", label: "Các tài liệu khác chứng minh sự cần thiết của việc đề nghị miễn trừ bổ sung", required: false, note: "Nếu có." },
      ],
    },

    "2.001568": {
      procedure: "Cấp Giấy chứng nhận kiểm dịch động vật, sản phẩm động vật thủy sản nhập khẩu để tiêu thụ trong nước",
      code: "2.001568",
      intro:
        "Sau khi có văn bản đồng ý và hướng dẫn kiểm dịch của Cục Chăn nuôi và Thú y, gửi 01 bộ hồ sơ khai báo kiểm dịch đến Cơ quan kiểm dịch động vật cửa khẩu trước khi hàng đến. Kê khai theo Đơn khai báo kiểm dịch (Mẫu 03 TS, Phụ lục V, Thông tư 03/2026/TT-BNNMT). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin chủ hàng",
          fields: [
            { id: "ten_chu_hang", label: "Tên chủ hàng (tổ chức/cá nhân nhập khẩu)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "ma_so_thue", label: "Mã số thuế / Mã số doanh nghiệp (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin lô hàng nhập khẩu",
          fields: [
            { id: "loai_hang_hoa", label: "Loại hàng hóa", type: "select", required: true, half: true, placeholder: "Chọn loại hàng hóa", options: ["Động vật thủy sản giống", "Động vật thủy sản thương phẩm", "Sản phẩm động vật thủy sản"], hint: "Quyết định thời gian cách ly và việc lấy mẫu xét nghiệm." },
            { id: "ten_hang_hoa", label: "Tên hàng hóa (loài, quy cách đóng gói...)", type: "text", required: true, half: true },
            { id: "so_luong_khoi_luong", label: "Số lượng / khối lượng", type: "text", required: true, half: true },
            { id: "nuoc_xuat_khau", label: "Nước xuất khẩu", type: "text", required: true, half: true },
            { id: "cua_khau_nhap", label: "Cửa khẩu nhập", type: "text", required: true, half: true },
            { id: "ngay_du_kien_den", label: "Ngày dự kiến hàng đến cửa khẩu", type: "date", required: true, half: true },
            { id: "muc_dich_su_dung", label: "Mục đích sử dụng", type: "text", required: true, placeholder: "Ví dụ: tiêu thụ trong nước, làm giống nuôi trồng..." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_khai_bao", label: "Đơn khai báo kiểm dịch động vật, sản phẩm động vật thủy sản xuất khẩu, nhập khẩu (Mẫu 03 TS)", required: true, note: "1 bản chính, theo Phụ lục V, Thông tư 03/2026/TT-BNNMT.", template: "mau-don/2.001568/file_don_khai_bao__Mau-03-TS.docx" },
        { id: "file_gcn_kiem_dich_nuoc_xk", label: "Giấy chứng nhận kiểm dịch của nước xuất khẩu", required: true, note: "Bản chụp có xác nhận của doanh nghiệp (nộp bản gốc khi kiểm tra hàng hóa hoặc hồ sơ), hoặc bản gốc, hoặc bản điện tử nếu hai bên thống nhất chứng nhận điện tử." },
        { id: "file_van_tai_don", label: "Vận tải đơn hoặc chứng từ vận tải khác có giá trị tương đương", required: true, note: "Bản chụp có xác nhận của doanh nghiệp." },
      ],
    },

    "1.003113": {
      procedure: "Cấp Giấy chứng nhận kiểm dịch động vật, sản phẩm động vật trên cạn nhập khẩu",
      code: "1.003113",
      intro:
        "Sau khi có văn bản đồng ý và hướng dẫn kiểm dịch của Cục Chăn nuôi và Thú y, gửi 01 bộ hồ sơ khai báo kiểm dịch đến Cơ quan kiểm dịch động vật cửa khẩu trước khi hàng đến. Kê khai theo Đơn khai báo kiểm dịch (Mẫu 3, Phụ lục V, Thông tư 01/2026/TT-BNNMT). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin chủ hàng",
          fields: [
            { id: "ten_chu_hang", label: "Tên chủ hàng (tổ chức/cá nhân nhập khẩu)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "ma_so_thue", label: "Mã số thuế / Mã số doanh nghiệp (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin lô hàng nhập khẩu",
          fields: [
            { id: "loai_hang_hoa", label: "Loại hàng hóa", type: "select", required: true, half: true, placeholder: "Chọn loại hàng hóa", options: ["Động vật trên cạn", "Sản phẩm động vật trên cạn"], hint: "Động vật: thời gian cách ly tối đa 45 ngày, cấp Giấy chứng nhận theo mẫu 15a. Sản phẩm: cấp theo mẫu 15b trong 05 ngày làm việc." },
            { id: "ten_hang_hoa", label: "Tên hàng hóa (loài, quy cách đóng gói...)", type: "text", required: true, half: true },
            { id: "so_luong_khoi_luong", label: "Số lượng / khối lượng", type: "text", required: true, half: true },
            { id: "nuoc_xuat_khau", label: "Nước xuất khẩu", type: "text", required: true, half: true },
            { id: "cua_khau_nhap", label: "Cửa khẩu nhập", type: "text", required: true, half: true },
            { id: "ngay_du_kien_den", label: "Ngày dự kiến hàng đến cửa khẩu", type: "date", required: true, half: true },
            { id: "muc_dich_su_dung", label: "Mục đích sử dụng", type: "text", required: true, half: true, placeholder: "Ví dụ: làm giống, thương phẩm, làm hàng mẫu..." },
            { id: "la_hang_mau_duoi_50kg", label: "Là lô hàng mẫu sản phẩm động vật, khối lượng dưới 50kg?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", được miễn nộp Giấy chứng nhận kiểm dịch của nước xuất khẩu và miễn lấy mẫu xét nghiệm." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_khai_bao", label: "Đơn khai báo kiểm dịch (Mẫu 3, Phụ lục V, Thông tư 01/2026/TT-BNNMT)", required: true, note: "1 bản chính.", template: "mau-don/1.003113/file_don_khai_bao__Mau-03.docx" },
        { id: "file_gcn_kiem_dich_nuoc_xk", label: "Giấy chứng nhận kiểm dịch của nước xuất khẩu", required: true, note: "Bản chụp có xác nhận của doanh nghiệp (nộp bản gốc khi kiểm tra hàng hóa hoặc hồ sơ), hoặc bản gốc, hoặc bản điện tử nếu hai bên thống nhất chứng nhận điện tử. Miễn nộp nếu là lô hàng mẫu sản phẩm động vật dưới 50kg." },
      ],
    },

    "2.000303": {
      procedure: "Cấp Giấy chứng nhận xuất xứ hàng hoá (C/O) ưu đãi mẫu AI",
      code: "2.000303",
      intro:
        "Kê khai theo Đơn đề nghị cấp C/O (Mẫu số 04, Nghị định 31/2018/NĐ-CP) và mẫu C/O AI (Phụ lục 5, Thông tư 15/2010/TT-BCT). Khai báo và nộp hồ sơ qua eCoSys (www.ecosys.gov.vn) hoặc trực tiếp/bưu điện tại Tổ chức cấp C/O (Cục Xuất nhập khẩu/Sở Công Thương). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "lan_de_nghi", label: "Lần đề nghị cấp C/O", type: "select", required: true, placeholder: "Chọn", options: ["Lần đầu tiên (kèm hồ sơ đăng ký thương nhân)", "Từ lần thứ hai trở đi"], hint: "Lần đầu phải nộp kèm hồ sơ đăng ký thương nhân (Mẫu 01, Mẫu 02, GCN ĐKKD) ở phần hồ sơ bên dưới." },
          ],
        },
        {
          title: "Lô hàng đề nghị cấp C/O",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "so_to_khai_hai_quan", label: "Số tờ khai hải quan xuất khẩu", type: "text", required: false, half: true, placeholder: "Bỏ trống nếu hàng không phải khai báo tờ khai hải quan" },
            { id: "tri_gia_lo_hang", label: "Trị giá lô hàng", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "loai_san_pham", label: "Loại sản phẩm", type: "select", required: true, half: true, placeholder: "Chọn loại sản phẩm", options: ["Sản phẩm cố định (đã từng được cấp C/O)", "Sản phẩm mới xuất khẩu lần đầu hoặc không cố định"], hint: "Sản phẩm mới/không cố định phải nộp thêm Bảng kê tiêu chí xuất xứ, Khai báo xuất xứ nguyên liệu, Quy trình sản xuất." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_cap_co_04", label: "Đơn đề nghị cấp C/O (Mẫu số 04)", required: true, note: "1 bản chính, kê khai hoàn chỉnh và hợp lệ.", template: "mau-don/2.000303/file_don_de_nghi_cap_co_04__Mau-so-04.docx" },
        { id: "file_mau_co_ai_pl5", label: "Mẫu C/O mẫu AI đã kê khai (Phụ lục 5, Thông tư 15/2010/TT-BCT)", required: true, note: "1 bản chính.", template: "mau-don/2.000303/file_mau_co_ai_pl5__Phu-luc-5.doc" },
        { id: "file_hoa_don_thuong_mai", label: "Bản sao hóa đơn thương mại", required: true, note: "Có đóng dấu sao y bản chính của thương nhân." },
        { id: "file_to_khai_hai_quan", label: "Bản in tờ khai hải quan xuất khẩu", required: false, note: "Không cần nộp nếu hàng xuất khẩu không phải khai báo tờ khai hải quan theo quy định." },
        { id: "file_van_tai_don", label: "Bản sao vận tải đơn hoặc chứng từ vận tải tương đương", required: false, note: "Có đóng dấu sao y bản chính. Không cần nếu hình thức giao hàng không sử dụng vận tải đơn/chứng từ vận tải theo quy định hoặc thông lệ quốc tế." },
        { id: "file_bang_ke_tieu_chi_xuat_xu", label: "Bảng kê khai chi tiết hàng hóa xuất khẩu đạt tiêu chí xuất xứ ưu đãi (Thông tư 05/2018/TT-BCT)", required: false, note: "Bắt buộc nếu đề nghị cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm kể từ ngày nộp cho các lần đề nghị sau." },
        { id: "file_khai_bao_xuat_xu_nguyen_lieu", label: "Bản khai báo xuất xứ của nhà sản xuất/cung cấp nguyên liệu (Phụ lục X, Thông tư 05/2018/TT-BCT)", required: false, note: "Chỉ nộp nếu nguyên liệu có xuất xứ được dùng cho công đoạn sản xuất tiếp theo. Có giá trị 2 năm." },
        { id: "file_quy_trinh_san_xuat", label: "Bản sao Quy trình sản xuất hàng hóa", required: false, note: "Có đóng dấu sao y bản chính. Bắt buộc nếu cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm." },
        { id: "file_mau_chu_ky_01", label: "Đăng ký mẫu chữ ký người được ủy quyền ký đơn đề nghị và con dấu của thương nhân (Mẫu số 01)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/_shared/Mau-so-01-dang-ky-chu-ky.docx" },
        { id: "file_danh_muc_co_so_sx_02", label: "Danh mục các cơ sở sản xuất của thương nhân (Mẫu số 02)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/2.000303/file_danh_muc_co_so_sx_02__Mau-so-02.docx" },
        { id: "file_gcn_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu. Có thể bỏ qua nếu cơ quan tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_don_doi_noi_cap_co_03", label: "Đơn đề nghị thay đổi nơi cấp C/O (Mẫu số 03)", required: false, note: "Chỉ nộp nếu đề nghị thay đổi Tổ chức cấp C/O so với lần trước.", template: "mau-don/_shared/Mau-so-03-doi-noi-cap-CO.docx" },
      ],
    },

    "1.000694": {
      procedure: "Cấp Giấy chứng nhận xuất xứ hàng hoá (C/O) ưu đãi mẫu AANZ",
      code: "1.000694",
      intro:
        "Kê khai theo Đơn đề nghị cấp C/O (Mẫu số 04, Nghị định 31/2018/NĐ-CP) và mẫu C/O AANZ (Phụ lục V-A, Thông tư 31/2015/TT-BCT). Khai báo và nộp hồ sơ qua eCoSys (www.ecosys.gov.vn) hoặc trực tiếp/bưu điện tại Tổ chức cấp C/O (Cục Xuất nhập khẩu/Sở Công Thương). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "lan_de_nghi", label: "Lần đề nghị cấp C/O", type: "select", required: true, placeholder: "Chọn", options: ["Lần đầu tiên (kèm hồ sơ đăng ký thương nhân)", "Từ lần thứ hai trở đi"], hint: "Lần đầu phải nộp kèm hồ sơ đăng ký thương nhân (Mẫu 01, Mẫu 02, GCN ĐKKD) ở phần hồ sơ bên dưới." },
          ],
        },
        {
          title: "Lô hàng đề nghị cấp C/O",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "so_to_khai_hai_quan", label: "Số tờ khai hải quan xuất khẩu", type: "text", required: false, half: true, placeholder: "Bỏ trống nếu hàng không phải khai báo tờ khai hải quan" },
            { id: "tri_gia_lo_hang", label: "Trị giá lô hàng", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "loai_san_pham", label: "Loại sản phẩm", type: "select", required: true, half: true, placeholder: "Chọn loại sản phẩm", options: ["Sản phẩm cố định (đã từng được cấp C/O)", "Sản phẩm mới xuất khẩu lần đầu hoặc không cố định"], hint: "Sản phẩm mới/không cố định phải nộp thêm Bảng kê tiêu chí xuất xứ, Khai báo xuất xứ nguyên liệu, Quy trình sản xuất." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_cap_co_04", label: "Đơn đề nghị cấp C/O (Mẫu số 04)", required: true, note: "1 bản chính, kê khai hoàn chỉnh và hợp lệ.", template: "mau-don/1.000694/file_don_de_nghi_cap_co_04__Mau-so-04.docx" },
        { id: "file_mau_co_aanz_pl5a", label: "Mẫu C/O mẫu AANZ đã kê khai hoàn chỉnh (Phụ lục V-A, Thông tư 31/2015/TT-BCT)", required: true, note: "1 bản chính.", template: "mau-don/1.000694/file_mau_co_aanz_pl5a__Phu-luc-V-A.doc" },
        { id: "file_to_khai_bo_sung_co_pl5b", label: "Mẫu Tờ khai bổ sung C/O (Phụ lục V-B, Thông tư 31/2015/TT-BCT)", required: false, template: "mau-don/1.000694/file_to_khai_bo_sung_co_pl5b__Phu-luc-V-B.doc", note: "Chỉ nộp nếu có thông tin bổ sung cho mẫu C/O AANZ." },
        { id: "file_hoa_don_thuong_mai", label: "Bản sao hóa đơn thương mại", required: true, note: "Có đóng dấu sao y bản chính của thương nhân." },
        { id: "file_to_khai_hai_quan", label: "Bản in tờ khai hải quan xuất khẩu", required: false, note: "Không cần nộp nếu hàng xuất khẩu không phải khai báo tờ khai hải quan theo quy định." },
        { id: "file_van_tai_don", label: "Bản sao vận tải đơn hoặc chứng từ vận tải tương đương", required: false, note: "Có đóng dấu sao y bản chính. Không cần nếu hình thức giao hàng không sử dụng vận tải đơn/chứng từ vận tải theo quy định hoặc thông lệ quốc tế." },
        { id: "file_bang_ke_tieu_chi_xuat_xu", label: "Bảng kê khai chi tiết hàng hóa xuất khẩu đạt tiêu chí xuất xứ ưu đãi (Thông tư 05/2018/TT-BCT)", required: false, note: "Bắt buộc nếu đề nghị cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm kể từ ngày nộp cho các lần đề nghị sau." },
        { id: "file_khai_bao_xuat_xu_nguyen_lieu", label: "Bản khai báo xuất xứ của nhà sản xuất/cung cấp nguyên liệu (Phụ lục X, Thông tư 05/2018/TT-BCT)", required: false, note: "Chỉ nộp nếu nguyên liệu có xuất xứ được dùng cho công đoạn sản xuất tiếp theo. Có giá trị 2 năm." },
        { id: "file_quy_trinh_san_xuat", label: "Bản sao Quy trình sản xuất hàng hóa", required: false, note: "Có đóng dấu sao y bản chính. Bắt buộc nếu cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm." },
        { id: "file_mau_chu_ky_01", label: "Đăng ký mẫu chữ ký người được ủy quyền ký đơn đề nghị và con dấu của thương nhân (Mẫu số 01)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/_shared/Mau-so-01-dang-ky-chu-ky.docx" },
        { id: "file_danh_muc_co_so_sx_02", label: "Danh mục các cơ sở sản xuất của thương nhân (Mẫu số 02)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/1.000694/file_danh_muc_co_so_sx_02__Mau-so-02.docx" },
        { id: "file_gcn_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu. Có thể bỏ qua nếu cơ quan tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_don_doi_noi_cap_co_03", label: "Đơn đề nghị thay đổi nơi cấp C/O (Mẫu số 03)", required: false, note: "Chỉ nộp nếu đề nghị thay đổi Tổ chức cấp C/O so với lần trước.", template: "mau-don/_shared/Mau-so-03-doi-noi-cap-CO.docx" },
      ],
    },

    "1.000686": {
      procedure: "Cấp Giấy chứng nhận xuất xứ hàng hoá (C/O) ưu đãi mẫu VJ",
      code: "1.000686",
      intro:
        "Kê khai theo Đơn đề nghị cấp C/O (Mẫu số 04, Nghị định 31/2018/NĐ-CP) và mẫu C/O VJ (Phụ lục 6, Thông tư 10/2009/TT-BCT). Khai báo và nộp hồ sơ qua eCoSys (www.ecosys.gov.vn) hoặc trực tiếp/bưu điện tại Tổ chức cấp C/O (Cục Xuất nhập khẩu/Ủy ban nhân dân cấp tỉnh). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "lan_de_nghi", label: "Lần đề nghị cấp C/O", type: "select", required: true, placeholder: "Chọn", options: ["Lần đầu tiên (kèm hồ sơ đăng ký thương nhân)", "Từ lần thứ hai trở đi"], hint: "Lần đầu phải nộp kèm hồ sơ đăng ký thương nhân (Mẫu 01, Mẫu 02, GCN ĐKKD) ở phần hồ sơ bên dưới." },
          ],
        },
        {
          title: "Lô hàng đề nghị cấp C/O",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "so_to_khai_hai_quan", label: "Số tờ khai hải quan xuất khẩu", type: "text", required: false, half: true, placeholder: "Bỏ trống nếu hàng không phải khai báo tờ khai hải quan" },
            { id: "tri_gia_lo_hang", label: "Trị giá lô hàng", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "loai_san_pham", label: "Loại sản phẩm", type: "select", required: true, half: true, placeholder: "Chọn loại sản phẩm", options: ["Sản phẩm cố định (đã từng được cấp C/O)", "Sản phẩm mới xuất khẩu lần đầu hoặc không cố định"], hint: "Sản phẩm mới/không cố định phải nộp thêm Bảng kê tiêu chí xuất xứ, Khai báo xuất xứ nguyên liệu, Quy trình sản xuất." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_cap_co_04", label: "Đơn đề nghị cấp C/O (Mẫu số 04)", required: true, note: "1 bản chính, kê khai hoàn chỉnh và hợp lệ.", template: "mau-don/1.000686/file_don_de_nghi_cap_co_04__Mau-so-04.docx" },
        { id: "file_mau_co_vj_pl6", label: "Mẫu C/O mẫu VJ đã kê khai hoàn chỉnh (Phụ lục 6, Thông tư 10/2009/TT-BCT)", required: true, note: "1 bản chính.", template: "mau-don/1.000686/file_mau_co_vj_pl6__Phu-luc-6.docx" },
        { id: "file_hoa_don_thuong_mai", label: "Bản sao hóa đơn thương mại", required: true, note: "Có đóng dấu sao y bản chính của thương nhân." },
        { id: "file_to_khai_hai_quan", label: "Bản in tờ khai hải quan xuất khẩu", required: false, note: "Không cần nộp nếu hàng xuất khẩu không phải khai báo tờ khai hải quan theo quy định." },
        { id: "file_van_tai_don", label: "Bản sao vận tải đơn hoặc chứng từ vận tải tương đương", required: false, note: "Có đóng dấu sao y bản chính. Không cần nếu hình thức giao hàng không sử dụng vận tải đơn/chứng từ vận tải theo quy định hoặc thông lệ quốc tế." },
        { id: "file_bang_ke_tieu_chi_xuat_xu", label: "Bảng kê khai chi tiết hàng hóa xuất khẩu đạt tiêu chí xuất xứ ưu đãi (Thông tư 05/2018/TT-BCT)", required: false, note: "Bắt buộc nếu đề nghị cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm kể từ ngày nộp cho các lần đề nghị sau." },
        { id: "file_khai_bao_xuat_xu_nguyen_lieu", label: "Bản khai báo xuất xứ của nhà sản xuất/cung cấp nguyên liệu (Phụ lục X, Thông tư 05/2018/TT-BCT)", required: false, note: "Chỉ nộp nếu nguyên liệu có xuất xứ được dùng cho công đoạn sản xuất tiếp theo. Có giá trị 2 năm." },
        { id: "file_quy_trinh_san_xuat", label: "Bản sao Quy trình sản xuất hàng hóa", required: false, note: "Có đóng dấu sao y bản chính. Bắt buộc nếu cấp C/O lần đầu hoặc cho sản phẩm mới/không cố định. Có giá trị 2 năm." },
        { id: "file_mau_chu_ky_01", label: "Đăng ký mẫu chữ ký người được ủy quyền ký đơn đề nghị và con dấu của thương nhân (Mẫu số 01)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/_shared/Mau-so-01-dang-ky-chu-ky.docx" },
        { id: "file_danh_muc_co_so_sx_02", label: "Danh mục các cơ sở sản xuất của thương nhân (Mẫu số 02)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu.", template: "mau-don/1.000686/file_danh_muc_co_so_sx_02__Mau-so-02.docx" },
        { id: "file_gcn_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Chỉ nộp khi đăng ký thương nhân lần đầu. Có thể bỏ qua nếu cơ quan tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_don_doi_noi_cap_co_03", label: "Đơn đề nghị thay đổi nơi cấp C/O (Mẫu số 03)", required: false, note: "Chỉ nộp nếu đề nghị thay đổi Tổ chức cấp C/O so với lần trước.", template: "mau-don/_shared/Mau-so-03-doi-noi-cap-CO.docx" },
      ],
    },

    "2.002184": {
      procedure: "Thủ tục khai bổ sung hồ sơ hải quan hàng hoá xuất khẩu, nhập khẩu",
      code: "2.002184",
      intro:
        "Người khai hải quan khai bổ sung các chỉ tiêu trên tờ khai hải quan gốc. Nộp qua hệ thống khai báo điện tử hải quan hoặc tại Chi cục Hải quan khu vực nếu khai tờ khai giấy. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người khai hải quan",
          fields: [
            { id: "ten_nguoi_khai", label: "Tên người khai hải quan / doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên tờ khai hải quan gốc" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Tờ khai hải quan và nội dung khai bổ sung",
          fields: [
            { id: "so_to_khai_goc", label: "Số tờ khai hải quan gốc", type: "text", required: true, half: true },
            { id: "ngay_dang_ky_to_khai", label: "Ngày đăng ký tờ khai", type: "date", required: true, half: true },
            { id: "hinh_thuc_khai_bao", label: "Hình thức khai báo", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Khai báo điện tử", "Khai báo tờ khai giấy"], hint: "Quyết định dùng Tờ khai điện tử (Mẫu 01/02/04/05) hay Văn bản đề nghị (Mẫu 03/KBS/GSQL) ở phần hồ sơ bên dưới." },
            { id: "truong_hop_khai_bo_sung", label: "Trường hợp khai bổ sung", type: "select", required: true, half: true, placeholder: "Chọn trường hợp", options: ["Gửi thiếu hàng (hàng chưa/đưa một phần ra khỏi khu giám sát hải quan)", "Gửi thừa hàng, nhầm hàng", "Mua bán nguyên lô/nguyên tàu có thỏa thuận dung sai số lượng"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "noi_dung_khai_bo_sung", label: "Nội dung khai bổ sung", type: "textarea", required: true, placeholder: "Mô tả chi tiết chỉ tiêu cần sửa đổi trên tờ khai: số lượng, trọng lượng, giá trị hàng hóa..." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_bo_sung", label: "Tờ khai điện tử (Mẫu 01/02/04/05 Phụ lục I TT 39/2018/TT-BTC) hoặc Văn bản đề nghị khai bổ sung (Mẫu 03/KBS/GSQL)", required: true, note: "1 bản chính (2 bản chính nếu khai tờ khai giấy)." },
        { id: "file_chung_tu_lien_quan", label: "Các chứng từ liên quan đến việc khai bổ sung", required: true, note: "Bản sao." },
        { id: "file_hoa_don_thuong_mai_sua_doi", label: "Hóa đơn thương mại ghi nhận việc sửa đổi thông tin hàng hóa và giá trị hàng hóa", required: false, note: "Trường hợp gửi thiếu hàng hoặc gửi thừa/nhầm hàng. Bản sao." },
        { id: "file_hop_dong_phu_luc_sua_doi", label: "Hợp đồng và Phụ lục hợp đồng ghi nhận việc sửa đổi thông tin hàng hóa, hoặc chứng từ khác có giá trị tương đương", required: false, note: "Bản sao." },
        { id: "file_van_don", label: "Vận đơn hoặc chứng từ vận tải tương đương", required: false, note: "Chỉ cần nếu khai bổ sung liên quan tiêu chí số lượng container, số lượng kiện hoặc trọng lượng hàng rời, và hàng chưa đưa ra khỏi khu vực giám sát hải quan. Bản sao." },
        { id: "file_chung_tu_thanh_toan", label: "Chứng từ thanh toán", required: false, note: "Nếu có." },
        { id: "file_van_ban_xac_nhan_nguoi_gui_hang", label: "Văn bản xác nhận gửi thiếu/thừa/nhầm hàng của người gửi hàng", required: false, note: "Trường hợp gửi thiếu hàng hoặc gửi thừa/nhầm hàng. Bản sao." },
        { id: "file_ket_qua_giam_dinh", label: "Kết quả giám định về số lượng hàng nhập khẩu thực tế của thương nhân kinh doanh dịch vụ giám định", required: false, note: "Trường hợp gửi thiếu hàng. Bản sao." },
        { id: "file_giay_phep_dieu_chinh", label: "Giấy phép đã điều chỉnh về số lượng, đối với hàng hóa phải có giấy phép", required: false, note: "Trường hợp gửi thừa/nhầm hàng, hoặc mua bán nguyên lô/nguyên tàu. Không cần nộp nếu cơ quan quản lý chuyên ngành gửi giấy phép điện tử qua Cổng thông tin một cửa quốc gia." },
        { id: "file_gcn_kiem_tra_chuyen_nganh", label: "Giấy chứng nhận kiểm tra chuyên ngành đã điều chỉnh về số lượng", required: false, note: "Trường hợp gửi thừa/nhầm hàng, nếu Giấy chứng nhận kiểm tra chuyên ngành có ghi số lượng." },
        { id: "file_phieu_nhap_xuat_kho", label: "Phiếu nhập kho (hàng nhập khẩu) hoặc Phiếu xuất kho (hàng xuất khẩu)", required: false, note: "Trường hợp mua bán nguyên lô/nguyên tàu có dung sai. Bản sao." },
        { id: "file_phieu_can_kiem_kien", label: "Phiếu cân hàng của cảng, Chứng từ kiểm kiện, Biên bản hiện trường hoặc Kết quả giám định số lượng/chủng loại", required: false, note: "Trường hợp mua bán nguyên lô/nguyên tàu, áp dụng với hàng rời, hàng xá. Bản sao." },
        { id: "file_bien_ban_quyet_toan", label: "Biên bản nhận hàng có xác nhận người bán, hoặc Bảng quyết toán có xác nhận người mua và người bán", required: false, note: "Trường hợp mua bán nguyên lô/nguyên tàu. Nếu Bảng quyết toán không đủ xác nhận hai bên thì phải có xác nhận của người khai hải quan. Bản sao." },
      ],
    },

    "1.006468": {
      procedure: "Thủ tục hải quan đối với hàng hoá kinh doanh tạm nhập-tái xuất",
      code: "1.006468",
      intro:
        "Thủ tục gồm 2 giai đoạn: khai báo, thông quan tờ khai hải quan nhập khẩu (tạm nhập), sau đó khai báo, thông quan tờ khai hải quan xuất khẩu (tái xuất). Kê khai theo các chỉ tiêu thông tin tại Phụ lục II, Thông tư 38/2015/TT-BTC. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người khai hải quan",
          fields: [
            { id: "ten_nguoi_khai", label: "Tên người khai hải quan (doanh nghiệp/tổ chức)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "co_giay_phep_dieu_kien", label: "Hàng hóa thuộc loại hình kinh doanh tạm nhập-tái xuất có điều kiện theo quy định của Chính phủ?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm Giấy chứng nhận mã số kinh doanh TNTX và/hoặc Giấy phép TNTX của Bộ Công Thương ở phần hồ sơ bên dưới." },
            { id: "so_giay_cn_ma_so_kd_tntx", label: "Số Giấy chứng nhận mã số kinh doanh tạm nhập tái xuất (Bộ Công Thương cấp)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Thông tin lô hàng tạm nhập",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true, half: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "so_luong_khoi_luong", label: "Số lượng / khối lượng", type: "text", required: true, half: true },
            { id: "tri_gia_hang_hoa", label: "Trị giá hàng hóa", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "nuoc_xuat_khau", label: "Nước xuất khẩu (bên bán)", type: "text", required: true, half: true },
            { id: "cua_khau_tam_nhap", label: "Cửa khẩu tạm nhập", type: "text", required: true, half: true },
            { id: "phuong_thuc_van_chuyen", label: "Phương thức vận chuyển", type: "select", required: true, half: true, placeholder: "Chọn phương thức", options: ["Đường biển", "Đường hàng không", "Đường bộ (cửa khẩu biên giới)", "Đường sắt", "Vận tải đa phương thức"], hint: "Quyết định việc có phải nộp vận tải đơn hay không." },
          ],
        },
        {
          title: "Kế hoạch tái xuất",
          fields: [
            { id: "thoi_han_tai_xuat_du_kien", label: "Ngày dự kiến tái xuất", type: "date", required: true, half: true },
            { id: "nuoc_tai_xuat_den", label: "Nước/vùng lãnh thổ tái xuất đến", type: "text", required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_hq_nhap_khau", label: "Tờ khai hàng hóa nhập khẩu (Phụ lục II, Thông tư 38/2015/TT-BTC hoặc mẫu HQ/2015/NK nếu khai giấy)", required: true, note: "1 bản chính (2 bản chính nếu khai trên tờ khai hải quan giấy)." },
        { id: "file_hoa_don_thuong_mai_nk", label: "Hóa đơn thương mại", required: false, note: "01 bản chụp. Không cần nộp nếu là doanh nghiệp ưu tiên, hàng gia công cho thương nhân nước ngoài khai giá tạm tính, hoặc hàng không có hóa đơn và người mua không phải thanh toán." },
        { id: "file_van_tai_don", label: "Vận tải đơn hoặc chứng từ vận tải khác có giá trị tương đương", required: false, note: "01 bản chụp. Không cần nếu nhập khẩu qua cửa khẩu biên giới đường bộ, mua bán giữa khu phi thuế quan và nội địa, hoặc hàng do người nhập cảnh mang theo đường hành lý." },
        { id: "file_giay_phep_nk", label: "Giấy phép nhập khẩu (hoặc Giấy phép nhập khẩu theo hạn ngạch thuế quan)", required: false, note: "01 bản chính nếu nhập một lần, hoặc 01 bản chụp kèm Phiếu theo dõi trừ lùi nếu nhập nhiều lần. Chỉ nộp nếu hàng hóa thuộc diện phải có giấy phép." },
        { id: "file_to_khai_tri_gia", label: "Tờ khai trị giá", required: false, note: "02 bản chính nếu khai trên tờ khai hải quan giấy. Chỉ áp dụng với hàng hóa thuộc diện phải khai tờ khai trị giá theo quy định." },
        { id: "file_chung_tu_xuat_xu", label: "Chứng từ chứng nhận xuất xứ hàng hóa (C/O hoặc Chứng từ tự chứng nhận xuất xứ)", required: false, note: "01 bản chính hoặc dữ liệu điện tử. Chỉ bắt buộc trong các trường hợp: hưởng ưu đãi thuế đặc biệt theo điều ước quốc tế, hàng thuộc diện cảnh báo an toàn/sức khỏe/môi trường, hàng đang áp dụng thuế chống bán phá giá/chống trợ cấp/tự vệ/hạn ngạch thuế quan, hoặc theo chế độ quản lý nhập khẩu riêng." },
        { id: "file_hop_dong_mua_ban", label: "Hợp đồng mua bán hàng hóa nhập khẩu", required: false, note: "01 bản chụp." },
        { id: "file_giay_thong_bao_kiem_tra_cn", label: "Giấy thông báo miễn kiểm tra hoặc kết quả kiểm tra chuyên ngành (khâu tạm nhập)", required: false, note: "01 bản chính. Không cần nộp nếu áp dụng cơ chế một cửa quốc gia và cơ quan chuyên ngành đã gửi điện tử." },
        { id: "file_gcn_ma_so_kd_tntx", label: "Giấy chứng nhận mã số kinh doanh tạm nhập tái xuất (Bộ Công Thương cấp)", required: false, note: "01 bản chụp. Chỉ nộp nếu hàng hóa thuộc loại hình kinh doanh tạm nhập-tái xuất có điều kiện." },
        { id: "file_giay_phep_tntx", label: "Giấy phép tạm nhập, tái xuất (Bộ Công Thương cấp)", required: false, note: "01 bản chính. Chỉ nộp đối với mặt hàng theo quy định phải được Bộ Công Thương cấp phép." },
        { id: "file_to_khai_hq_xuat_khau", label: "Tờ khai hàng hóa xuất khẩu — khâu tái xuất (Phụ lục II, Thông tư 38/2015/TT-BTC hoặc mẫu HQ/2015/XK nếu khai giấy)", required: true, note: "1 bản chính (2 bản chính nếu khai trên tờ khai hải quan giấy)." },
        { id: "file_giay_phep_xk", label: "Giấy phép xuất khẩu — khâu tái xuất", required: false, note: "01 bản chính nếu xuất một lần, hoặc 01 bản chụp kèm Phiếu theo dõi trừ lùi nếu xuất nhiều lần. Chỉ nộp nếu hàng hóa thuộc diện phải có giấy phép xuất khẩu." },
        { id: "file_giay_thong_bao_kiem_tra_cn_xk", label: "Giấy thông báo miễn kiểm tra hoặc kết quả kiểm tra chuyên ngành (khâu tái xuất)", required: false, note: "01 bản chính. Không cần nộp nếu áp dụng cơ chế một cửa quốc gia và cơ quan chuyên ngành đã gửi điện tử." },
      ],
    },

    "1.006442": {
      procedure: "Thủ tục hải quan đối với hàng hoá đưa vào, đưa ra khu thương mại tự do, khu phi thuế quan",
      code: "1.006442",
      intro:
        "Khai trên tờ khai hàng hóa nhập khẩu tại Chi cục Hải quan quản lý khu phi thuế quan, khai thuộc đối tượng không chịu thuế (trừ mặt hàng không được hưởng ưu đãi thuế nhập khẩu). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người khai hải quan",
          fields: [
            { id: "ten_nguoi_khai", label: "Tên người khai hải quan / doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên các chứng từ nhập khẩu" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Lô hàng đưa vào khu phi thuế quan",
          fields: [
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "tri_gia_hang_hoa", label: "Trị giá hàng hóa", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "hinh_thuc_khai_bao", label: "Hình thức khai báo", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Khai tờ khai điện tử", "Khai tờ khai hải quan giấy"], hint: "Khai giấy phải nộp 02 bản chính theo mẫu HQ/2015/NK." },
            { id: "phuong_thuc_van_chuyen", label: "Phương thức vận chuyển", type: "select", required: true, half: true, placeholder: "Chọn phương thức", options: ["Đường biển", "Đường hàng không", "Đường sắt", "Vận tải đa phương thức", "Đường bộ qua cửa khẩu biên giới", "Khác (hành lý người nhập cảnh, mua bán giữa khu phi thuế quan và nội địa...)"], hint: "Quyết định có cần nộp Vận tải đơn hay không ở phần hồ sơ bên dưới." },
            { id: "nguoi_mua_phai_thanh_toan", label: "Người mua có phải thanh toán cho người bán?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm hóa đơn thương mại." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_hang_hoa_nk", label: "Tờ khai hàng hóa nhập khẩu (theo chỉ tiêu Phụ lục II TT 38/2015/TT-BTC, hoặc 02 bản chính mẫu HQ/2015/NK nếu khai tờ khai giấy)", required: true, note: "1 bản chính (2 bản chính nếu khai giấy)." },
        { id: "file_hoa_don_thuong_mai", label: "Hóa đơn thương mại", required: false, note: "Chỉ nộp nếu người mua phải thanh toán cho người bán. 1 bản chụp." },
        { id: "file_giay_phep_nhap_khau", label: "Giấy phép nhập khẩu hoặc Giấy phép nhập khẩu theo hạn ngạch thuế quan", required: false, note: "Đối với hàng hóa phải có giấy phép nhập khẩu. Không cần nộp nếu cơ quan quản lý chuyên ngành gửi giấy phép điện tử qua Cổng thông tin một cửa quốc gia." },
        { id: "file_giay_thong_bao_kiem_tra_chuyen_nganh", label: "Giấy thông báo miễn kiểm tra hoặc Giấy thông báo kết quả kiểm tra chuyên ngành", required: false, note: "Theo quy định của pháp luật chuyên ngành áp dụng cho hàng hóa. Không cần nộp nếu gửi điện tử qua Cổng một cửa quốc gia." },
        { id: "file_chung_nhan_xuat_xu", label: "Chứng từ chứng nhận xuất xứ hàng hóa (Giấy chứng nhận xuất xứ hoặc Chứng từ tự chứng nhận xuất xứ)", required: false, note: "Nếu đề nghị áp dụng ưu đãi thuế theo xuất xứ hàng hóa." },
        { id: "file_to_khai_tri_gia", label: "Tờ khai trị giá", required: false, note: "Các trường hợp phải khai theo Thông tư của Bộ Tài chính quy định xác định trị giá hải quan. 2 bản chính nếu khai giấy." },
        { id: "file_van_tai_don", label: "Vận tải đơn hoặc chứng từ vận tải khác có giá trị tương đương", required: false, note: "Áp dụng với hàng vận chuyển đường biển/hàng không/đường sắt/đa phương thức — trừ hàng qua cửa khẩu biên giới đường bộ, mua bán giữa khu phi thuế quan và nội địa, hoặc hành lý người nhập cảnh. 1 bản chụp." },
      ],
    },

    "1.006440": {
      procedure: "Thủ tục hải quan đối với hàng hóa nhập khẩu; nguyên liệu, vật tư gia công/sản xuất xuất khẩu; sản phẩm đặt gia công ở nước ngoài",
      code: "1.006440",
      intro:
        "Khai báo hải quan, xuất trình hồ sơ (khi phải kiểm tra hồ sơ) và thực tế hàng hóa (khi phải kiểm tra thực tế) để cơ quan hải quan thông quan. Áp dụng chung cho nhập khẩu hàng hóa thông thường, nguyên liệu/vật tư gia công, nguyên liệu/vật tư sản xuất xuất khẩu (SXXK), và sản phẩm đặt gia công ở nước ngoài. Kê khai theo Tờ khai hải quan Mẫu số 01, Phụ lục II Thông tư 38/2015/TT-BTC (sửa đổi tại Thông tư 39/2018/TT-BTC). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người khai hải quan",
          fields: [
            { id: "ten_nguoi_khai", label: "Tên người khai hải quan (doanh nghiệp/tổ chức)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại hình và thông tin lô hàng nhập khẩu",
          fields: [
            { id: "loai_hinh_nhap_khau", label: "Loại hình nhập khẩu", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Nhập khẩu hàng hóa thông thường", "Nguyên liệu, vật tư do bên nhận gia công tự cung ứng cho hợp đồng gia công", "Nguyên liệu, vật tư để thực hiện hợp đồng gia công cho thương nhân nước ngoài", "Nguyên liệu, vật tư để sản xuất hàng hóa xuất khẩu (SXXK)", "Sản phẩm đặt gia công ở nước ngoài"], hint: "Hàng gia công cho thương nhân nước ngoài được miễn nộp hóa đơn thương mại." },
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true, half: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "so_luong_khoi_luong", label: "Số lượng / khối lượng", type: "text", required: true, half: true },
            { id: "tri_gia_hang_hoa", label: "Trị giá hàng hóa", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "nuoc_xuat_khau", label: "Nước xuất khẩu (bên bán)", type: "text", required: true, half: true },
            { id: "phuong_thuc_van_chuyen", label: "Phương thức vận chuyển", type: "select", required: true, half: true, placeholder: "Chọn phương thức", options: ["Đường biển", "Đường hàng không", "Đường bộ (cửa khẩu biên giới)", "Đường sắt", "Vận tải đa phương thức"], hint: "Quyết định việc có phải nộp vận tải đơn hay không." },
            { id: "la_lo_hang_dau_tien", label: "Là lô hàng nhập khẩu đầu tiên theo hợp đồng/dự án?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Một số chứng từ (điều kiện đầu tư, giấy chứng nhận kiểm tra chuyên ngành dùng nhiều lần) chỉ cần nộp một lần cho lô hàng đầu tiên." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_hq_nk", label: "Tờ khai hải quan hàng hóa nhập khẩu (Mẫu số 01, Phụ lục II, Thông tư 38/2015/TT-BTC sửa đổi tại Thông tư 39/2018/TT-BTC)", required: true, note: "1 bản chính (2 bản chính theo mẫu HQ/2015/NK nếu khai trên tờ khai hải quan giấy)." },
        { id: "file_hoa_don_thuong_mai", label: "Hóa đơn thương mại hoặc chứng từ có giá trị tương đương", required: false, note: "01 bản chụp. Không cần nộp nếu hàng nhập khẩu để thực hiện hợp đồng gia công cho thương nhân nước ngoài, hoặc hàng không có hóa đơn và người mua không phải thanh toán cho người bán." },
        { id: "file_van_tai_don", label: "Vận đơn hoặc chứng từ vận tải khác có giá trị tương đương", required: false, note: "01 bản chụp. Không cần nếu nhập khẩu qua cửa khẩu biên giới đường bộ, mua bán giữa khu phi thuế quan và nội địa, hoặc hàng do người nhập cảnh mang theo đường hành lý. Hàng phục vụ thăm dò, khai thác dầu khí vận chuyển trên tàu dịch vụ nộp bản khai hàng hóa (cargo manifest) thay thế." },
        { id: "file_to_khai_tri_gia", label: "Tờ khai trị giá", required: false, note: "02 bản chính nếu khai trên tờ khai hải quan giấy. Chỉ áp dụng với hàng hóa thuộc diện phải khai tờ khai trị giá theo Thông tư 39/2015/TT-BTC." },
        { id: "file_chung_tu_xuat_xu", label: "Chứng từ chứng nhận xuất xứ hàng hóa", required: false, note: "1 bản chính, theo quy định về xác định xuất xứ hàng hóa xuất khẩu, nhập khẩu." },
        { id: "file_giay_phep_nk", label: "Giấy phép nhập khẩu, văn bản cho phép nhập khẩu, hoặc Giấy phép/văn bản giao quyền sử dụng hạn ngạch thuế quan nhập khẩu", required: false, note: "01 bản chính nếu nhập một lần, hoặc 01 bản chính khi nhập lần đầu (áp dụng cho các lần sau) nếu nhập nhiều lần. Chỉ nộp nếu hàng hóa thuộc diện phải có giấy phép." },
        { id: "file_gcn_kiem_tra_chuyen_nganh", label: "Giấy chứng nhận kiểm tra chuyên ngành", required: false, note: "1 bản chính (hoặc bản chụp nếu pháp luật chuyên ngành cho phép). Nếu được sử dụng nhiều lần trong thời hạn hiệu lực thì chỉ nộp 01 lần cho lô hàng đầu tiên." },
        { id: "file_chung_tu_dieu_kien_dau_tu", label: "Chứng từ chứng minh tổ chức, cá nhân đủ điều kiện nhập khẩu hàng hóa theo pháp luật về đầu tư", required: false, note: "01 bản chụp, chỉ nộp khi làm thủ tục nhập khẩu lô hàng đầu tiên." },
        { id: "file_hop_dong_uy_thac", label: "Hợp đồng ủy thác nhập khẩu", required: false, note: "01 bản chụp. Chỉ nộp khi ủy thác nhập khẩu mặt hàng phải có giấy phép, chứng nhận kiểm tra chuyên ngành, hoặc chứng từ đủ điều kiện nhập khẩu mà người nhận ủy thác sử dụng giấy phép/chứng từ của người giao ủy thác." },
        { id: "file_danh_muc_may_moc_thiet_bi", label: "Danh mục máy móc, thiết bị", required: false, note: "Chỉ nộp khi phân loại máy liên hợp/tổ hợp máy thuộc Chương 84, 85, 90 hoặc phân loại máy móc, thiết bị ở dạng chưa lắp ráp/tháo rời. 01 bản chụp, xuất trình bản chính để đối chiếu; kèm Phiếu theo dõi trừ lùi nếu nhập khẩu nhiều lần." },
        { id: "file_bang_ke_lam_san", label: "Bảng kê lâm sản", required: false, note: "Chỉ nộp đối với gỗ nguyên liệu nhập khẩu theo quy định của Bộ Nông nghiệp và Phát triển nông thôn. Bản sao." },
        { id: "file_hop_dong_ban_hang_gtgt_5", label: "Hợp đồng bán hàng cho trường học, viện nghiên cứu hoặc hợp đồng cung cấp hàng hóa/dịch vụ đối với thiết bị, dụng cụ chuyên dùng cho giảng dạy, nghiên cứu, thí nghiệm khoa học", required: false, note: "Chỉ nộp nếu đề nghị áp dụng thuế suất thuế GTGT 5% theo Luật Thuế giá trị gia tăng. 01 bản chụp." },
      ],
    },

    "1.006429": {
      procedure: "Thủ tục hải quan đối với hàng hóa xuất khẩu; phế liệu, phế phẩm được phép xuất khẩu; sản phẩm làm từ nguyên liệu nhập khẩu; phế liệu, phế phẩm của doanh nghiệp chế xuất bán vào nội địa; sản phẩm gia công",
      code: "1.006429",
      intro:
        "Khai trên tờ khai hải quan theo Mẫu số 02 Phụ lục II Thông tư 38/2015/TT-BTC (sửa đổi tại Thông tư 39/2018/TT-BTC), xuất trình hồ sơ/hàng hóa cho Chi cục Hải quan quản lý khi được yêu cầu kiểm tra. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người khai hải quan",
          fields: [
            { id: "ten_nguoi_khai", label: "Tên người khai hải quan / doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên các chứng từ xuất khẩu" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Lô hàng xuất khẩu",
          fields: [
            { id: "loai_hinh_xuat_khau", label: "Loại hình xuất khẩu", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Hàng hóa xuất khẩu thông thường", "Phế liệu, phế phẩm được phép xuất khẩu ra nước ngoài", "Sản phẩm xuất khẩu làm từ nguyên liệu nhập khẩu", "Phế liệu, phế phẩm của doanh nghiệp chế xuất bán vào thị trường nội địa", "Sản phẩm gia công xuất khẩu"] },
            { id: "ten_hang_hoa", label: "Tên hàng hóa", type: "text", required: true, half: true },
            { id: "ma_hs", label: "Mã HS hàng hóa", type: "text", required: true, half: true },
            { id: "tri_gia_hang_hoa", label: "Trị giá hàng hóa", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "hinh_thuc_khai_bao", label: "Hình thức khai báo", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Khai tờ khai điện tử", "Khai tờ khai hải quan giấy"], hint: "Khai giấy phải nộp 02 bản chính theo mẫu HQ/2015/XK." },
            { id: "co_uy_thac_xuat_khau", label: "Có ủy thác xuất khẩu?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Chỉ áp dụng khi ủy thác xuất khẩu hàng thuộc diện phải có giấy phép/GCN kiểm tra chuyên ngành/chứng từ đủ điều kiện xuất khẩu." },
            { id: "nguoi_mua_phai_thanh_toan", label: "Người mua có phải thanh toán cho người bán?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm hóa đơn thương mại." },
            { id: "la_go_nguyen_lieu_xk", label: "Hàng hóa là gỗ nguyên liệu xuất khẩu?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm Bảng kê lâm sản theo quy định của Bộ Nông nghiệp và Phát triển nông thôn." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_hq_xuat_khau", label: "Tờ khai hải quan (Mẫu số 02 Phụ lục II TT 38/2015/TT-BTC, sửa đổi TT 39/2018/TT-BTC, hoặc 02 bản chính mẫu HQ/2015/XK nếu khai giấy)", required: true, note: "1 bản chính (2 bản chính nếu khai giấy)." },
        { id: "file_giay_phep_xuat_khau", label: "Giấy phép xuất khẩu hoặc văn bản cho phép xuất khẩu của cơ quan có thẩm quyền", required: false, note: "Đối với hàng hóa xuất khẩu thuộc diện quản lý theo giấy phép. 1 bản chính (nếu xuất nhiều lần, chỉ nộp bản chính khi xuất lần đầu)." },
        { id: "file_hop_dong_uy_thac", label: "Hợp đồng ủy thác xuất khẩu", required: false, note: "Chỉ nộp nếu ủy thác xuất khẩu hàng hóa thuộc diện phải có giấy phép, GCN kiểm tra chuyên ngành, hoặc chứng từ đủ điều kiện xuất khẩu. 1 bản chụp." },
        { id: "file_giay_cn_kiem_tra_chuyen_nganh", label: "Giấy thông báo miễn kiểm tra hoặc Giấy chứng nhận kiểm tra chuyên ngành", required: false, note: "1 bản chính (hoặc bản chụp nếu pháp luật chuyên ngành cho phép). Dùng nhiều lần thì chỉ nộp 1 lần cho lô hàng đầu tiên." },
        { id: "file_chung_tu_du_dieu_kien_xk", label: "Chứng từ chứng minh đủ điều kiện xuất khẩu hàng hóa theo pháp luật về đầu tư", required: false, note: "Nộp 1 lần khi làm thủ tục xuất khẩu lô hàng đầu tiên. 1 bản chụp." },
        { id: "file_hoa_don_thuong_mai", label: "Hóa đơn thương mại hoặc chứng từ có giá trị tương đương", required: false, note: "Chỉ nộp nếu người mua phải thanh toán cho người bán. 1 bản chụp." },
        { id: "file_bang_ke_lam_san", label: "Bảng kê lâm sản", required: false, note: "Chỉ nộp đối với gỗ nguyên liệu xuất khẩu, theo quy định của Bộ Nông nghiệp và Phát triển nông thôn." },
      ],
    },

    "2.000131": {
      procedure: "Đăng ký tổ chức Hội chợ, Triển lãm thương mại tại Việt Nam",
      code: "2.000131",
      intro:
        "Gửi hồ sơ đến Sở Công Thương tỉnh, thành phố nơi tổ chức, sớm nhất 365 ngày và chậm nhất 30 ngày trước ngày khai mạc. Kê khai theo Mẫu số 11 ĐP. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân, tổ chức đăng ký",
          fields: [
            { id: "ten_to_chuc", label: "Tên thương nhân/tổ chức đăng ký", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin hội chợ, triển lãm thương mại",
          fields: [
            { id: "ten_hoi_cho_trien_lam", label: "Tên hội chợ, triển lãm thương mại", type: "text", required: true },
            { id: "muc_dich_quy_mo", label: "Mục đích, quy mô tổ chức", type: "text", required: true },
            { id: "dia_diem_to_chuc", label: "Địa điểm tổ chức", type: "text", required: true },
            { id: "ngay_khai_mac", label: "Ngày khai mạc", type: "date", required: true, half: true, hint: "Phải nộp hồ sơ sớm nhất 365 ngày và chậm nhất 30 ngày trước ngày này." },
            { id: "ngay_be_mac", label: "Ngày bế mạc", type: "date", required: true, half: true },
            { id: "nganh_hang_trung_bay", label: "Ngành hàng, mặt hàng trưng bày, giới thiệu", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_dang_ky_to_chuc", label: "Đăng ký tổ chức hội chợ, triển lãm thương mại (Mẫu số 11 ĐP)", required: true, note: "1 bản chính.", template: "mau-don/2.000131/file_dang_ky_to_chuc__Mau-so-11-DP.docx" },
      ],
    },

    "2.000033": {
      procedure: "Thông báo hoạt động khuyến mại",
      code: "2.000033",
      intro:
        "Kê khai theo Thông báo thực hiện khuyến mại (Mẫu số 01 ĐP, Nghị định 81/2018/NĐ-CP). Gửi Sở Công Thương nơi tổ chức khuyến mại tối thiểu 03 ngày làm việc trước khi thực hiện. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Chương trình khuyến mại",
          fields: [
            { id: "ten_chuong_trinh", label: "Tên chương trình khuyến mại", type: "text", required: true },
            { id: "hinh_thuc_khuyen_mai", label: "Hình thức khuyến mại", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Đưa hàng mẫu, cung ứng dịch vụ mẫu để khách hàng dùng thử", "Tặng hàng hóa, cung ứng dịch vụ không thu tiền", "Bán hàng, cung ứng dịch vụ với giá thấp hơn giá bán trước đó (giảm giá)", "Bán hàng, cung ứng dịch vụ có kèm phiếu mua hàng, phiếu sử dụng dịch vụ", "Bán hàng, cung ứng dịch vụ có kèm phiếu dự thi", "Chương trình khách hàng thường xuyên", "Chương trình khuyến mại mang tính may rủi", "Hình thức khác theo Điều 12 Nghị định 81/2018/NĐ-CP"] },
            { id: "dia_ban_thuc_hien", label: "Địa bàn thực hiện khuyến mại", type: "text", required: true, half: true, placeholder: "Tỉnh/thành phố nơi tổ chức chương trình" },
            { id: "thoi_gian_bat_dau", label: "Thời gian bắt đầu", type: "date", required: true, half: true, hint: "Phải gửi thông báo tối thiểu 03 ngày làm việc trước ngày này." },
            { id: "thoi_gian_ket_thuc", label: "Thời gian kết thúc", type: "date", required: true, half: true },
            { id: "noi_dung_chi_tiet", label: "Nội dung chi tiết chương trình khuyến mại", type: "textarea", required: true, placeholder: "Hàng hóa, dịch vụ khuyến mại; cơ cấu giải thưởng; điều kiện, thể lệ tham gia..." },
          ],
        },
      ],
      uploads: [
        { id: "file_thong_bao_khuyen_mai", label: "Thông báo thực hiện khuyến mại (Mẫu số 01 ĐP)", required: true, note: "1 bản chính, theo Nghị định 81/2018/NĐ-CP.", template: "mau-don/2.000033/file_thong_bao_khuyen_mai__Mau-so-01-DP.docx" },
      ],
    },

    "2.000262": {
      procedure: "Thông báo tập trung kinh tế",
      code: "2.000262",
      intro:
        "Nộp trước khi thực hiện tập trung kinh tế nếu thuộc ngưỡng thông báo (tổng tài sản/doanh thu ≥ 6.000 tỷ đồng, giá trị giao dịch ≥ 2.000 tỷ đồng, hoặc thị phần kết hợp ≥ 20% trên thị trường liên quan — ngưỡng cao hơn với tổ chức tín dụng/bảo hiểm/chứng khoán). Nộp tại Văn phòng Ủy ban Cạnh tranh Quốc gia, trực tiếp/bưu chính/trực tuyến qua Cổng dịch vụ công quốc gia. Giấy tờ, tài liệu của nước ngoài phải được hợp pháp hóa lãnh sự. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp nộp thông báo",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp nộp thông báo", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin việc tập trung kinh tế",
          fields: [
            { id: "danh_sach_doanh_nghiep_tgtp", label: "Danh sách các doanh nghiệp tham gia tập trung kinh tế", type: "textarea", required: true, placeholder: "Tên doanh nghiệp, mã số doanh nghiệp — mỗi doanh nghiệp một dòng" },
            { id: "hinh_thuc_tap_trung_kinh_te", label: "Hình thức tập trung kinh tế", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Sáp nhập doanh nghiệp", "Hợp nhất doanh nghiệp", "Mua lại doanh nghiệp", "Liên doanh giữa các doanh nghiệp", "Hình thức tập trung kinh tế khác theo quy định của pháp luật"] },
            { id: "linh_vuc_du_dinh_ttkt", label: "Lĩnh vực dự định tập trung kinh tế", type: "text", required: true, half: true },
            { id: "gia_tri_giao_dich", label: "Giá trị giao dịch của tập trung kinh tế", type: "text", required: true, half: true, placeholder: "Ghi rõ số tiền và đơn vị tiền tệ" },
            { id: "thi_phan_ket_hop", label: "Thị phần kết hợp trên thị trường liên quan (%)", type: "number", min: 0, required: false, half: true },
            { id: "thuc_hien_ngoai_lanh_tho_vn", label: "Tập trung kinh tế được thực hiện ngoài lãnh thổ Việt Nam?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Áp dụng ngưỡng thông báo riêng theo quy định đối với tập trung kinh tế thực hiện ngoài lãnh thổ Việt Nam." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_thong_bao", label: "Đơn thông báo tập trung kinh tế (theo mẫu do Ủy ban Cạnh tranh Quốc gia ban hành)", required: true, note: "1 bản chính.", template: "mau-don/2.000262/file_don_thong_bao__Mau-TTKT.docx" },
        { id: "file_thong_tin_thi_phan", label: "Thông tin về thị phần trong lĩnh vực dự định tập trung kinh tế của từng doanh nghiệp tham gia", required: true, note: "1 bản chính, trong 02 năm liên tiếp liền kề trước năm thông báo." },
        { id: "file_danh_sach_cong_ty_lien_ket", label: "Danh sách các công ty mẹ, công ty con, công ty thành viên, chi nhánh, văn phòng đại diện và đơn vị phụ thuộc khác của từng doanh nghiệp tham gia", required: false, note: "Nếu có. 1 bản chính." },
        { id: "file_gcn_dkkd", label: "Bản sao Giấy chứng nhận đăng ký doanh nghiệp hoặc văn bản tương đương của từng doanh nghiệp tham gia", required: true, note: "Bản sao hợp lệ." },
        { id: "file_bao_cao_tai_chinh", label: "Báo cáo tài chính của từng doanh nghiệp tham gia", required: true, note: "1 bản chính, 02 năm liên tiếp liền kề trước năm thông báo (hoặc từ thời điểm thành lập nếu doanh nghiệp mới), có xác nhận của tổ chức kiểm toán theo quy định." },
        { id: "file_du_thao_thoa_thuan", label: "Dự thảo nội dung thỏa thuận tập trung kinh tế hoặc dự thảo hợp đồng, biên bản ghi nhớ", required: true, note: "1 bản chính." },
        { id: "file_bao_cao_danh_gia_tac_dong", label: "Báo cáo đánh giá tác động tích cực và các biện pháp tăng cường tác động tích cực của việc tập trung kinh tế", required: true, note: "1 bản chính." },
        { id: "file_phuong_an_khac_phuc", label: "Phương án khắc phục khả năng gây tác động hạn chế cạnh tranh của việc tập trung kinh tế", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_hang_hoa_dich_vu", label: "Danh sách các loại hàng hóa, dịch vụ mà từng doanh nghiệp tham gia đang kinh doanh", required: true, note: "1 bản chính." },
      ],
    },

    "1.000887": {
      procedure: "Cấp Giấy chứng nhận đăng ký hoạt động bán hàng đa cấp",
      code: "1.000887",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy chứng nhận đăng ký hoạt động bán hàng đa cấp (Mẫu số 01, Phụ lục I Nghị định 137/2026/NĐ-CP). Nộp tại Ủy ban Cạnh tranh Quốc gia — Bộ Công Thương, trực tiếp/bưu chính hoặc qua Cổng dịch vụ công Quốc gia. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Điều kiện đăng ký hoạt động bán hàng đa cấp",
          fields: [
            { id: "da_tung_bi_thu_hoi_gcn", label: "Doanh nghiệp hoặc thành viên/cổ đông/người quản lý đã từng bị thu hồi Giấy chứng nhận đăng ký hoạt động bán hàng đa cấp?", type: "select", required: true, placeholder: "Chọn", options: ["Chưa từng", "Đã từng"], hint: "Điều kiện bắt buộc: đây phải là “Chưa từng” theo Nghị định 137/2026/NĐ-CP." },
            { id: "ngan_hang_ky_quy", label: "Tên ngân hàng thương mại/chi nhánh ngân hàng nước ngoài nơi ký quỹ", type: "text", required: true, half: true },
            { id: "so_tien_ky_quy", label: "Số tiền ký quỹ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "co_nha_dau_tu_nuoc_ngoai", label: "Doanh nghiệp có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài là chủ sở hữu, thành viên hoặc cổ đông?", type: "select", required: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp thêm 2 giấy tờ về điều kiện nhà đầu tư nước ngoài ở phần hồ sơ bên dưới." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_01", label: "Đơn đề nghị cấp Giấy chứng nhận đăng ký hoạt động bán hàng đa cấp (Mẫu số 01, Phụ lục I)", required: true, note: "1 bản chính.", template: "mau-don/1.000887/file_don_de_nghi_01__Don-dky-ban-hang-da-cap.docx" },
        { id: "file_dieu_le_doanh_nghiep", label: "Điều lệ doanh nghiệp", required: true, note: "1 bản sao." },
        { id: "file_danh_sach_chu_the", label: "Danh sách chủ sở hữu/thành viên/cổ đông/người đại diện/người quản lý kèm giấy tờ định danh", required: true, note: "1 bản chính. Kèm CCCD/hộ chiếu/giấy tờ pháp lý tương ứng theo từng loại chủ thể." },
        { id: "file_tai_lieu_ban_hang_da_cap", label: "Bộ tài liệu bán hàng đa cấp: mẫu hợp đồng tham gia, kế hoạch trả thưởng, chương trình đào tạo cơ bản, quy tắc hoạt động", required: true, note: "1 bản chính." },
        { id: "file_danh_muc_hang_hoa", label: "Danh mục hàng hóa kinh doanh theo phương thức đa cấp (tên, chủng loại, xuất xứ, quy cách đóng gói, giá bán, điểm thưởng quy đổi)", required: true, note: "1 bản chính." },
        { id: "file_van_ban_xac_nhan_ky_quy", label: "Văn bản xác nhận ký quỹ", required: true, note: "1 bản sao." },
        { id: "file_giai_trinh_ky_thuat_cntt", label: "Tài liệu giải trình kỹ thuật hệ thống công nghệ thông tin quản lý mạng lưới người tham gia bán hàng đa cấp", required: true, note: "1 bản chính, gồm địa chỉ IP/địa điểm máy chủ, cơ chế vận hành hệ thống theo Điều 44 Nghị định 137/2026/NĐ-CP." },
        { id: "file_chung_minh_trang_ttdt", label: "Tài liệu chứng minh doanh nghiệp có trang thông tin điện tử đáp ứng quy định", required: true, note: "1 bản chính, theo Điều 45 Nghị định 137/2026/NĐ-CP." },
        { id: "file_chung_minh_dieu_kien_dtnn", label: "Tài liệu chứng minh đáp ứng điều kiện về nhà đầu tư nước ngoài (điểm e khoản 1 Điều 8 NĐ 137/2026/NĐ-CP)", required: false, note: "Chỉ nộp nếu doanh nghiệp có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài là chủ sở hữu, thành viên hoặc cổ đông — chứng minh tối thiểu 3 năm hoạt động kinh doanh đa cấp liên tục ở nước ngoài." },
        { id: "file_giay_phep_kd_ban_le", label: "Giấy phép kinh doanh có nội dung cấp phép quyền phân phối bán lẻ theo phương thức đa cấp", required: false, note: "Chỉ nộp nếu doanh nghiệp có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài là chủ sở hữu, thành viên hoặc cổ đông. Bản sao." },
      ],
    },

    "2.001624": {
      procedure: "Cấp Giấy phép bán buôn rượu trên địa bàn tỉnh, thành phố trực thuộc trung ương",
      code: "2.001624",
      intro:
        "Kê khai theo Đơn đề nghị cấp Giấy phép bán buôn rượu (Mẫu số 01, Nghị định 17/2020/NĐ-CP — cùng mẫu dùng cho giấy phép sản xuất rượu công nghiệp). Nộp tại Sở Công Thương nơi doanh nghiệp đặt trụ sở chính. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hệ thống bán buôn và nhà cung cấp rượu",
          fields: [
            { id: "loai_he_thong_ban_buon", label: "Loại tài liệu chứng minh hệ thống bán buôn", type: "select", required: true, placeholder: "Chọn loại", options: ["Hợp đồng/thư xác nhận/cam kết với thương nhân bán lẻ rượu", "Chi nhánh hoặc địa điểm kinh doanh của chính doanh nghiệp"], hint: "Quyết định giấy tờ (3) cần nộp ở phần hồ sơ bên dưới. Cần ít nhất 01 thương nhân bán lẻ rượu trên địa bàn đặt trụ sở, trừ khi có chi nhánh/địa điểm kinh doanh riêng." },
            { id: "ten_nha_cung_cap_ruou", label: "Tên nhà cung cấp rượu (thương nhân sản xuất/phân phối/bán buôn khác)", type: "text", required: true },
            { id: "chung_loai_ruou_kinh_doanh", label: "Chủng loại rượu dự kiến kinh doanh", type: "text", required: true, half: true, placeholder: "Rượu trắng, rượu vang, rượu mùi..." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép bán buôn rượu (Mẫu số 01)", required: true, note: "1 bản chính, theo Nghị định 17/2020/NĐ-CP.", template: "mau-don/_shared/Mau-so-01-ruou-ND17-2020.docx" },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Có thể bỏ qua nếu Sở Công Thương tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_tai_lieu_he_thong_ban_buon", label: "Tài liệu về hệ thống bán buôn rượu", required: true, note: "Hợp đồng nguyên tắc/thư xác nhận/cam kết tham gia hệ thống kèm Giấy phép bán lẻ rượu của thương nhân bán lẻ tham gia; hoặc GCN đăng ký hoạt động chi nhánh/địa điểm kinh doanh của chính doanh nghiệp để kinh doanh rượu." },
        { id: "file_van_ban_gioi_thieu_nha_cung_cap", label: "Văn bản giới thiệu hoặc hợp đồng nguyên tắc của nhà cung cấp rượu", required: true, note: "Bản sao, ghi rõ loại rượu dự kiến kinh doanh phù hợp với hoạt động của nhà cung cấp." },
        { id: "file_giay_phep_nha_cung_cap", label: "Giấy phép sản xuất/phân phối/bán buôn rượu của nhà cung cấp", required: true, note: "Bản sao." },
      ],
    },

    "2.000633": {
      procedure: "Cấp Giấy phép sản xuất rượu thủ công nhằm mục đích kinh doanh",
      code: "2.000633",
      intro:
        "Nộp tại Ủy ban nhân dân cấp xã nơi đặt cơ sở sản xuất. Giấy phép có thời hạn 05 năm kể từ ngày cấp. Kê khai theo Đơn đề nghị cấp Giấy phép sản xuất rượu thủ công nhằm mục đích kinh doanh (Mẫu số 01, Nghị định 105/2017/NĐ-CP). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thương nhân",
          fields: [
            { id: "ten_thuong_nhan", label: "Tên thương nhân (doanh nghiệp/HTX/hộ kinh doanh)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp, HTX hoặc hộ kinh doanh" },
            { id: "loai_hinh_thuong_nhan", label: "Loại hình thương nhân", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Doanh nghiệp", "Hợp tác xã", "Liên hiệp hợp tác xã", "Hộ kinh doanh"] },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_co_so_san_xuat", label: "Địa chỉ cơ sở sản xuất", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Chủ tịch HĐQT, chủ hộ kinh doanh..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin sản xuất rượu thủ công",
          fields: [
            { id: "quy_mo_san_xuat", label: "Quy mô sản xuất dự kiến (lít/năm)", type: "number", min: 0, required: false, half: true },
            { id: "chung_loai_ruou", label: "Chủng loại sản phẩm rượu sản xuất/dự kiến sản xuất", type: "text", required: true, half: true, placeholder: "Rượu trắng, rượu nếp, rượu ngâm..." },
            { id: "co_so_kd_thuc_pham_nho_le", label: "Cơ sở thuộc loại kinh doanh thực phẩm nhỏ lẻ?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", không cần nộp Giấy chứng nhận cơ sở đủ điều kiện an toàn thực phẩm." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép sản xuất rượu thủ công nhằm mục đích kinh doanh (Mẫu số 01)", required: true, note: "1 bản chính, theo Nghị định 105/2017/NĐ-CP.", template: "mau-don/2.000633/file_don_de_nghi__Mau-so-01.docx" },
        { id: "file_gcn_dkkd", label: "Bản sao Giấy chứng nhận đăng ký doanh nghiệp, hợp tác xã, liên hiệp hợp tác xã hoặc hộ kinh doanh", required: false, note: "Có thể bỏ qua nếu Ủy ban nhân dân cấp xã tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_nhan_hang_hoa", label: "Bản liệt kê tên hàng hóa rượu kèm bản sao nhãn hàng hóa", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_cong_bo_san_pham", label: "Bản công bố sản phẩm rượu (hoặc Giấy tiếp nhận công bố hợp quy/Giấy xác nhận công bố phù hợp an toàn thực phẩm) và Giấy chứng nhận cơ sở đủ điều kiện an toàn thực phẩm", required: true, note: "Bản sao. Không cần nộp Giấy chứng nhận cơ sở đủ điều kiện an toàn thực phẩm nếu cơ sở thuộc loại kinh doanh thực phẩm nhỏ lẻ." },
      ],
    },

    "2.000190": {
      procedure: "Cấp Giấy phép bán buôn sản phẩm thuốc lá",
      code: "2.000190",
      intro:
        "Lập 02 bộ hồ sơ (01 bộ gửi Sở Công Thương, 01 bộ thương nhân lưu). Điều kiện: có hệ thống bán buôn tối thiểu 02 thương nhân bán lẻ sản phẩm thuốc lá trên địa bàn tỉnh nơi đặt trụ sở chính. Kê khai theo Đơn đề nghị (Phụ lục 21, Thông tư 57/2018/TT-BCT). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hệ thống bán buôn và nhà cung cấp thuốc lá",
          fields: [
            { id: "so_thuong_nhan_ban_le", label: "Số thương nhân bán lẻ sản phẩm thuốc lá trong hệ thống", type: "number", min: 0, required: true, half: true, hint: "Tối thiểu 02 thương nhân bán lẻ trên địa bàn tỉnh nơi đặt trụ sở chính." },
            { id: "ten_nha_cung_cap_thuoc_la", label: "Tên Nhà cung cấp sản phẩm thuốc lá / thương nhân phân phối", type: "text", required: true, half: true },
            { id: "dia_ban_du_kien_kinh_doanh", label: "Địa bàn dự kiến kinh doanh", type: "text", required: true },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp Giấy phép bán buôn sản phẩm thuốc lá (Phụ lục 21)", required: true, note: "1 bản chính, theo Thông tư 57/2018/TT-BCT.", template: "mau-don/2.000190/file_don_de_nghi__Phu-luc-21.docx" },
        { id: "file_bang_ke_thuong_nhan", label: "Bảng kê danh sách thương nhân thuộc hệ thống phân phối, kèm bản sao Giấy chứng nhận đăng ký doanh nghiệp/Giấy chứng nhận mã số thuế/Giấy phép kinh doanh sản phẩm thuốc lá (nếu đã kinh doanh) của từng thương nhân", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_dkkd", label: "Giấy chứng nhận đăng ký doanh nghiệp (bản sao)", required: false, note: "Có thể bỏ qua nếu Sở Công Thương tra được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp." },
        { id: "file_van_ban_gioi_thieu", label: "Văn bản giới thiệu của Nhà cung cấp sản phẩm thuốc lá hoặc thương nhân phân phối, ghi rõ địa bàn dự kiến kinh doanh", required: true, note: "Bản sao." },
      ],
    },

    "1.003681": {
      procedure: "Xóa đăng ký tàu cá, tàu phục vụ nuôi trồng thủy sản",
      code: "1.003681",
      intro:
        "Kê khai theo Tờ khai xóa đăng ký tàu cá (Mẫu số 10.ĐKT, Thông tư 02/2026/TT-BNNMT). Nộp tại cơ quan quản lý nhà nước về thủy sản cấp tỉnh. Form này áp dụng cho trường hợp chủ tàu chủ động nộp hồ sơ (bán/tặng/cho/thừa kế, tàu công vụ, phá hủy/phá dỡ, xuất khẩu/viện trợ) — trường hợp tàu chìm đắm không thể trục vớt, bị bắt giữ ở nước ngoài do vi phạm IUU, hoặc mất tích quá 6 tháng, cơ quan tự xóa đăng ký, không cần nộp hồ sơ qua thủ tục này. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin chủ tàu",
          fields: [
            { id: "ho_ten_chu_tau", label: "Họ tên (hoặc tên tổ chức) chủ tàu", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên giấy chứng nhận đăng ký tàu" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin tàu và lý do xóa đăng ký",
          fields: [
            { id: "so_dang_ky_tau", label: "Số đăng ký tàu cá / tàu phục vụ nuôi trồng thủy sản", type: "text", required: true, half: true },
            { id: "ten_tau", label: "Tên tàu (nếu có)", type: "text", required: false, half: true },
            { id: "ly_do_xoa_dang_ky", label: "Lý do xóa đăng ký", type: "select", required: true, placeholder: "Chọn lý do", options: ["Bán, tặng, cho, thừa kế", "Tàu công vụ thủy sản", "Phá hủy, phá dỡ", "Xuất khẩu, viện trợ"], hint: "Quyết định giấy tờ chứng minh cần nộp thêm ở phần hồ sơ bên dưới." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_xoa_dang_ky", label: "Tờ khai xóa đăng ký tàu cá (Mẫu số 10.ĐKT)", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_gcn_dang_ky_cu", label: "Giấy chứng nhận đăng ký tàu cá cũ (bản gốc)", required: true, note: "Nộp lại để cơ quan cắt góc, sau đó trả lại kèm Giấy chứng nhận xóa đăng ký mới." },
        { id: "file_ho_so_dang_ky_goc", label: "Hồ sơ đăng ký gốc của tàu", required: true, note: "Nộp lại để cơ quan trả lại kèm kết quả xử lý." },
        { id: "file_giay_to_chung_minh_ban_tang_cho", label: "Giấy tờ chứng minh việc bán, tặng, cho, thừa kế hoặc quyết định điều động tàu công vụ", required: false, note: "Trường hợp bán/tặng/cho/thừa kế hoặc tàu công vụ thủy sản." },
      ],
    },

    "1.003650": {
      procedure: "Cấp giấy chứng nhận đăng ký tàu cá, tàu phục vụ nuôi trồng thủy sản",
      code: "1.003650",
      intro:
        "Nộp tại cơ quan quản lý nhà nước về thủy sản cấp tỉnh, trực tiếp/bưu chính công ích/ủy quyền hoặc trực tuyến qua Cổng Dịch vụ công quốc gia. Hồ sơ khác nhau theo loại hình đăng ký (đóng mới, cải hoán, mua bán/tặng cho, nhập khẩu/tặng cho/viện trợ, thuê tàu trần, thay đổi nơi cư trú của chủ tàu, tàu phục vụ NTTS đang hoạt động trước 01/01/2026) — chọn loại hình để biết cần nộp giấy tờ nào. Kê khai theo Tờ khai đăng ký Mẫu số 02a.ĐKT (hoặc 02c.ĐK), Phụ lục VIII, Thông tư 02/2026/TT-BNNMT. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin chủ tàu",
          fields: [
            { id: "ho_ten_chu_tau", label: "Họ tên (hoặc tên tổ chức) chủ tàu", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc GCN đăng ký doanh nghiệp" },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số thuế", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân" },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại hình đăng ký và thông tin tàu",
          fields: [
            { id: "loai_hinh_dang_ky", label: "Loại hình đăng ký", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Tàu đóng mới", "Tàu cải hoán", "Tàu được mua bán, tặng cho (trong nước)", "Tàu nhập khẩu, tặng cho, viện trợ (từ nước ngoài)", "Tàu thuộc diện thuê tàu trần", "Tàu cá thay đổi nơi cư trú của chủ tàu ngoài tỉnh, thành phố", "Tàu phục vụ nuôi trồng thủy sản đang hoạt động trước ngày 01/01/2026"], hint: "Quyết định các giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_tau", label: "Tên tàu (nếu có)", type: "text", required: false, half: true },
            { id: "cong_dung_tau", label: "Công dụng tàu", type: "select", required: true, half: true, placeholder: "Chọn công dụng", options: ["Tàu cá", "Tàu phục vụ nuôi trồng thủy sản", "Tàu công vụ thủy sản"] },
            { id: "chieu_dai_lon_nhat", label: "Chiều dài lớn nhất của tàu (m)", type: "number", min: 0, required: true, half: true, hint: "Từ 12m trở lên nộp Giấy chứng nhận an toàn kỹ thuật; dưới 12m nộp Biên bản kiểm tra tàu." },
            { id: "noi_dang_ky", label: "Nơi đăng ký (tỉnh/thành phố)", type: "text", required: true, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_02a", label: "Tờ khai đăng ký (Mẫu số 02a.ĐKT)", required: true, note: "1 bản chính, 1 bản sao. Dùng cho hầu hết các trường hợp — riêng tàu phục vụ NTTS đang hoạt động trước 01/01/2026 dùng Mẫu số 02c.ĐK bên dưới thay cho mẫu này." },
        { id: "file_to_khai_02c", label: "Tờ khai đăng ký (Mẫu số 02c.ĐK)", required: false, note: "Chỉ dùng cho tàu phục vụ nuôi trồng thủy sản đang hoạt động trước ngày 01/01/2026 — thay thế Mẫu số 02a.ĐKT ở trên." },
        { id: "file_gcn_an_toan_ky_thuat", label: "Giấy chứng nhận an toàn kỹ thuật của tàu cá còn hiệu lực (Mẫu số 05.BĐ) hoặc Biên bản kiểm tra tàu (Mẫu số 04p.BĐ)", required: true, note: "GCN an toàn kỹ thuật áp dụng tàu dài từ 12m trở lên; Biên bản kiểm tra tàu áp dụng tàu dưới 12m. 1 bản chính, 1 bản sao." },
        { id: "file_bien_lai_thue_truoc_ba", label: "Thông tin/bản chính Biên lai nộp thuế trước bạ hoặc Tờ khai lệ phí trước bạ có xác nhận của cơ quan thuế", required: true, note: "1 bản chính, 1 bản sao. Không áp dụng đối với trường hợp thay đổi nơi cư trú của chủ tàu." },
        { id: "file_anh_mau_tau", label: "Ảnh màu tàu (9x12cm, chụp toàn tàu theo hướng 2 bên mạn tàu)", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_gcn_xuat_xuong", label: "Giấy chứng nhận xuất xưởng do chủ cơ sở đóng tàu cấp (Mẫu số 03.ĐKT)", required: false, note: "Chỉ áp dụng đối với tàu đóng mới." },
        { id: "file_gcn_cai_hoan", label: "Giấy chứng nhận cải hoán (Mẫu số 04.ĐKT)", required: false, note: "Chỉ áp dụng đối với tàu cải hoán có chiều dài lớn nhất từ 12m trở lên." },
        { id: "file_gcn_dang_ky_cu", label: "Giấy chứng nhận đăng ký tàu cá cũ kèm hồ sơ đăng ký gốc của tàu", required: false, note: "Áp dụng đối với tàu được mua bán/tặng cho, hoặc tàu thay đổi nơi cư trú của chủ tàu ngoài tỉnh." },
        { id: "file_gcn_xoa_dang_ky", label: "Giấy chứng nhận xóa đăng ký", required: false, note: "Áp dụng đối với: mua bán ngoài tỉnh/thành phố; tàu nhập khẩu/tặng cho/viện trợ hoặc thuê tàu trần đã qua sử dụng (kèm bản dịch tiếng Việt có chứng thực); tàu thay đổi nơi cư trú của chủ tàu ngoài tỉnh." },
        { id: "file_giay_to_chuyen_nhuong", label: "Giấy tờ chuyển nhượng quyền sở hữu tàu", required: false, note: "Chỉ áp dụng đối với tàu được mua bán, tặng cho." },
        { id: "file_to_khai_hai_quan", label: "Tờ khai hải quan có xác nhận đã hoàn thành thủ tục hải quan", required: false, note: "Bản sao có chứng thực. Chỉ áp dụng đối với tàu nhập khẩu, tặng cho, viện trợ hoặc thuộc diện thuê tàu trần." },
        { id: "file_hop_dong_thue_tau_tran", label: "Hợp đồng thuê tàu trần", required: false, note: "Bản chính. Chỉ áp dụng đối với tàu thuộc diện thuê tàu trần." },
      ],
    },

    "1.003541": {
      procedure: "Thủ tục đăng ký quyền sở hữu tàu bay",
      code: "1.003541",
      intro:
        "Kê khai theo Tờ khai đăng ký quyền sở hữu tàu bay (Mẫu 4.4, Nghị định 68/2015/NĐ-CP). Nộp tại Cục Hàng không Việt Nam (119 Nguyễn Sơn, phường Bồ Đề, TP. Hà Nội). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người đề nghị đăng ký (chủ sở hữu tàu bay)",
          fields: [
            { id: "loai_chu_the", label: "Loại chủ thể", type: "select", required: true, half: true, placeholder: "Chọn loại chủ thể", options: ["Cá nhân Việt Nam", "Tổ chức Việt Nam", "Cá nhân/tổ chức nước ngoài"], hint: "Giấy tờ do cơ quan nước ngoài cấp phải hợp pháp hóa lãnh sự, trừ trường hợp được miễn theo điều ước quốc tế hoặc nguyên tắc có đi có lại." },
            { id: "ten_chu_so_huu", label: "Tên chủ sở hữu tàu bay (cá nhân hoặc tổ chức)", type: "text", required: true, half: true },
            { id: "so_dinh_danh_ma_so", label: "Số định danh cá nhân/hộ chiếu hoặc mã số doanh nghiệp", type: "text", required: true, half: true },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin tàu bay",
          fields: [
            { id: "so_hieu_tau_bay", label: "Số hiệu/số đăng ký tàu bay (nếu đã có)", type: "text", required: false, half: true },
            { id: "kieu_loai_tau_bay", label: "Kiểu loại tàu bay", type: "text", required: true, half: true },
            { id: "so_serie_tau_bay", label: "Số xê-ri (serial number) tàu bay", type: "text", required: true, half: true },
            { id: "hinh_thuc_xac_lap_so_huu", label: "Hình thức xác lập quyền sở hữu", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Sở hữu ban đầu (mua mới/nhận từ nhà sản xuất)", "Chuyển quyền sở hữu (mua lại từ chủ sở hữu cũ)"], hint: "Chuyển quyền sở hữu phải nộp thêm giấy tờ chứng minh quyền sở hữu của chủ sở hữu cũ." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai", label: "Tờ khai theo mẫu (Mẫu 4.4)", required: true, note: "1 bản chính.", template: "mau-don/1.003541/file_to_khai__Mau-4.4.docx" },
        { id: "file_giay_to_tu_cach_phap_ly", label: "Giấy tờ, tài liệu chứng minh tư cách pháp lý của người đề nghị đăng ký", required: true, note: "Bản sao có chứng thực hoặc bản sao kèm bản chính để đối chiếu. Trường hợp do cơ quan nước ngoài cấp phải hợp pháp hóa lãnh sự." },
        { id: "file_giay_to_so_huu_tau_bay", label: "Giấy tờ hợp pháp chứng minh về sở hữu tàu bay", required: true, note: "Bản sao có chứng thực hoặc bản sao kèm bản chính để đối chiếu." },
        { id: "file_giay_to_chu_so_huu_cu", label: "Giấy tờ chứng minh quyền sở hữu của chủ sở hữu cũ", required: false, note: "Chỉ nộp nếu là trường hợp chuyển quyền sở hữu tàu bay." },
      ],
    },

    "1.003528": {
      procedure: "Thủ tục đăng ký quyền chiếm hữu tàu bay",
      code: "1.003528",
      intro:
        "Áp dụng cho người thuê mua tàu bay hoặc người thuê tàu bay có thời hạn từ 06 tháng trở lên. Kê khai theo Tờ khai theo mẫu (Mẫu 6.6, Nghị định 68/2015/NĐ-CP). Gửi hồ sơ đến Cục Hàng không Việt Nam (119 Nguyễn Sơn, phường Bồ Đề, TP. Hà Nội), trực tiếp/bưu chính/trực tuyến. Lệ phí 1.500.000 đồng/lần (miễn từ 07/4/2026 đến 30/6/2026 theo Thông tư 40/2026/TT-BTC). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người đề nghị đăng ký",
          fields: [
            { id: "loai_chu_the", label: "Loại chủ thể", type: "select", required: true, half: true, placeholder: "Chọn loại chủ thể", options: ["Cá nhân Việt Nam", "Tổ chức Việt Nam", "Cá nhân/tổ chức nước ngoài"], hint: "Giấy tờ do cơ quan nước ngoài cấp phải hợp pháp hóa lãnh sự, trừ trường hợp được miễn theo điều ước quốc tế hoặc nguyên tắc có đi có lại." },
            { id: "ho_ten_to_chuc", label: "Họ tên (hoặc tên tổ chức) người đề nghị đăng ký", type: "text", required: true, half: true },
            { id: "so_dinh_danh_ma_so", label: "Số định danh cá nhân/hộ chiếu hoặc mã số doanh nghiệp", type: "text", required: true, half: true },
            { id: "dia_chi_lien_he", label: "Địa chỉ liên hệ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin tàu bay và hợp đồng thuê",
          fields: [
            { id: "so_hieu_dang_ky_tau_bay", label: "Số hiệu đăng ký quốc tịch tàu bay", type: "text", required: true, half: true },
            { id: "kieu_loai_tau_bay", label: "Kiểu loại tàu bay", type: "text", required: true, half: true },
            { id: "hinh_thuc_chiem_huu", label: "Hình thức chiếm hữu", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Thuê tàu bay (từ 06 tháng trở lên)", "Thuê mua tàu bay"] },
            { id: "ben_cho_thue_la_chu_so_huu", label: "Bên cho thuê/cho thuê mua có đồng thời là chủ sở hữu tàu bay?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Không\", cần nộp thêm giấy tờ chứng minh bên cho thuê/cho thuê mua có quyền cho thuê lại tàu bay." },
            { id: "thoi_han_thue", label: "Thời hạn thuê/thuê mua", type: "text", required: true, half: true, placeholder: "Ví dụ: 06 tháng, 24 tháng, hoặc đến ngày.../.../..." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_66", label: "Tờ khai theo mẫu (Mẫu 6.6)", required: true, note: "1 bản chính.", template: "mau-don/1.003528/file_to_khai__Mau-6.6.docx" },
        { id: "file_hop_dong_thue_tau_bay", label: "Hợp đồng thuê tàu bay hoặc thuê mua tàu bay", required: true, note: "Bản sao kèm bản chính để đối chiếu, hoặc bản sao đã xác thực/bản sao điện tử từ sổ gốc." },
        { id: "file_giay_to_quyen_cho_thue_lai", label: "Giấy tờ chứng minh bên cho thuê/cho thuê mua có quyền cho thuê lại tàu bay", required: false, note: "Chỉ nộp kèm hợp đồng nếu bên cho thuê/cho thuê mua không phải là chủ sở hữu tàu bay." },
        { id: "file_giay_to_tu_cach_phap_ly", label: "Giấy tờ, tài liệu chứng minh tư cách pháp lý của người đề nghị đăng ký", required: true, note: "Bản sao có chứng thực hoặc bản sao kèm bản chính để đối chiếu. Trường hợp do cơ quan nước ngoài cấp phải hợp pháp hóa lãnh sự, trừ trường hợp được miễn theo điều ước quốc tế hoặc nguyên tắc có đi có lại." },
      ],
    },

    "1.002687": {
      procedure: "Đăng ký tàu biển không thời hạn",
      code: "1.002687",
      intro:
        "Kê khai theo Tờ khai đăng ký tàu biển theo mẫu (Nghị định 171/2016/NĐ-CP, sửa đổi tại Nghị định 86/2020/NĐ-CP và 247/2025/NĐ-CP). Nộp tại Cục Hàng hải và Đường thủy Việt Nam hoặc Chi cục/Cảng vụ hàng hải được ủy quyền. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Chủ tàu",
          fields: [
            { id: "loai_chu_tau", label: "Loại chủ tàu", type: "select", required: true, placeholder: "Chọn loại chủ tàu", options: ["Cá nhân Việt Nam", "Doanh nghiệp/tổ chức Việt Nam", "Hợp tác xã, liên hiệp hợp tác xã Việt Nam", "Cá nhân nước ngoài", "Tổ chức nước ngoài"], hint: "Quyết định giấy tờ pháp lý cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_chu_tau", label: "Tên chủ tàu (cá nhân hoặc tổ chức)", type: "text", required: true, half: true },
            { id: "so_dinh_danh_ma_so", label: "Số định danh cá nhân/hộ chiếu hoặc mã số doanh nghiệp", type: "text", required: true, half: true },
            { id: "dia_chi", label: "Địa chỉ", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin tàu biển",
          fields: [
            { id: "ten_tau", label: "Tên tàu", type: "text", required: true, half: true },
            { id: "so_imo_so_hieu", label: "Số IMO hoặc số hiệu tàu (nếu có)", type: "text", required: false, half: true },
            { id: "dung_tich_dang_ky", label: "Tổng dung tích đăng ký (GT)", type: "number", min: 0, required: true, half: true },
            { id: "nam_dong_tau", label: "Năm đóng tàu", type: "number", min: 0, required: true, half: true, hint: "Tàu khách/tàu ngầm/tàu lặn nước ngoài đã qua sử dụng: không quá 10 năm tuổi; các loại tàu biển khác: không quá 15 năm (có trường hợp đặc biệt tới 17-25 năm)." },
            { id: "nguon_goc_tau", label: "Nguồn gốc tàu", type: "select", required: true, half: true, placeholder: "Chọn nguồn gốc", options: ["Tàu đóng mới", "Tàu đã qua sử dụng mang cờ quốc tịch nước ngoài", "Phương tiện thủy nội địa cấp VR-SB chuyển đổi"], hint: "Quyết định loại giấy chứng nhận xóa đăng ký/biên bản nghiệm thu cần nộp." },
            { id: "hinh_thuc_xac_lap_so_huu", label: "Hình thức xác lập quyền sở hữu", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Hợp đồng mua bán tàu biển", "Hợp đồng đóng mới tàu biển", "Bằng chứng pháp lý khác"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_dang_ky", label: "Tờ khai đăng ký theo mẫu", required: true, note: "1 bản chính.", template: "mau-don/1.002687/file_to_khai_dang_ky__Tokhaidangky.docx" },
        { id: "file_gcn_xoa_dk_hoac_bbnt", label: "Giấy chứng nhận xóa đăng ký tàu biển nước ngoài, Giấy chứng nhận xóa đăng ký phương tiện thủy nội địa VR-SB, hoặc Biên bản nghiệm thu bàn giao tàu đóng mới", required: true, note: "1 bản chính, tùy theo nguồn gốc tàu đã chọn." },
        { id: "file_hop_dong_mua_ban_dong_moi", label: "Hợp đồng mua bán tàu biển, hợp đồng đóng mới tàu biển, hoặc bằng chứng pháp lý khác chứng minh quyền sở hữu", required: true, note: "1 bản chính, kèm bản dịch công chứng nếu hợp đồng viết bằng tiếng nước ngoài." },
        { id: "file_giay_to_phap_ly_chu_tau", label: "Giấy chứng nhận đăng ký hợp tác xã/liên hiệp hợp tác xã, hoặc giấy phép thành lập chi nhánh/văn phòng đại diện tại Việt Nam", required: false, note: "Trường hợp chủ tàu là hợp tác xã hoặc tổ chức nước ngoài." },
        { id: "file_ho_chieu_chu_tau_nn", label: "Hộ chiếu chủ tàu", required: false, note: "Chỉ nộp nếu chủ tàu là cá nhân người nước ngoài." },
        { id: "file_chung_tu_le_phi_truoc_ba", label: "Chứng từ chứng minh đã nộp lệ phí trước bạ (tờ khai, thông báo nộp tiền, chứng từ nộp NSNN)", required: false, note: "Trường hợp không phải nộp lệ phí trước bạ thì nộp tờ khai và thông báo của cơ quan thuế." },
        { id: "file_gcn_dung_tich", label: "Giấy chứng nhận dung tích tàu biển", required: false, note: "Bản sao có chứng thực hoặc kèm bản chính để đối chiếu." },
        { id: "file_gcn_phan_cap", label: "Giấy chứng nhận phân cấp tàu biển", required: false, note: "Bản sao có chứng thực hoặc kèm bản chính để đối chiếu." },
      ],
    },

    "2.002249": {
      procedure: "Thủ tục cấp Giấy chứng nhận đăng ký gia hạn, sửa đổi, bổ sung nội dung chuyển giao công nghệ",
      code: "2.002249",
      intro:
        "Nộp trong vòng 90 ngày kể từ ngày ký văn bản thỏa thuận gia hạn, sửa đổi, bổ sung. Nộp tại cơ quan chuyên môn về khoa học và công nghệ thuộc Ủy ban nhân dân cấp tỉnh, trực tiếp/bưu chính hoặc trực tuyến qua Cổng dịch vụ công quốc gia. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin bên nộp hồ sơ",
          fields: [
            { id: "ten_ben_nop_ho_so", label: "Tên bên nộp hồ sơ (bên nhận công nghệ hoặc bên giao công nghệ)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin hợp đồng chuyển giao công nghệ",
          fields: [
            { id: "so_gcn_dang_ky_da_cap", label: "Số Giấy chứng nhận đăng ký chuyển giao công nghệ đã cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_gcn", label: "Ngày cấp", type: "date", required: true, half: true },
            { id: "huong_chuyen_giao", label: "Hướng chuyển giao công nghệ", type: "select", required: true, half: true, placeholder: "Chọn hướng chuyển giao", options: ["Chuyển giao công nghệ từ nước ngoài vào Việt Nam", "Chuyển giao công nghệ trong nước", "Chuyển giao công nghệ từ Việt Nam ra nước ngoài"] },
            { id: "loai_de_nghi", label: "Loại đề nghị", type: "select", required: true, half: true, placeholder: "Chọn loại đề nghị", options: ["Gia hạn", "Sửa đổi nội dung", "Bổ sung nội dung", "Gia hạn kèm sửa đổi/bổ sung nội dung"] },
            { id: "ngay_ky_van_ban_thoa_thuan", label: "Ngày ký văn bản thỏa thuận gia hạn/sửa đổi/bổ sung", type: "date", required: true, half: true, hint: "Phải nộp hồ sơ trong vòng 90 ngày kể từ ngày này." },
            { id: "noi_dung_de_nghi", label: "Nội dung đề nghị gia hạn, sửa đổi, bổ sung", type: "textarea", required: true, placeholder: "Mô tả cụ thể nội dung thay đổi so với hợp đồng/nội dung chuyển giao công nghệ gốc đã đăng ký" },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị đăng ký gia hạn, sửa đổi, bổ sung nội dung chuyển giao công nghệ", required: true, note: "1 bản chính.", template: "mau-don/_shared/Maudonsuadoi-chuyen-giao-cong-nghe.docx" },
        { id: "file_van_ban_gia_han_sua_doi", label: "Văn bản gia hạn, sửa đổi, bổ sung (thỏa thuận giữa các bên)", required: true, note: "Bản gốc bằng tiếng Việt hoặc bản sao có chứng thực. Nếu không có bản tiếng Việt thì phải kèm bản dịch sang tiếng Việt được công chứng hoặc chứng thực. 1 bản chính, 1 bản sao." },
      ],
    },

    "2.002248": {
      procedure: "Thủ tục cấp Giấy chứng nhận đăng ký chuyển giao công nghệ (trừ trường hợp thuộc thẩm quyền của Bộ Khoa học và Công nghệ)",
      code: "2.002248",
      intro:
        "Kê khai theo Văn bản đề nghị đăng ký chuyển giao công nghệ (cấp tỉnh, Thông tư 09/2026/TT-BKHCN). Nộp tại Trung tâm Phục vụ hành chính công cấp tỉnh (Sở Khoa học và Công nghệ) nơi bên đăng ký đặt trụ sở chính hoặc nơi thực hiện dự án đầu tư. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Bên đăng ký chuyển giao công nghệ",
          fields: [
            { id: "ten_ben_dang_ky", label: "Tên bên đăng ký (thay mặt các bên nộp hồ sơ)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "vai_tro_dang_ky", label: "Vai trò trong hợp đồng chuyển giao công nghệ", type: "select", required: true, half: true, placeholder: "Chọn vai trò", options: ["Bên nhận công nghệ (chuyển giao từ nước ngoài vào Việt Nam hoặc trong nước)", "Bên giao công nghệ (chuyển giao từ Việt Nam ra nước ngoài)"] },
            { id: "ma_so_thue_dinh_danh", label: "Mã số doanh nghiệp / Số định danh cá nhân", type: "text", required: true, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hợp đồng chuyển giao công nghệ",
          fields: [
            { id: "ten_ben_con_lai", label: "Tên bên còn lại trong hợp đồng", type: "text", required: true, half: true },
            { id: "quoc_gia_ben_con_lai", label: "Quốc gia/vùng lãnh thổ của bên còn lại", type: "text", required: true, half: true },
            { id: "ten_cong_nghe", label: "Tên công nghệ chuyển giao", type: "text", required: true },
            { id: "gia_tri_hop_dong", label: "Tổng giá trị hợp đồng chuyển giao công nghệ (VNĐ)", type: "number", min: 0, required: true, half: true, hint: "Phí thẩm định lần đầu = 0,1% giá trị hợp đồng, tối thiểu 5 triệu và tối đa 10 triệu đồng." },
            { id: "truong_hop_dang_ky", label: "Trường hợp đăng ký", type: "select", required: true, half: true, placeholder: "Chọn trường hợp", options: ["Chuyển giao công nghệ của dự án đầu tư thuộc thẩm quyền cấp tỉnh/BQL khu công nghiệp, khu kinh tế", "Tự nguyện đăng ký chuyển giao công nghệ"] },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị đăng ký chuyển giao công nghệ (cấp tỉnh)", required: true, note: "1 bản chính.", template: "mau-don/2.002248/file_van_ban_de_nghi__Maudon.docx" },
        { id: "file_van_ban_giao_ket", label: "Văn bản giao kết chuyển giao công nghệ (hợp đồng) thể hiện nội dung theo Điều 23 Luật Chuyển giao công nghệ", required: true, note: "Bản gốc hoặc bản sao có chứng thực, 1 bản chính, 1 bản sao. Nếu không có bản tiếng Việt thì phải kèm bản dịch sang tiếng Việt được công chứng hoặc chứng thực." },
      ],
    },

    "1.007293": {
      procedure: "Thủ tục cấp Giấy chứng nhận đăng ký gia hạn, sửa đổi, bổ sung nội dung chuyển giao công nghệ",
      code: "1.007293",
      intro:
        "Áp dụng cho trường hợp thuộc thẩm quyền của Bộ Khoa học và Công nghệ. Nộp trực tiếp/bưu chính hoặc trực tuyến qua Cổng dịch vụ công quốc gia đến Bộ Khoa học và Công nghệ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin bên nộp hồ sơ",
          fields: [
            { id: "ten_ben_nop_ho_so", label: "Tên bên nộp hồ sơ (bên nhận công nghệ hoặc bên giao công nghệ)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp (nếu là tổ chức)" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế (nếu có)", type: "text", required: false, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Thông tin hợp đồng chuyển giao công nghệ",
          fields: [
            { id: "so_gcn_dang_ky_da_cap", label: "Số Giấy chứng nhận đăng ký chuyển giao công nghệ đã cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_gcn", label: "Ngày cấp", type: "date", required: true, half: true },
            { id: "huong_chuyen_giao", label: "Hướng chuyển giao công nghệ", type: "select", required: true, half: true, placeholder: "Chọn hướng chuyển giao", options: ["Chuyển giao công nghệ từ nước ngoài vào Việt Nam", "Chuyển giao công nghệ trong nước", "Chuyển giao công nghệ từ Việt Nam ra nước ngoài"] },
            { id: "loai_de_nghi", label: "Loại đề nghị", type: "select", required: true, half: true, placeholder: "Chọn loại đề nghị", options: ["Gia hạn", "Sửa đổi nội dung", "Bổ sung nội dung", "Gia hạn kèm sửa đổi/bổ sung nội dung"] },
            { id: "ngay_ky_van_ban_thoa_thuan", label: "Ngày ký văn bản thỏa thuận gia hạn/sửa đổi/bổ sung", type: "date", required: true, half: true, hint: "Phải nộp hồ sơ trong vòng 90 ngày kể từ ngày này." },
            { id: "noi_dung_de_nghi", label: "Nội dung đề nghị gia hạn, sửa đổi, bổ sung", type: "textarea", required: true, placeholder: "Mô tả cụ thể nội dung thay đổi so với hợp đồng/nội dung chuyển giao công nghệ gốc đã đăng ký" },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị đăng ký gia hạn, sửa đổi, bổ sung nội dung chuyển giao công nghệ", required: true, note: "1 bản chính, 1 bản sao.", template: "mau-don/_shared/Maudonsuadoi-chuyen-giao-cong-nghe.docx" },
        { id: "file_van_ban_gia_han_sua_doi", label: "Văn bản gia hạn, sửa đổi, bổ sung (thỏa thuận giữa các bên)", required: true, note: "Bản gốc bằng tiếng Việt hoặc bản sao có chứng thực. Nếu không có bản tiếng Việt thì phải kèm bản dịch sang tiếng Việt được công chứng hoặc chứng thực. 1 bản chính." },
      ],
    },

    "1.007281": {
      procedure: "Thủ tục cấp Giấy chứng nhận đăng ký chuyển giao công nghệ",
      code: "1.007281",
      intro:
        "Kê khai theo Văn bản đề nghị đăng ký chuyển giao công nghệ (cấp Bộ, Thông tư 09/2026/TT-BKHCN). Nộp tại Bộ phận Một cửa của Bộ Khoa học và Công nghệ (Hà Nội, TP.HCM hoặc Đà Nẵng), trực tiếp/bưu chính hoặc qua Cổng dịch vụ công quốc gia. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Bên đăng ký chuyển giao công nghệ",
          fields: [
            { id: "ten_ben_dang_ky", label: "Tên bên đăng ký (thay mặt các bên nộp hồ sơ)", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "vai_tro_dang_ky", label: "Vai trò trong hợp đồng chuyển giao công nghệ", type: "select", required: true, half: true, placeholder: "Chọn vai trò", options: ["Bên nhận công nghệ (chuyển giao từ nước ngoài vào Việt Nam hoặc trong nước)", "Bên giao công nghệ (chuyển giao từ Việt Nam ra nước ngoài)"] },
            { id: "ma_so_thue_dinh_danh", label: "Mã số doanh nghiệp / Số định danh cá nhân", type: "text", required: true, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hợp đồng chuyển giao công nghệ",
          fields: [
            { id: "ten_ben_con_lai", label: "Tên bên còn lại trong hợp đồng", type: "text", required: true, half: true },
            { id: "quoc_gia_ben_con_lai", label: "Quốc gia/vùng lãnh thổ của bên còn lại", type: "text", required: true, half: true },
            { id: "ten_cong_nghe", label: "Tên công nghệ chuyển giao", type: "text", required: true },
            { id: "gia_tri_hop_dong", label: "Tổng giá trị hợp đồng chuyển giao công nghệ (VNĐ)", type: "number", min: 0, required: true, half: true, hint: "Phí thẩm định lần đầu = 0,1% giá trị hợp đồng, tối thiểu 5 triệu và tối đa 10 triệu đồng." },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị đăng ký chuyển giao công nghệ (cấp Bộ)", required: true, note: "1 bản chính.", template: "mau-don/1.007281/file_van_ban_de_nghi__Maudon.docx" },
        { id: "file_van_ban_giao_ket", label: "Văn bản giao kết chuyển giao công nghệ (hợp đồng)", required: true, note: "Bản gốc hoặc bản sao có chứng thực, 1 bản chính, 1 bản sao. Nếu bằng tiếng nước ngoài phải kèm bản dịch sang tiếng Việt được công chứng hoặc chứng thực." },
      ],
    },

    "2.002069": {
      procedure: "Đăng ký hoạt động chi nhánh, văn phòng đại diện, thông báo lập địa điểm kinh doanh; thông báo lập chi nhánh, văn phòng đại diện ở nước ngoài",
      code: "2.002069",
      intro:
        "Trong thời hạn 10 ngày kể từ ngày quyết định thành lập chi nhánh, văn phòng đại diện hoặc lập địa điểm kinh doanh (trong nước); hoặc trong 30 ngày kể từ ngày chính thức lập chi nhánh, văn phòng đại diện ở nước ngoài. Nộp tại Cơ quan đăng ký kinh doanh cấp tỉnh nơi đặt chi nhánh/văn phòng đại diện/địa điểm kinh doanh (hoặc nơi doanh nghiệp đặt trụ sở chính, đối với thông báo lập ở nước ngoài). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại đăng ký và thông tin chi nhánh/văn phòng đại diện/địa điểm kinh doanh",
          fields: [
            { id: "loai_dang_ky", label: "Loại đăng ký", type: "select", required: true, placeholder: "Chọn loại đăng ký", options: ["Đăng ký hoạt động chi nhánh, văn phòng đại diện (trong nước)", "Thông báo lập địa điểm kinh doanh", "Thông báo lập chi nhánh, văn phòng đại diện ở nước ngoài", "Đăng ký chi nhánh/văn phòng đại diện của doanh nghiệp xã hội", "Đăng ký địa điểm kinh doanh của doanh nghiệp xã hội", "Đăng ký chi nhánh công ty chứng khoán/công ty quản lý quỹ nước ngoài", "Đăng ký phòng giao dịch của công ty chứng khoán"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_don_vi", label: "Tên chi nhánh/văn phòng đại diện/địa điểm kinh doanh", type: "text", required: true },
            { id: "dia_chi_dat", label: "Địa chỉ đặt chi nhánh/văn phòng đại diện/địa điểm kinh doanh", type: "text", required: true, placeholder: "Ghi rõ nếu ở nước ngoài: quốc gia, địa chỉ theo pháp luật nước sở tại" },
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên người đứng đầu", type: "text", required: true, half: true },
            { id: "so_dinh_danh_nguoi_dung_dau", label: "Số định danh cá nhân của người đứng đầu", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, hint: "Nếu kê khai đủ theo khoản 1 Điều 11 Nghị định 168/2025/NĐ-CP thì không cần nộp kèm bản sao giấy tờ pháp lý của người đứng đầu." },
            { id: "ngay_quyet_dinh_thanh_lap", label: "Ngày quyết định/chính thức thành lập", type: "date", required: true, half: true, hint: "Trong nước: nộp hồ sơ trong 10 ngày kể từ ngày này. Ở nước ngoài: thông báo trong 30 ngày kể từ ngày chính thức lập." },
          ],
        },
      ],
      uploads: [
        { id: "file_thong_bao_thanh_lap", label: "Thông báo thành lập chi nhánh, văn phòng đại diện / Thông báo lập địa điểm kinh doanh / Thông báo về việc lập chi nhánh, văn phòng đại diện ở nước ngoài", required: true, note: "1 bản chính, theo mẫu tại Thông tư 68/2025/TT-BTC — chọn đúng mẫu theo loại đăng ký đã chọn ở trên." },
        { id: "file_quyet_dinh_bien_ban_hop", label: "Bản sao quyết định và biên bản họp về việc thành lập chi nhánh, văn phòng đại diện", required: false, note: "Hội đồng thành viên (công ty TNHH 2 thành viên trở lên, công ty hợp danh), Hội đồng quản trị (công ty cổ phần), hoặc quyết định chủ sở hữu (công ty TNHH 1 thành viên). Không áp dụng cho thông báo lập địa điểm kinh doanh hoặc lập chi nhánh/VPĐD ở nước ngoài." },
        { id: "file_giay_to_phap_ly_nguoi_dung_dau", label: "Bản sao giấy tờ pháp lý của cá nhân đối với người đứng đầu chi nhánh, văn phòng đại diện", required: false, note: "Không cần nộp nếu đã kê khai đủ số định danh cá nhân theo khoản 1 Điều 11 Nghị định 168/2025/NĐ-CP." },
        { id: "file_cam_ket_muc_tieu_xh_mt", label: "Cam kết thực hiện mục tiêu xã hội, môi trường", required: false, note: "Chỉ áp dụng đối với doanh nghiệp xã hội (cả trường hợp đăng ký chi nhánh/VPĐD và địa điểm kinh doanh)." },
        { id: "file_gcn_dang_ky_hd_nn", label: "Bản sao Giấy chứng nhận đăng ký hoạt động chi nhánh, văn phòng đại diện ở nước ngoài hoặc giấy tờ tương đương", required: false, note: "Chỉ áp dụng đối với thông báo lập chi nhánh, văn phòng đại diện ở nước ngoài." },
        { id: "file_van_ban_chap_thuan_ubck", label: "Bản sao văn bản chấp thuận của Ủy ban Chứng khoán Nhà nước", required: false, note: "Áp dụng đối với đăng ký phòng giao dịch của công ty chứng khoán, hoặc chi nhánh công ty chứng khoán/công ty quản lý quỹ nước ngoài." },
        { id: "file_giay_phep_thanh_lap_ck", label: "Bản sao giấy phép thành lập và hoạt động của chi nhánh công ty chứng khoán/công ty quản lý quỹ nước ngoài", required: false, note: "Chỉ áp dụng đối với chi nhánh công ty chứng khoán nước ngoài và chi nhánh công ty quản lý quỹ nước ngoài tại Việt Nam." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },

    "2.002085": {
      procedure: "Đăng ký doanh nghiệp đối với các công ty được thành lập trên cơ sở chia công ty, tách công ty, hợp nhất công ty",
      code: "2.002085",
      intro:
        "Kê khai theo Giấy đề nghị đăng ký doanh nghiệp (Thông tư 68/2025/TT-BTC). Nộp tại Cơ quan Đăng ký kinh doanh cấp tỉnh nơi công ty mới đặt trụ sở chính. Hồ sơ gốc có nhiều nhánh theo loại hình công ty mới (TNHH một/hai thành viên, cổ phần, hợp danh) — form này kê khai theo nhánh chính, chưa tách riêng từng loại hình. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Tổ chức lại công ty",
          fields: [
            { id: "hinh_thuc_to_chuc_lai", label: "Hình thức tổ chức lại", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Chia công ty", "Tách công ty", "Hợp nhất công ty"], hint: "Quyết định giấy tờ cần nộp thêm (hợp đồng hợp nhất chỉ áp dụng khi hợp nhất công ty)." },
            { id: "ten_cong_ty_bi_to_chuc_lai", label: "Tên công ty bị chia/tách (hoặc các công ty bị hợp nhất)", type: "text", required: true, half: true },
            { id: "so_quyet_dinh_to_chuc_lai", label: "Số, ngày nghị quyết/quyết định về việc chia/tách/hợp nhất công ty", type: "text", required: true },
          ],
        },
        {
          title: "Công ty mới thành lập",
          fields: [
            { id: "ten_cong_ty_moi", label: "Tên công ty mới", type: "text", required: true },
            { id: "loai_hinh_cong_ty_moi", label: "Loại hình công ty mới", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công ty TNHH một thành viên", "Công ty TNHH hai thành viên trở lên", "Công ty cổ phần", "Công ty hợp danh (chỉ áp dụng khi hợp nhất)"] },
            { id: "von_dieu_le", label: "Vốn điều lệ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "nganh_nghe_kinh_doanh", label: "Ngành, nghề kinh doanh chính", type: "text", required: true, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc, Chủ tịch HĐQT..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "la_doanh_nghiep_xa_hoi", label: "Thành lập doanh nghiệp xã hội mới?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm Cam kết thực hiện mục tiêu xã hội, môi trường." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký doanh nghiệp", required: true, note: "1 bản chính." },
        { id: "file_dieu_le_cong_ty", label: "Điều lệ công ty", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_thanh_vien_co_dong", label: "Danh sách thành viên (TNHH), danh sách cổ đông sáng lập và cổ đông nhà đầu tư nước ngoài (cổ phần), hoặc danh sách chủ sở hữu hưởng lợi (nếu có)", required: true, note: "1 bản chính, 1 bản sao." },
        { id: "file_giay_to_phap_ly_thanh_vien", label: "Bản sao giấy tờ pháp lý của thành viên/cổ đông là cá nhân, người đại diện theo pháp luật; giấy tờ pháp lý của tổ chức và văn bản cử người đại diện theo ủy quyền nếu thành viên/cổ đông là tổ chức", required: false, note: "Không bắt buộc nếu đã kê khai số định danh cá nhân theo Nghị định 168/2025/NĐ-CP. Tổ chức nước ngoài phải hợp pháp hóa lãnh sự." },
        { id: "file_quyet_dinh_to_chuc_lai", label: "Nghị quyết hoặc quyết định về việc chia/tách công ty (Điều 198 Luật Doanh nghiệp)", required: true, note: "Bản sao hoặc bản chính." },
        { id: "file_hop_dong_hop_nhat", label: "Hợp đồng hợp nhất (Điều 200 Luật Doanh nghiệp) và nghị quyết/quyết định thông qua hợp đồng hợp nhất của các công ty bị hợp nhất", required: false, note: "Chỉ nộp khi hợp nhất một số công ty thành công ty mới." },
        { id: "file_gcn_dau_tu_nn", label: "Giấy chứng nhận đăng ký đầu tư đối với nhà đầu tư nước ngoài", required: false, note: "Theo quy định của Luật Đầu tư. Bản sao." },
        { id: "file_cam_ket_muc_tieu_xa_hoi", label: "Cam kết thực hiện mục tiêu xã hội, môi trường", required: false, note: "Chỉ nộp nếu thành lập doanh nghiệp xã hội mới trên cơ sở chia/tách công ty." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },

    "2.002034": {
      procedure: "Chuyển đổi công ty trách nhiệm hữu hạn thành công ty cổ phần và ngược lại",
      code: "2.002034",
      intro:
        "Nộp tại Cơ quan đăng ký kinh doanh cấp tỉnh nơi doanh nghiệp đặt trụ sở chính, trực tiếp/bưu chính hoặc trực tuyến qua Cổng thông tin quốc gia về đăng ký doanh nghiệp. Hồ sơ khác nhau tùy loại hình chuyển đổi — chọn đúng loại hình để biết cần nộp thêm giấy tờ nào. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc, Chủ tịch HĐQT..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại hình chuyển đổi",
          fields: [
            { id: "loai_hinh_chuyen_doi", label: "Loại hình chuyển đổi", type: "select", required: true, placeholder: "Chọn loại hình chuyển đổi", options: ["Công ty TNHH thành công ty cổ phần", "Công ty cổ phần thành công ty TNHH một thành viên (do chỉ có 1 cổ đông/thành viên góp vốn theo cam kết)", "Công ty cổ phần thành công ty TNHH một thành viên (trường hợp khác)", "Công ty cổ phần thành công ty TNHH hai thành viên trở lên (do chỉ có 2 cổ đông góp vốn theo cam kết)", "Công ty cổ phần thành công ty TNHH hai thành viên trở lên (trường hợp khác)", "Công ty TNHH hai thành viên trở lên thành công ty TNHH một thành viên"], hint: "\"Trường hợp khác\" cần nộp thêm giấy tờ chứng minh chuyển nhượng/tặng cho/thừa kế/sáp nhập/hợp nhất/góp vốn mới ở phần hồ sơ bên dưới; các trường hợp \"theo cam kết ban đầu\" thì không cần." },
            { id: "ly_do_hinh_thuc_phat_sinh", label: "Lý do / hình thức phát sinh việc chuyển đổi", type: "text", required: false, placeholder: "Ví dụ: chuyển nhượng cổ phần, tặng cho, thừa kế, sáp nhập, hợp nhất, mua lại, tiếp nhận vốn góp thành viên mới..." },
            { id: "co_von_dau_tu_nuoc_ngoai", label: "Có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài góp vốn, mua cổ phần, mua phần vốn góp?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\" và thuộc diện phải đăng ký góp vốn theo Luật Đầu tư, cần nộp thêm văn bản chấp thuận của Cơ quan đăng ký đầu tư." },
            { id: "da_khai_thac_csdl_quoc_gia", label: "Cơ quan đăng ký kinh doanh đã khai thác được GCN đăng ký doanh nghiệp/hợp tác xã từ Cơ sở dữ liệu quốc gia?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Không\", cần nộp kèm bản sao Giấy chứng nhận đăng ký doanh nghiệp/hợp tác xã." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký doanh nghiệp", required: true, note: "1 bản chính." },
        { id: "file_dieu_le", label: "Điều lệ công ty (theo loại hình sau chuyển đổi)", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_thanh_vien_co_dong", label: "Danh sách thành viên / cổ đông sáng lập / cổ đông là nhà đầu tư nước ngoài (tùy loại hình sau chuyển đổi), kèm danh sách chủ sở hữu hưởng lợi (nếu có)", required: true, note: "1 bản chính. Không áp dụng khi chuyển đổi thành công ty TNHH một thành viên." },
        { id: "file_giay_to_phap_ly_thanh_vien", label: "Bản sao giấy tờ pháp lý của thành viên/cổ đông là cá nhân hoặc tổ chức, người đại diện theo pháp luật/theo ủy quyền", required: true, note: "Thành viên/cổ đông là tổ chức nước ngoài: giấy tờ phải hợp pháp hóa lãnh sự. Không cần nộp nếu đã kê khai đủ số định danh cá nhân theo khoản 1 Điều 11 Nghị định 168/2025/NĐ-CP." },
        { id: "file_giay_to_chuyen_nhuong_thua_ke", label: "Hợp đồng chuyển nhượng/tặng cho, văn bản xác nhận thừa kế, nghị quyết/quyết định chia tách, hợp đồng sáp nhập/hợp nhất/mua lại, hoặc giấy tờ chứng minh góp vốn của thành viên/cổ đông mới", required: false, note: "Chỉ áp dụng cho các \"trường hợp khác\" — không áp dụng cho trường hợp chuyển đổi do chỉ có 1 hoặc 2 cổ đông/thành viên góp vốn theo cam kết ban đầu." },
        { id: "file_van_ban_chap_thuan_gop_von_nn", label: "Bản sao văn bản của Cơ quan đăng ký đầu tư chấp thuận việc góp vốn, mua cổ phần, mua phần vốn góp của nhà đầu tư nước ngoài", required: false, note: "Chỉ nộp nếu có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài và thuộc trường hợp phải đăng ký góp vốn theo Luật Đầu tư." },
        { id: "file_gcn_dkdn_hoac_dkhtx", label: "Bản sao Giấy chứng nhận đăng ký doanh nghiệp / Giấy chứng nhận đăng ký hợp tác xã, liên hiệp hợp tác xã", required: false, note: "Không cần nộp nếu Cơ quan đăng ký kinh doanh khai thác được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp/hợp tác xã." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng, kèm bản sao căn cước/hộ chiếu người ủy quyền nếu chưa có tài khoản định danh điện tử. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },

    "2.002033": {
      procedure: "Chuyển đổi công ty trách nhiệm hữu hạn một thành viên thành công ty trách nhiệm hữu hạn hai thành viên trở lên",
      code: "2.002033",
      intro:
        "Kê khai theo Giấy đề nghị đăng ký doanh nghiệp (Thông tư 68/2025/TT-BTC). Nộp tại Cơ quan Đăng ký kinh doanh cấp tỉnh nơi doanh nghiệp đặt trụ sở chính. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin công ty",
          fields: [
            { id: "ten_cong_ty", label: "Tên công ty", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc, Chủ tịch công ty..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Hình thức phát sinh thành viên mới",
          fields: [
            { id: "hinh_thuc_phat_sinh_thanh_vien_moi", label: "Hình thức làm phát sinh thành viên mới", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Chuyển nhượng một phần vốn góp", "Tặng cho phần vốn góp", "Thừa kế phần vốn góp", "Sáp nhập công ty", "Huy động thêm vốn góp của thành viên mới", "Nhà đầu tư nước ngoài góp vốn/mua phần vốn góp"], hint: "Quyết định giấy tờ chứng minh cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "so_luong_thanh_vien_sau_chuyen_doi", label: "Số lượng thành viên sau khi chuyển đổi", type: "number", min: 0, required: true, half: true, hint: "Tối thiểu 2 thành viên." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký doanh nghiệp", required: true, note: "1 bản chính." },
        { id: "file_dieu_le_cong_ty", label: "Điều lệ công ty", required: true, note: "1 bản chính." },
        { id: "file_danh_sach_thanh_vien", label: "Danh sách thành viên; danh sách chủ sở hữu hưởng lợi của doanh nghiệp (nếu có)", required: true, note: "1 bản chính." },
        { id: "file_giay_to_phap_ly_thanh_vien", label: "Bản sao giấy tờ pháp lý của cá nhân đối với người đại diện theo pháp luật và thành viên công ty; giấy tờ pháp lý của tổ chức và văn bản cử người đại diện theo ủy quyền nếu thành viên là tổ chức", required: false, note: "Không bắt buộc nếu đã kê khai số định danh cá nhân theo Nghị định 168/2025/NĐ-CP. Thành viên là tổ chức nước ngoài phải hợp pháp hóa lãnh sự." },
        { id: "file_hop_dong_chuyen_nhuong", label: "Hợp đồng chuyển nhượng hoặc giấy tờ chứng minh việc hoàn tất chuyển nhượng phần vốn góp", required: false, note: "Chỉ nộp nếu hình thức là chuyển nhượng một phần vốn góp." },
        { id: "file_hop_dong_tang_cho", label: "Hợp đồng tặng cho phần vốn góp", required: false, note: "Chỉ nộp nếu hình thức là tặng cho phần vốn góp." },
        { id: "file_van_ban_xac_nhan_thua_ke", label: "Bản sao văn bản xác nhận quyền thừa kế hợp pháp của người thừa kế", required: false, note: "Chỉ nộp nếu hình thức là thừa kế phần vốn góp." },
        { id: "file_hop_dong_sap_nhap", label: "Hợp đồng sáp nhập công ty", required: false, note: "Chỉ nộp nếu hình thức là sáp nhập công ty." },
        { id: "file_nghi_quyet_huy_dong_von", label: "Nghị quyết/quyết định của chủ sở hữu công ty về việc huy động thêm vốn góp của thành viên mới, kèm giấy tờ chứng minh việc góp vốn", required: false, note: "Chỉ nộp nếu hình thức là huy động thêm vốn góp của thành viên mới." },
        { id: "file_van_ban_chap_thuan_gop_von_nn", label: "Bản sao văn bản của Cơ quan đăng ký đầu tư chấp thuận việc góp vốn, mua cổ phần, mua phần vốn góp của nhà đầu tư nước ngoài", required: false, note: "Chỉ nộp nếu có nhà đầu tư nước ngoài góp vốn/mua phần vốn góp thuộc diện phải đăng ký theo Luật Đầu tư." },
      ],
    },

    "2.002032": {
      procedure: "Chuyển đổi doanh nghiệp tư nhân thành công ty hợp danh, công ty trách nhiệm hữu hạn, công ty cổ phần",
      code: "2.002032",
      intro:
        "Nộp tại Cơ quan đăng ký kinh doanh cấp tỉnh nơi doanh nghiệp đặt trụ sở chính, trực tiếp/bưu chính hoặc trực tuyến qua Cổng thông tin quốc gia về đăng ký doanh nghiệp. Hồ sơ gồm bộ hồ sơ đăng ký thành lập loại hình công ty mới (hợp danh/TNHH/cổ phần) cộng với các cam kết đặc thù khi chuyển đổi từ doanh nghiệp tư nhân — chọn đúng loại hình để biết cần nộp thêm giấy tờ nào. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp tư nhân",
          fields: [
            { id: "ten_doanh_nghiep_tu_nhan", label: "Tên doanh nghiệp tư nhân", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ho_ten_chu_dntn", label: "Họ tên chủ doanh nghiệp tư nhân", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại hình chuyển đổi",
          fields: [
            { id: "loai_hinh_chuyen_doi", label: "Loại hình công ty sau chuyển đổi", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Công ty hợp danh", "Công ty TNHH hai thành viên trở lên", "Công ty TNHH một thành viên", "Công ty cổ phần"], hint: "Quyết định giấy tờ về thành viên/cổ đông cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_cong_ty_moi", label: "Tên công ty sau chuyển đổi", type: "text", required: true },
            { id: "von_dieu_le", label: "Vốn điều lệ (VNĐ)", type: "number", min: 0, required: true, half: true },
            { id: "nganh_nghe_kinh_doanh", label: "Ngành, nghề kinh doanh chính", type: "text", required: true, half: true },
            { id: "nguoi_dai_dien_moi", label: "Người đại diện theo pháp luật của công ty mới", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc, Chủ tịch HĐQT..." },
            { id: "co_von_dau_tu_nuoc_ngoai", label: "Có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài góp vốn, mua cổ phần, mua phần vốn góp?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\" và thuộc diện phải đăng ký góp vốn theo Luật Đầu tư, cần nộp thêm văn bản chấp thuận của Cơ quan đăng ký đầu tư." },
            { id: "co_hop_dong_chua_thanh_ly", label: "Doanh nghiệp tư nhân có hợp đồng chưa thanh lý?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm thỏa thuận tiếp nhận hợp đồng." },
            { id: "co_nguon_von_tu_chuyen_nhuong_thua_ke", label: "Nguồn vốn góp vào công ty mới có từ chuyển nhượng/tặng cho/thừa kế phần vốn của doanh nghiệp tư nhân?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu \"Có\", cần nộp kèm hợp đồng chuyển nhượng/tặng cho hoặc văn bản xác nhận thừa kế." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký doanh nghiệp", required: true, note: "1 bản chính." },
        { id: "file_dieu_le", label: "Điều lệ công ty (theo loại hình sau chuyển đổi)", required: true, note: "1 bản chính." },
        { id: "file_cam_ket_chiu_trach_nhiem_no", label: "Cam kết bằng văn bản của chủ doanh nghiệp tư nhân về việc chịu trách nhiệm cá nhân bằng toàn bộ tài sản đối với các khoản nợ chưa thanh toán và cam kết thanh toán đủ nợ khi đến hạn", required: true, note: "1 bản chính." },
        { id: "file_thoa_thuan_tiep_nhan_hop_dong", label: "Thỏa thuận bằng văn bản của chủ doanh nghiệp tư nhân với các bên của hợp đồng chưa thanh lý về việc công ty được chuyển đổi tiếp nhận và tiếp tục thực hiện các hợp đồng đó", required: false, note: "Chỉ nộp nếu doanh nghiệp tư nhân còn hợp đồng chưa thanh lý." },
        { id: "file_cam_ket_tiep_nhan_lao_dong", label: "Cam kết/thỏa thuận bằng văn bản của chủ doanh nghiệp tư nhân với các thành viên/cổ đông góp vốn khác về việc tiếp nhận và sử dụng lao động hiện có của doanh nghiệp tư nhân", required: true, note: "1 bản chính." },
        { id: "file_hop_dong_chuyen_nhuong_thua_ke", label: "Hợp đồng chuyển nhượng hoặc giấy tờ chứng minh hoàn tất chuyển nhượng vốn; hợp đồng tặng cho vốn; hoặc bản sao văn bản xác nhận quyền thừa kế hợp pháp", required: false, note: "Chỉ nộp nếu nguồn vốn góp vào công ty mới có từ việc chuyển nhượng/tặng cho/thừa kế phần vốn của doanh nghiệp tư nhân." },
        { id: "file_van_ban_chap_thuan_gop_von_nn", label: "Văn bản của Cơ quan đăng ký đầu tư chấp thuận việc góp vốn, mua cổ phần, mua phần vốn góp của nhà đầu tư nước ngoài", required: false, note: "Chỉ nộp nếu có nhà đầu tư nước ngoài/tổ chức kinh tế có vốn đầu tư nước ngoài và thuộc trường hợp phải đăng ký góp vốn theo Luật Đầu tư." },
        { id: "file_danh_sach_thanh_vien_co_dong", label: "Danh sách thành viên (công ty hợp danh/TNHH hai thành viên trở lên) hoặc Danh sách cổ đông sáng lập và cổ đông là nhà đầu tư nước ngoài (công ty cổ phần)", required: true, note: "1 bản chính. Không áp dụng khi chuyển đổi thành công ty TNHH một thành viên." },
        { id: "file_giay_to_phap_ly_thanh_vien", label: "Bản sao giấy tờ pháp lý của thành viên/cổ đông/chủ sở hữu công ty là cá nhân hoặc tổ chức, người đại diện theo pháp luật/theo ủy quyền", required: true, note: "Thành viên/cổ đông/chủ sở hữu là tổ chức nước ngoài: giấy tờ phải hợp pháp hóa lãnh sự." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng, kèm bản sao giấy tờ pháp lý người được ủy quyền. Ủy quyền cho tổ chức: kèm giấy giới thiệu, bản sao hợp đồng dịch vụ, và bản sao giấy tờ pháp lý người được giới thiệu." },
      ],
    },

    "2.002060": {
      procedure: "Đăng ký thay đổi nội dung đăng ký doanh nghiệp đối với công ty nhận sáp nhập (công ty TNHH, công ty cổ phần và công ty hợp danh)",
      code: "2.002060",
      intro:
        "Hồ sơ gốc có 6 nhánh khác nhau tùy nội dung thay đổi (vốn điều lệ; phần vốn góp/tỷ lệ vốn góp; thành viên hợp danh; chủ sở hữu TNHH một thành viên; cổ đông nước ngoài; thành viên TNHH hai thành viên trở lên do có thành viên là tổ chức sáp nhập). Form này gộp chung theo nhánh đã chọn — chọn đúng nội dung thay đổi để biết cần nộp giấy tờ nào. Nộp tại Cơ quan Đăng ký kinh doanh cấp tỉnh nơi công ty nhận sáp nhập đặt trụ sở chính. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Công ty nhận sáp nhập",
          fields: [
            { id: "ten_cong_ty", label: "Tên công ty nhận sáp nhập", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "loai_hinh_cong_ty", label: "Loại hình công ty", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công ty TNHH một thành viên", "Công ty TNHH hai thành viên trở lên", "Công ty cổ phần", "Công ty hợp danh"] },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc, Chủ tịch HĐQT..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Nội dung đăng ký thay đổi",
          fields: [
            { id: "noi_dung_thay_doi", label: "Nội dung đăng ký thay đổi", type: "select", required: true, placeholder: "Chọn nội dung", options: ["Thay đổi vốn điều lệ", "Thay đổi phần vốn góp/tỷ lệ phần vốn góp của thành viên (không đổi thành viên)", "Thay đổi thành viên hợp danh", "Thay đổi chủ sở hữu công ty TNHH một thành viên", "Thay đổi cổ đông là nhà đầu tư nước ngoài", "Thay đổi thành viên công ty TNHH hai thành viên trở lên (do có thành viên là tổ chức sáp nhập)"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "ten_cong_ty_bi_sap_nhap", label: "Tên công ty bị sáp nhập", type: "text", required: true, half: true },
            { id: "co_von_dau_tu_nuoc_ngoai", label: "Có nhà đầu tư nước ngoài thuộc diện phải đăng ký góp vốn theo Luật Đầu tư?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"], hint: "Nếu có, bắt buộc nộp kèm văn bản chấp thuận của Cơ quan đăng ký đầu tư." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị đăng ký thay đổi nội dung đăng ký doanh nghiệp (hoặc Thông báo thay đổi nội dung đăng ký doanh nghiệp)", required: true, note: "1 bản chính." },
        { id: "file_hop_dong_sap_nhap", label: "Hợp đồng sáp nhập (Điều 201 Luật Doanh nghiệp)", required: true, note: "1 bản chính." },
        { id: "file_nghi_quyet_thong_qua_hop_dong_sap_nhap", label: "Nghị quyết/quyết định thông qua hợp đồng sáp nhập của công ty nhận sáp nhập", required: true, note: "Của chủ sở hữu (TNHH 1TV), Hội đồng thành viên (TNHH 2TV+, hợp danh) hoặc Đại hội đồng cổ đông (cổ phần). Bản sao hoặc bản chính." },
        { id: "file_nghi_quyet_cong_ty_bi_sap_nhap", label: "Nghị quyết/quyết định thông qua hợp đồng sáp nhập của công ty bị sáp nhập", required: false, note: "Áp dụng cho một số nhánh nội dung thay đổi (vốn điều lệ, thành viên hợp danh)." },
        { id: "file_danh_sach_thanh_vien_co_dong_thay_doi", label: "Danh sách thành viên/cổ đông sau khi thay đổi", required: false, note: "Phải có chữ ký của thành viên/cổ đông có phần vốn/cổ phần thay đổi, không bắt buộc chữ ký của người không thay đổi." },
        { id: "file_giay_to_gop_von_tang_von", label: "Giấy tờ chứng minh việc góp vốn/mua cổ phần đã thanh toán tương ứng phần vốn điều lệ đăng ký tăng", required: false, note: "Chỉ nộp khi nội dung thay đổi là tăng vốn điều lệ." },
        { id: "file_hop_dong_chuyen_nhuong_tang_cho", label: "Hợp đồng chuyển nhượng/tặng cho phần vốn góp hoặc cổ phần, hoặc giấy tờ chứng minh hoàn tất chuyển nhượng/góp vốn", required: false, note: "Áp dụng khi thay đổi thành viên/cổ đông do chuyển nhượng, tặng cho, hoặc góp vốn của thành viên/cổ đông mới." },
        { id: "file_giay_to_phap_ly_thanh_vien_moi", label: "Giấy tờ pháp lý của tổ chức và văn bản cử người đại diện theo ủy quyền, nếu thành viên/cổ đông/chủ sở hữu mới là tổ chức", required: false, note: "Tổ chức nước ngoài phải hợp pháp hóa lãnh sự." },
        { id: "file_van_ban_chap_thuan_gop_von_nn", label: "Bản sao văn bản của Cơ quan đăng ký đầu tư chấp thuận việc góp vốn, mua cổ phần, mua phần vốn góp của nhà đầu tư nước ngoài", required: false, note: "Chỉ nộp nếu có nhà đầu tư nước ngoài thuộc diện phải đăng ký theo Luật Đầu tư." },
      ],
    },

    "1.002234": {
      procedure: "Sáp nhập công ty luật",
      code: "1.002234",
      intro:
        "Chỉ áp dụng sáp nhập cùng loại hình: công ty luật TNHH vào công ty luật TNHH, hoặc công ty luật hợp danh vào công ty luật hợp danh. Nộp tại Sở Tư pháp nơi công ty luật nhận sáp nhập đăng ký hoạt động, trực tiếp/bưu chính hoặc trực tuyến qua Cổng Dịch vụ công quốc gia. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Công ty luật nhận sáp nhập",
          fields: [
            { id: "ten_cong_ty_nhan_sap_nhap", label: "Tên công ty luật nhận sáp nhập", type: "text", required: true },
            { id: "loai_hinh_cong_ty", label: "Loại hình công ty luật", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công ty luật trách nhiệm hữu hạn", "Công ty luật hợp danh"], hint: "Chỉ được sáp nhập cùng loại hình: TNHH vào TNHH, hợp danh vào hợp danh." },
            { id: "so_giay_dky_hd_nhan_sap_nhap", label: "Số Giấy đăng ký hoạt động", type: "text", required: true, half: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên Giám đốc/Trưởng công ty luật nhận sáp nhập", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Công ty luật bị sáp nhập",
          fields: [
            { id: "ten_cong_ty_bi_sap_nhap", label: "Tên (các) công ty luật bị sáp nhập", type: "text", required: true, hint: "Nếu có nhiều công ty bị sáp nhập, liệt kê tên từng công ty, cách nhau bằng dấu phẩy." },
            { id: "so_giay_dky_hd_bi_sap_nhap", label: "Số Giấy đăng ký hoạt động của (các) công ty bị sáp nhập", type: "text", required: true },
            { id: "ngay_ky_hop_dong_sap_nhap", label: "Ngày ký hợp đồng sáp nhập", type: "date", required: true, half: true },
            { id: "phuong_an_su_dung_lao_dong", label: "Phương án sử dụng lao động", type: "textarea", required: true, placeholder: "Tóm tắt phương án tiếp nhận, sử dụng lao động hiện có của (các) công ty bị sáp nhập" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi", label: "Giấy đề nghị sáp nhập công ty luật (Mẫu TP-LS-28-sđ)", required: true, note: "1 bản chính.", template: "mau-don/_shared/Mau-TP-LS-28-sd.docx" },
        { id: "file_hop_dong_sap_nhap", label: "Hợp đồng sáp nhập công ty luật", required: true, note: "Phải quy định rõ thủ tục, thời hạn, điều kiện sáp nhập; phương án sử dụng lao động; việc kế thừa toàn bộ quyền, nghĩa vụ và lợi ích hợp pháp của các công ty luật bị sáp nhập. Bản chính hoặc bản sao điện tử." },
        { id: "file_gcn_dky_hd_cac_cong_ty", label: "Giấy đăng ký hoạt động của các công ty luật bị sáp nhập và công ty luật nhận sáp nhập", required: true, note: "Bản sao kèm bản chính để đối chiếu, hoặc bản sao có chứng thực." },
      ],
    },

    "1.002218": {
      procedure: "Hợp nhất công ty luật",
      code: "1.002218",
      intro:
        "Kê khai theo Giấy đề nghị hợp nhất công ty luật (Mẫu TP-LS-28-sđ). Nộp tại Sở Tư pháp nơi công ty luật hợp nhất đăng ký hoạt động, trực tiếp/bưu chính hoặc qua Cổng dịch vụ công quốc gia. Chỉ các công ty luật cùng loại hình (TNHH với TNHH, hợp danh với hợp danh) mới được hợp nhất với nhau. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Các công ty luật bị hợp nhất",
          fields: [
            { id: "loai_hinh_cong_ty", label: "Loại hình các công ty luật tham gia hợp nhất", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công ty luật TNHH", "Công ty luật hợp danh"], hint: "Chỉ được hợp nhất giữa các công ty cùng loại hình." },
            { id: "so_luong_cong_ty_hop_nhat", label: "Số lượng công ty luật tham gia hợp nhất", type: "number", min: 0, required: true, half: true, hint: "Tối thiểu 2 công ty." },
            { id: "ten_cac_cong_ty_bi_hop_nhat", label: "Tên các công ty luật bị hợp nhất", type: "textarea", required: true, placeholder: "Mỗi công ty một dòng, kèm địa chỉ trụ sở và số Giấy đăng ký hoạt động" },
          ],
        },
        {
          title: "Công ty luật hợp nhất mới",
          fields: [
            { id: "ten_cong_ty_hop_nhat", label: "Tên công ty luật hợp nhất mới", type: "text", required: true },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ho_ten_nguoi_dung_dau", label: "Họ tên Giám đốc/người đứng đầu công ty luật hợp nhất", type: "text", required: true, half: true },
            { id: "so_chung_chi_hanh_nghe", label: "Số Chứng chỉ hành nghề luật sư", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi_hop_nhat", label: "Giấy đề nghị hợp nhất công ty luật (Mẫu TP-LS-28-sđ)", required: true, note: "1 bản chính.", template: "mau-don/_shared/Mau-TP-LS-28-sd.docx" },
        { id: "file_du_thao_dieu_le", label: "Dự thảo Điều lệ của công ty luật hợp nhất", required: true, note: "1 bản chính." },
        { id: "file_hop_dong_hop_nhat", label: "Hợp đồng hợp nhất công ty luật", required: true, note: "Phải quy định rõ thủ tục, thời hạn, điều kiện hợp nhất; phương án sử dụng lao động; việc kế thừa toàn bộ quyền, nghĩa vụ và lợi ích hợp pháp của các công ty luật bị hợp nhất. Bản chính hoặc bản sao điện tử." },
      ],
    },

    "2.002031": {
      procedure: "Cấp đổi Giấy phép đầu tư, Giấy chứng nhận đầu tư (đồng thời là Giấy chứng nhận đăng ký kinh doanh) hoặc giấy tờ tương đương sang Giấy chứng nhận đăng ký doanh nghiệp, Giấy chứng nhận đăng ký chi nhánh, Giấy chứng nhận đăng ký địa điểm kinh doanh",
      code: "2.002031",
      intro:
        "Áp dụng cho doanh nghiệp đang hoạt động theo Giấy phép đầu tư/Giấy chứng nhận đầu tư (đồng thời là Giấy chứng nhận đăng ký kinh doanh) cũ, cần chuyển sang hoạt động theo Giấy chứng nhận đăng ký doanh nghiệp/chi nhánh/địa điểm kinh doanh. Nộp tại Cơ quan đăng ký kinh doanh cấp tỉnh nơi doanh nghiệp đặt trụ sở chính; nếu chi nhánh/văn phòng đại diện/địa điểm kinh doanh ở khác tỉnh, phải cấp đổi Giấy chứng nhận đăng ký doanh nghiệp trước khi làm thủ tục tại nơi đặt chi nhánh đó. Trực tiếp/bưu chính hoặc trực tuyến qua Cổng thông tin quốc gia về đăng ký doanh nghiệp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin doanh nghiệp",
          fields: [
            { id: "ten_doanh_nghiep", label: "Tên doanh nghiệp", type: "text", required: true, placeholder: "Ghi đúng như trên Giấy phép đầu tư/Giấy chứng nhận đầu tư" },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi_tru_so", label: "Địa chỉ trụ sở chính", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_danh", label: "Chức danh", type: "text", required: true, half: true, placeholder: "Giám đốc, Tổng giám đốc..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Giấy phép/Giấy chứng nhận đầu tư hiện có",
          fields: [
            { id: "so_giay_phep_dau_tu", label: "Số Giấy phép đầu tư / Giấy chứng nhận đầu tư hoặc giấy tờ tương đương", type: "text", required: true, half: true },
            { id: "ngay_cap", label: "Ngày cấp", type: "date", required: true, half: true },
            { id: "co_quan_cap", label: "Cơ quan cấp", type: "text", required: true, half: true },
          ],
        },
        {
          title: "Loại yêu cầu",
          fields: [
            { id: "loai_yeu_cau", label: "Loại yêu cầu", type: "select", required: true, placeholder: "Chọn loại yêu cầu", options: ["Cấp đổi sang Giấy chứng nhận đăng ký doanh nghiệp (không thay đổi nội dung đăng ký kinh doanh)", "Đăng ký/thông báo thay đổi nội dung đăng ký kinh doanh, tạm ngừng/tiếp tục kinh doanh, hoặc thành lập chi nhánh/văn phòng đại diện/địa điểm kinh doanh cùng tỉnh", "Cấp Giấy chứng nhận đăng ký hoạt động chi nhánh/văn phòng đại diện/địa điểm kinh doanh thay thế nội dung trên Giấy phép đầu tư (không đổi nội dung, cùng tỉnh)", "Thay đổi nội dung đăng ký hoạt động, tạm ngừng/tiếp tục hoạt động, hoặc chấm dứt hoạt động chi nhánh/văn phòng đại diện/địa điểm kinh doanh trên Giấy phép đầu tư (cùng tỉnh)"], hint: "Nếu chi nhánh/văn phòng đại diện/địa điểm kinh doanh ở khác tỉnh nơi doanh nghiệp đặt trụ sở, phải cấp đổi Giấy chứng nhận đăng ký doanh nghiệp (mục đầu tiên) trước khi làm thủ tục tại nơi đặt chi nhánh/VPĐD/địa điểm kinh doanh đó." },
            { id: "noi_dung_cu_the_de_nghi", label: "Nội dung cụ thể đề nghị đăng ký/thay đổi/tạm ngừng/chấm dứt", type: "textarea", required: true, placeholder: "Mô tả rõ nội dung tương ứng: địa chỉ, ngành nghề, người đại diện, vốn điều lệ, thành viên, thời gian tạm ngừng..." },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi_bo_sung_capnhat", label: "Văn bản đề nghị bổ sung, cập nhật thông tin đăng ký doanh nghiệp", required: true, note: "1 bản chính." },
        { id: "file_gp_dau_tu_gcn_dau_tu", label: "Bản sao Giấy phép đầu tư, Giấy chứng nhận đầu tư (đồng thời là Giấy chứng nhận đăng ký kinh doanh) hoặc giấy tờ có giá trị pháp lý tương đương", required: true, note: "Có thể bỏ qua nếu Cơ quan đăng ký kinh doanh khai thác được từ Cơ sở dữ liệu quốc gia về đăng ký doanh nghiệp/hợp tác xã." },
        { id: "file_gcn_dang_ky_thue_dn", label: "Bản sao Giấy chứng nhận đăng ký thuế của doanh nghiệp", required: true, note: "Bản sao." },
        { id: "file_van_ban_de_nghi_bo_sung_capnhat_cn_vpdd", label: "Văn bản đề nghị bổ sung, cập nhật thông tin đăng ký hoạt động chi nhánh, văn phòng đại diện, địa điểm kinh doanh", required: false, note: "Chỉ áp dụng khi đề nghị cấp Giấy chứng nhận đăng ký hoạt động chi nhánh/VPĐD/địa điểm kinh doanh thay thế nội dung trên Giấy phép đầu tư." },
        { id: "file_gcn_dang_ky_hd_cn_vpdd_dau_tu", label: "Bản sao Giấy chứng nhận đăng ký hoạt động chi nhánh, văn phòng đại diện do Cơ quan đăng ký đầu tư cấp", required: false, note: "Chỉ áp dụng nếu chi nhánh, văn phòng đại diện đang hoạt động theo giấy này." },
        { id: "file_gcn_dang_ky_thue_cn_vpdd", label: "Bản sao Giấy chứng nhận đăng ký thuế của chi nhánh, văn phòng đại diện", required: false, note: "Chỉ áp dụng khi có yêu cầu liên quan đến chi nhánh, văn phòng đại diện." },
        { id: "file_ho_so_theo_noi_dung_tuong_ung", label: "Hồ sơ tương ứng với nội dung đăng ký cụ thể (thay đổi địa chỉ/tên/vốn điều lệ/thành viên/người đại diện, thông báo ngành nghề, tạm ngừng/tiếp tục kinh doanh, thành lập/thay đổi/chấm dứt hoạt động chi nhánh-VPĐD-địa điểm kinh doanh...)", required: true, note: "Chuẩn bị theo đúng thủ tục đăng ký doanh nghiệp tương ứng với nội dung đã chọn ở trên — ví dụ: thủ tục thay đổi địa chỉ trụ sở, thủ tục tạm ngừng kinh doanh..." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng, kèm bản sao giấy tờ pháp lý người được ủy quyền. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },

    "2.002029": {
      procedure: "Thông báo tạm ngừng kinh doanh, tiếp tục kinh doanh trước thời hạn đã thông báo (doanh nghiệp, chi nhánh, văn phòng đại diện, địa điểm kinh doanh)",
      code: "2.002029",
      intro:
        "Gửi hồ sơ thông báo đến Cơ quan Đăng ký kinh doanh cấp tỉnh chậm nhất 03 ngày làm việc trước ngày tạm ngừng/tiếp tục kinh doanh, hoạt động. Mỗi lần thông báo tạm ngừng không được quá 12 tháng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Doanh nghiệp / chi nhánh / văn phòng đại diện / địa điểm kinh doanh",
          fields: [
            { id: "loai_doi_tuong", label: "Đối tượng thông báo", type: "select", required: true, half: true, placeholder: "Chọn đối tượng", options: ["Doanh nghiệp", "Chi nhánh", "Văn phòng đại diện", "Địa điểm kinh doanh"] },
            { id: "ten_doi_tuong", label: "Tên doanh nghiệp/chi nhánh/văn phòng đại diện/địa điểm kinh doanh", type: "text", required: true, half: true },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: true, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?", hint: "10 chữ số (13 nếu là chi nhánh/đơn vị phụ thuộc)." },
            { id: "dia_chi", label: "Địa chỉ trụ sở", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Nội dung thông báo",
          fields: [
            { id: "loai_thong_bao", label: "Loại thông báo", type: "select", required: true, placeholder: "Chọn loại thông báo", options: ["Tạm ngừng kinh doanh/hoạt động", "Tiếp tục kinh doanh/hoạt động trước thời hạn đã thông báo"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "tu_ngay", label: "Từ ngày (nếu tạm ngừng)", type: "date", required: false, half: true },
            { id: "den_ngay", label: "Đến ngày (nếu tạm ngừng)", type: "date", required: false, half: true, hint: "Thời hạn tạm ngừng mỗi lần thông báo không quá 12 tháng." },
            { id: "ngay_tiep_tuc", label: "Ngày tiếp tục kinh doanh/hoạt động (nếu tiếp tục trước hạn)", type: "date", required: false, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_thong_bao_tam_ngung", label: "Thông báo tạm ngừng kinh doanh, tạm ngừng hoạt động", required: false, note: "Chỉ nộp nếu loại thông báo là tạm ngừng kinh doanh/hoạt động. 1 bản chính." },
        { id: "file_thong_bao_tiep_tuc", label: "Thông báo tiếp tục kinh doanh, tiếp tục hoạt động trước thời hạn đã thông báo", required: false, note: "Chỉ nộp nếu loại thông báo là tiếp tục kinh doanh/hoạt động trước hạn. 1 bản chính." },
        { id: "file_nghi_quyet_tam_ngung", label: "Nghị quyết/quyết định của chủ sở hữu (TNHH 1TV), Hội đồng thành viên (TNHH 2TV+/hợp danh) hoặc Hội đồng quản trị (cổ phần) về việc tạm ngừng kinh doanh", required: false, note: "Chỉ áp dụng khi doanh nghiệp thông báo tạm ngừng kinh doanh — không áp dụng cho chi nhánh, văn phòng đại diện, địa điểm kinh doanh." },
        { id: "file_van_ban_uy_quyen_thu_tuc", label: "Văn bản/hợp đồng ủy quyền cho cá nhân hoặc tổ chức thực hiện thủ tục đăng ký (nếu có người khác nộp hồ sơ thay)", required: false, note: "Ủy quyền cho cá nhân: văn bản ủy quyền không cần công chứng, kèm bản sao căn cước nếu chưa có tài khoản định danh điện tử. Ủy quyền cho tổ chức: kèm bản sao hợp đồng dịch vụ và giấy giới thiệu/văn bản phân công nhiệm vụ." },
      ],
    },
    "1.004222": {
      procedure: "Đăng ký thường trú",
      code: "1.004222",
      intro:
        "Kê khai theo Tờ khai thay đổi thông tin cư trú (Mẫu CT01, Thông tư 53/2025/TT-BCA). Nộp tại Công an cấp xã, giải quyết trong 07 ngày làm việc; lệ phí 10.000 đồng trực tuyến, 20.000 đồng trực tiếp, một số diện được miễn. Giấy tờ cần nộp phụ thuộc diện đăng ký bạn chọn bên dưới. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đăng ký thường trú",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước. Thông tin phải đã có trong Cơ sở dữ liệu quốc gia về dân cư." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "loai_to_khai", label: "Tờ khai sử dụng", type: "select", required: true, half: true, placeholder: "Chọn tờ khai", options: ["Mẫu CT01 — công dân Việt Nam", "Mẫu CT02 — người Việt Nam định cư ở nước ngoài không có hộ chiếu Việt Nam còn giá trị"] },
            { id: "noi_thuong_tru_hien_tai", label: "Nơi thường trú hiện tại (nếu có)", type: "text", required: false, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Nơi đề nghị đăng ký thường trú",
          fields: [
            { id: "dien_dang_ky", label: "Diện đăng ký thường trú", type: "select", required: true, placeholder: "Chọn diện đăng ký", options: ["Chỗ ở hợp pháp thuộc quyền sở hữu của mình", "Chỗ ở hợp pháp không thuộc quyền sở hữu của mình (khoản 2 Điều 20 Luật Cư trú)", "Chỗ ở hợp pháp do thuê, mượn, ở nhờ", "Cơ sở tín ngưỡng, cơ sở tôn giáo có công trình phụ trợ là nhà ở", "Cơ sở trợ giúp xã hội hoặc hộ gia đình nhận chăm sóc, nuôi dưỡng", "Phương tiện dùng vào mục đích để ở", "Nơi đơn vị đóng quân, nhà ở công vụ trong Công an nhân dân, Quân đội nhân dân"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "noi_thuong_tru", label: "Nơi đề nghị đăng ký thường trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố", hint: "Ghi theo đơn vị hành chính hiện hành sau sắp xếp từ 01/7/2025." },
            { id: "ho_ten_chu_ho", label: "Họ tên chủ hộ nơi đến", type: "text", required: false, half: true },
            { id: "so_dinh_danh_chu_ho", label: "Số định danh của chủ hộ", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "quan_he_chu_ho", label: "Quan hệ với chủ hộ", type: "text", required: false, half: true, placeholder: "Vợ, chồng, con, cha, mẹ, cháu, người thuê nhà..." },
            { id: "dien_tich_binh_quan", label: "Diện tích nhà ở bình quân (m²/người)", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 12", inputmode: "numeric", hint: "Chỉ cần với diện thuê, mượn, ở nhờ — phải đạt mức tối thiểu do Hội đồng nhân dân tỉnh, thành phố quy định." },
            { id: "thanh_vien_cung_dang_ky", label: "Những người cùng đăng ký thường trú (nếu có)", type: "textarea", required: false, placeholder: "Mỗi người một dòng: họ tên — ngày sinh — số định danh — quan hệ với người đăng ký", hint: "Trẻ em phải đăng ký cư trú trong tối đa 60 ngày kể từ ngày đăng ký khai sinh. Trẻ mới sinh đăng ký thường trú lần đầu KHÔNG phải xuất trình Giấy khai sinh; người cao tuổi, người chưa thành niên đã có ngày tháng năm sinh trong Cơ sở dữ liệu quốc gia về dân cư cũng không phải xuất trình giấy tờ chứng minh." },
            { id: "y_kien_dong_y", label: "Người đồng ý cho đăng ký thường trú (nếu có)", type: "text", required: false, placeholder: "Họ tên chủ hộ / chủ sở hữu chỗ ở đã ghi ý kiến đồng ý trong tờ khai", hint: "Chỗ ở có nhiều chủ sở hữu thì chỉ cần ý kiến đồng ý của ít nhất một chủ sở hữu." },
          ],
        },
      ],
      uploads: [
        { id: "file_ct01", label: "Tờ khai thay đổi thông tin cư trú (Mẫu CT01 hoặc CT02, Thông tư 53/2025/TT-BCA)", required: true, template: "mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc", note: "Bản đã điền và ký, có ý kiến đồng ý của chủ hộ/chủ sở hữu chỗ ở nếu thuộc trường hợp phải có. 1 bản chính." },
        { id: "file_cho_o_hop_phap", label: "Giấy tờ chứng minh chỗ ở hợp pháp", required: false, note: "Chỉ nộp khi không khai thác được thông tin trong căn cước điện tử, VNeID hoặc Cơ sở dữ liệu quốc gia về dân cư/đất đai." },
        { id: "file_quan_he_nhan_than", label: "Giấy tờ chứng minh quan hệ nhân thân với chủ hộ, thành viên hộ gia đình", required: false, note: "1 bản chính. Chỉ với diện chỗ ở không thuộc quyền sở hữu của mình, khi không khai thác được thông tin điện tử." },
        { id: "file_hop_dong_thue", label: "Hợp đồng, văn bản cho thuê, cho mượn, cho ở nhờ đã công chứng hoặc chứng thực", required: false, note: "Chỉ nộp với diện thuê, mượn, ở nhờ. 1 bản chính." },
        { id: "file_dien_tich_nha_o", label: "Giấy tờ chứng minh đủ diện tích nhà ở để đăng ký thường trú", required: false, note: "Chỉ nộp với diện thuê, mượn, ở nhờ và khi không khai thác được thông tin điện tử." },
        { id: "file_xac_nhan_phuong_tien", label: "Văn bản xác nhận của UBND cấp xã về nơi phương tiện đậu, đỗ thường xuyên và việc dùng phương tiện vào mục đích để ở", required: false, note: "Chỉ nộp với diện đăng ký tại phương tiện." },
        { id: "file_dang_ky_phuong_tien", label: "Giấy chứng nhận đăng ký phương tiện và giấy chứng nhận an toàn kỹ thuật, bảo vệ môi trường của phương tiện", required: false, note: "Chỉ nộp với diện đăng ký tại phương tiện thuộc đối tượng phải đăng ký, đăng kiểm. 1 bản chính." },
        { id: "file_cham_soc_nuoi_duong", label: "Giấy tờ, tài liệu xác nhận về việc chăm sóc, nuôi dưỡng, trợ giúp", required: false, note: "Chỉ nộp với diện đăng ký tại cơ sở trợ giúp xã hội hoặc hộ gia đình nhận chăm sóc, nuôi dưỡng. 1 bản chính." },
        { id: "file_de_nghi_co_so_tro_giup", label: "Văn bản đề nghị của người đứng đầu cơ sở trợ giúp xã hội", required: false, note: "Chỉ nộp khi đăng ký thường trú tại cơ sở trợ giúp xã hội. 1 bản chính." },
        { id: "file_xac_nhan_co_so_ton_giao", label: "Văn bản xác nhận của UBND cấp xã về việc cơ sở tín ngưỡng, cơ sở tôn giáo có công trình phụ trợ là nhà ở", required: false, note: "Chỉ nộp với diện đăng ký tại cơ sở tín ngưỡng, cơ sở tôn giáo." },
        { id: "file_giay_to_ton_giao", label: "Giấy tờ chứng minh là nhà tu hành, chức sắc, chức việc, người hoạt động tôn giáo hoặc người đại diện cơ sở tín ngưỡng", required: false, note: "Chỉ nộp với người quy định tại điểm a, điểm b khoản 4 Điều 20 Luật Cư trú. 1 bản chính." },
        { id: "file_gioi_thieu_don_vi", label: "Giấy giới thiệu đăng ký thường trú của đơn vị (Công an nhân dân, Quân đội nhân dân)", required: false, note: "Nộp trong hai trường hợp: (1) đăng ký thường trú TẠI đơn vị đóng quân, nhà ở công vụ — Quân đội dùng giấy giới thiệu của đơn vị cấp trung đoàn và tương đương trở lên, Công an dùng giấy giới thiệu của Thủ trưởng đơn vị quản lý trực tiếp ghi rõ đơn vị có chỗ ở cho cán bộ chiến sĩ; (2) sĩ quan, quân nhân chuyên nghiệp, công nhân công an, viên chức quốc phòng đã đăng ký thường trú tại đơn vị đóng quân nay chuyển RA chỗ ở hợp pháp mới bên ngoài — vẫn phải kèm giấy giới thiệu của đơn vị đang công tác." },
        { id: "file_ho_chieu_quoc_tich", label: "Hộ chiếu Việt Nam còn giá trị sử dụng hoặc giấy tờ chứng minh quốc tịch Việt Nam", required: false, note: "Chỉ nộp với người Việt Nam định cư ở nước ngoài còn quốc tịch Việt Nam." },
        { id: "file_quyet_dinh_quoc_tich", label: "Quyết định của Chủ tịch nước cho nhập/trở lại quốc tịch Việt Nam", required: false, note: "Chỉ nộp khi người nước ngoài được nhập quốc tịch hoặc người gốc Việt Nam được trở lại quốc tịch Việt Nam đăng ký thường trú lần đầu, trừ trường hợp đã khai thác được thông tin trong Cơ sở dữ liệu quốc tịch." },
        { id: "file_chung_minh_mien_le_phi", label: "Giấy tờ chứng minh thuộc diện được miễn lệ phí đăng ký cư trú", required: false, note: "Chỉ xuất trình nếu bạn thuộc diện được miễn lệ phí theo Điều 4 Thông tư 75/2022/TT-BTC (sửa đổi bởi Thông tư 71/2025/TT-BTC)." },
      ],
    },

    "2.000528": {
      procedure: "Thủ tục đăng ký khai sinh có yếu tố nước ngoài",
      code: "2.000528",
      intro:
        "Kê khai theo Tờ khai đăng ký khai sinh (Thông tư 04/2020/TT-BTP). Nộp tại Trung tâm Phục vụ hành chính công, Ủy ban nhân dân cấp xã giải quyết trong 01 ngày làm việc; lệ phí do Hội đồng nhân dân tỉnh, thành phố quyết định (miễn cho gia đình có công với cách mạng, hộ nghèo, người khuyết tật). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường, tỉnh/thành phố hoặc tên nước nếu sinh ở nước ngoài" },
            { id: "sinh_tai_nuoc_ngoai", label: "Trẻ em sinh ra ở nước ngoài?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không — sinh tại Việt Nam", "Có — sinh tại nước ngoài, chưa đăng ký khai sinh ở nước ngoài, nay về cư trú tại Việt Nam"] },
            { id: "quoc_tich_tre", label: "Quốc tịch lựa chọn cho trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Nước ngoài (theo quốc tịch của cha hoặc mẹ)"], hint: "Chỉ khi chọn quốc tịch Việt Nam thì hệ thống mới cấp Số định danh cá nhân cho trẻ." },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "me_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Người Việt Nam ghi số định danh 12 chữ số; người nước ngoài ghi số hộ chiếu kèm nước cấp." },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc địa chỉ ở nước ngoài" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: false },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "cha_quoc_tich", label: "Quốc tịch", type: "text", required: false, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của cha", type: "text", required: false, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: false, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc địa chỉ ở nước ngoài" },
            { id: "thong_tin_ket_hon", label: "Giấy chứng nhận kết hôn của cha, mẹ (nếu đã đăng ký kết hôn)", type: "text", required: false, placeholder: "Số giấy chứng nhận — ngày cấp — cơ quan cấp", hint: "Cơ quan hộ tịch tự tra cứu tình trạng hôn nhân từ thông tin này, bạn không phải nộp bản giấy." },
          ],
        },
        {
          title: "Người đi đăng ký khai sinh",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh", required: true, note: "1 bản chính." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công, không cần tải tệp này." },
        { id: "file_chung_sinh_nuoc_ngoai", label: "Giấy chứng sinh hoặc giấy tờ do cơ quan có thẩm quyền nước ngoài cấp xác nhận việc sinh và quan hệ mẹ - con", required: false, note: "Chỉ nộp khi trẻ em sinh ra ở nước ngoài." },
        { id: "file_thoa_thuan_quoc_tich", label: "Văn bản thỏa thuận của cha, mẹ về việc lựa chọn quốc tịch cho con", required: false, note: "Bắt buộc khi cha hoặc mẹ hoặc cả hai là người nước ngoài. 1 bản chính." },
        { id: "file_xac_nhan_quoc_tich_nuoc_ngoai", label: "Xác nhận của cơ quan có thẩm quyền nước ngoài về việc trẻ có quốc tịch nước đó", required: false, note: "Chỉ nộp khi cha, mẹ lựa chọn quốc tịch nước ngoài cho con." },
        { id: "file_nhap_canh_cu_tru", label: "Giấy tờ chứng minh trẻ em nhập cảnh hợp pháp và văn bản xác nhận của cơ quan công an về việc trẻ đang cư trú tại Việt Nam", required: false, note: "Chỉ áp dụng khi trẻ sinh ra ở nước ngoài, có cha hoặc mẹ (hoặc cả hai) là công dân Việt Nam, chưa đăng ký khai sinh ở nước ngoài, nay về cư trú tại Việt Nam." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền được chứng thực", required: false, note: "Chỉ nộp khi ủy quyền cho người khác đi đăng ký khai sinh." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký khai sinh", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân, căn cước điện tử hoặc giấy tờ có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.001695": {
      procedure: "Thủ tục đăng ký khai sinh kết hợp đăng ký nhận cha, mẹ, con có yếu tố nước ngoài",
      code: "1.001695",
      intro:
        "Làm một lần cả hai việc: đăng ký khai sinh và đăng ký nhận cha, mẹ, con. Nộp tại Trung tâm Phục vụ hành chính công, giải quyết trong 10 ngày — trong đó có 05 ngày làm việc niêm yết việc nhận cha, mẹ, con tại trụ sở Ủy ban nhân dân cấp xã. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường, tỉnh/thành phố hoặc tên nước nếu sinh ở nước ngoài" },
            { id: "sinh_tai_nuoc_ngoai", label: "Trẻ em sinh ra ở nước ngoài?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không — sinh tại Việt Nam", "Có — sinh tại nước ngoài, chưa đăng ký khai sinh ở nước ngoài, nay về cư trú tại Việt Nam"] },
            { id: "quoc_tich_tre", label: "Quốc tịch lựa chọn cho trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Nước ngoài (theo quốc tịch của cha hoặc mẹ)"], hint: "Chỉ khi chọn quốc tịch Việt Nam thì hệ thống mới cấp Số định danh cá nhân cho trẻ." },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "me_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Người Việt Nam ghi số định danh 12 chữ số; người nước ngoài ghi số hộ chiếu kèm nước cấp." },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc địa chỉ ở nước ngoài" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: true },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "cha_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của cha", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc địa chỉ ở nước ngoài" },
          ],
        },
        {
          title: "Nội dung đăng ký nhận cha, mẹ, con",
          fields: [
            { id: "quan_he_nhan", label: "Quan hệ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn quan hệ", options: ["Cha nhận con", "Mẹ nhận con", "Cha và mẹ cùng nhận con"], hint: "Việc nhận cha, mẹ, con được niêm yết 05 ngày làm việc tại UBND cấp xã nơi giải quyết và nơi thường trú của người được nhận." },
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người nhận cha/mẹ cho con", type: "text", required: true, half: true },
            { id: "nguoi_nhan_quoc_tich", label: "Quốc tịch của người nhận", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "nguoi_nhan_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của người nhận", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "nguoi_nhan_noi_cu_tru", label: "Nơi cư trú của người nhận", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc địa chỉ ở nước ngoài" },
            { id: "loai_chung_cu", label: "Chứng cứ chứng minh quan hệ cha, mẹ, con", type: "select", required: true, placeholder: "Chọn loại chứng cứ", options: ["Văn bản của cơ quan y tế, cơ quan giám định xác nhận quan hệ cha con, mẹ con (kết quả giám định ADN)", "Văn bản cam đoan của các bên, có ít nhất hai người làm chứng"], hint: "Chỉ dùng văn bản cam đoan khi không có chứng cứ nêu trên. Cam đoan không đúng sự thật thì kết quả đăng ký hộ tịch bị hủy bỏ." },
            { id: "nguoi_lam_chung", label: "Hai người làm chứng (nếu dùng văn bản cam đoan)", type: "textarea", required: false, placeholder: "Mỗi người một dòng: họ tên — số định danh/hộ chiếu — nơi cư trú — quan hệ với các bên", hint: "Bắt buộc có ít nhất hai người làm chứng khi không có chứng cứ y tế, giám định." },
          ],
        },
        {
          title: "Người đi đăng ký",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh, Trích lục nhận cha, mẹ, con đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công, không cần tải tệp này." },
        { id: "file_to_khai_nhan_cha_me_con", label: "Tờ khai đăng ký nhận cha, mẹ, con theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh", required: true, note: "1 bản chính." },
        { id: "file_chung_cu_quan_he", label: "Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan có thẩm quyền trong nước, nước ngoài xác nhận quan hệ cha con, mẹ con", required: false, note: "01 bản chính. Chứng cứ chính chứng minh quan hệ cha, mẹ, con, ví dụ kết quả giám định ADN." },
        { id: "file_cam_doan_quan_he", label: "Văn bản cam đoan của các bên nhận cha, mẹ, con, có ít nhất hai người làm chứng", required: false, note: "Chỉ nộp khi không có chứng cứ chứng minh quan hệ cha, mẹ, con nêu trên." },
        { id: "file_chung_sinh_nuoc_ngoai", label: "Giấy chứng sinh hoặc giấy tờ do cơ quan có thẩm quyền nước ngoài cấp xác nhận việc sinh và quan hệ mẹ - con", required: false, note: "Chỉ nộp khi trẻ em sinh ra ở nước ngoài." },
        { id: "file_thoa_thuan_quoc_tich", label: "Văn bản thỏa thuận của cha, mẹ về việc lựa chọn quốc tịch cho con", required: false, note: "Bắt buộc khi cha hoặc mẹ hoặc cả hai là người nước ngoài. 1 bản chính." },
        { id: "file_xac_nhan_quoc_tich_nuoc_ngoai", label: "Xác nhận của cơ quan có thẩm quyền nước ngoài về việc trẻ có quốc tịch nước đó", required: false, note: "Chỉ nộp khi cha, mẹ lựa chọn quốc tịch nước ngoài cho con." },
        { id: "file_ho_chieu_nguoi_nuoc_ngoai", label: "Bản sao hộ chiếu hoặc giấy tờ có giá trị thay hộ chiếu của người nước ngoài", required: false, note: "Bắt buộc khi việc nhận cha, mẹ, con giữa công dân Việt Nam với người nước ngoài hoặc giữa người nước ngoài với nhau — dùng để chứng minh nhân thân." },
        { id: "file_nhap_canh_cu_tru", label: "Giấy tờ chứng minh trẻ em nhập cảnh hợp pháp và văn bản xác nhận của cơ quan công an về việc trẻ đang cư trú tại Việt Nam", required: false, note: "Chỉ áp dụng khi trẻ sinh ra ở nước ngoài, có cha hoặc mẹ (hoặc cả hai) là công dân Việt Nam, chưa đăng ký khai sinh ở nước ngoài, nay về cư trú tại Việt Nam." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân, căn cước điện tử hoặc giấy tờ có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.001020": {
      procedure: "Thủ tục đăng ký khai sinh cho trẻ em sinh ra ở nước ngoài và có quốc tịch Việt Nam",
      code: "1.001020",
      intro:
        "Nộp tại Cơ quan đại diện Việt Nam ở nước ngoài phụ trách khu vực lãnh sự nơi cha hoặc mẹ cư trú hoặc nơi trẻ em sinh ra. Giải quyết ngay trong ngày; nhận sau 15 giờ thì trả kết quả ngày làm việc tiếp theo. Lệ phí 5 USD. Chỉ áp dụng khi trẻ chưa đăng ký khai sinh ở nước ngoài. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "noi_sinh", label: "Nơi sinh ở nước ngoài", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, thành phố, tên nước" },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
            { id: "co_quan_dai_dien", label: "Cơ quan đại diện Việt Nam nơi nộp hồ sơ", type: "text", required: true, placeholder: "Ví dụ: Đại sứ quán Việt Nam tại Nhật Bản" },
            { id: "truong_hop_quoc_tich", label: "Quốc tịch của cha, mẹ", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Cả cha và mẹ đều là công dân Việt Nam", "Cha hoặc mẹ là công dân Việt Nam, người kia là người nước ngoài"] },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "me_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Người Việt Nam ghi số định danh 12 chữ số; người nước ngoài ghi số hộ chiếu kèm nước cấp." },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, placeholder: "Địa chỉ ở nước ngoài hoặc tại Việt Nam", hint: "Dùng để xác định Cơ quan đại diện có thẩm quyền tiếp nhận." },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: false },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "cha_quoc_tich", label: "Quốc tịch", type: "text", required: false, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu của cha", type: "text", required: false, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: false, placeholder: "Địa chỉ ở nước ngoài hoặc tại Việt Nam" },
            { id: "thong_tin_ket_hon", label: "Giấy chứng nhận kết hôn của cha, mẹ (nếu đã đăng ký kết hôn)", type: "text", required: false, placeholder: "Số giấy chứng nhận — ngày cấp — cơ quan cấp", hint: "Cả cha và mẹ là công dân Việt Nam, có số định danh, đã đăng ký kết hôn tại cơ quan Việt Nam và Cơ quan đại diện đã kết nối Cơ sở dữ liệu hộ tịch điện tử thì không phải xuất trình giấy kết hôn." },
            { id: "truong_hop_nhan_con", label: "Trường hợp đặc biệt về quan hệ cha - con", type: "select", required: false, placeholder: "Chọn nếu thuộc trường hợp", options: ["Không thuộc trường hợp nào", "Người cha đề nghị làm thủ tục nhận con cùng lúc với đăng ký khai sinh", "Con do người vợ sinh ra trước thời điểm đăng ký kết hôn, vợ chồng có văn bản thừa nhận là con chung"], hint: "Trường hợp thứ hai: Cơ quan đại diện cấp đồng thời Trích lục đăng ký nhận cha, mẹ, con và Giấy khai sinh. Trường hợp thứ ba: thông tin người cha được ghi ngay vào Giấy khai sinh, không phải làm thủ tục nhận cha, con." },
          ],
        },
        {
          title: "Người đi đăng ký khai sinh",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "Kèm mã quốc gia nếu ở nước ngoài, ví dụ +81..." },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cơ quan đại diện", "Qua dịch vụ bưu chính", "Trực tuyến (chỉ khi Cơ quan đại diện đã triển khai)"] },
            { id: "ngon_ngu_giay_to", label: "Giấy tờ trong hồ sơ bằng tiếng nước ngoài?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không — toàn bộ bằng tiếng Việt", "Có — cần bản dịch sang tiếng Việt hoặc tiếng Anh"] },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh hoặc giấy tờ do cơ quan có thẩm quyền nước ngoài cấp xác nhận việc sinh và quan hệ mẹ - con", required: true, note: "1 bản chính và 1 bản sao." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu (Phụ lục Thông tư 04/2020/TT-BTP)", required: false, note: "Bắt buộc khi nộp hồ sơ theo hình thức trực tiếp. 1 bản chính và 1 bản sao." },
        { id: "file_thoa_thuan_quoc_tich", label: "Văn bản của cha, mẹ thỏa thuận lựa chọn quốc tịch Việt Nam cho con", required: false, note: "Bắt buộc khi cha hoặc mẹ là công dân Việt Nam còn người kia là người nước ngoài." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của cha, mẹ chứng minh nhân thân và quốc tịch", required: false, note: "Hộ chiếu hoặc giấy tờ thay thế hộ chiếu, chứng minh nhân dân, thẻ căn cước công dân, thẻ căn cước hoặc giấy tờ khác có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh nơi cư trú của cha hoặc mẹ", required: false, note: "Chỉ nộp khi cơ quan không khai thác được thông tin cư trú; dùng để xác định Cơ quan đại diện có thẩm quyền." },
        { id: "file_ket_hon", label: "Giấy tờ chứng minh quan hệ hôn nhân của cha, mẹ", required: false, note: "Chỉ nộp nếu cha, mẹ đã đăng ký kết hôn." },
        { id: "file_van_ban_nhan_con", label: "Văn bản của vợ chồng thừa nhận là con chung hoặc giấy tờ đề nghị nhận con của người cha", required: false, note: "Chỉ nộp khi thuộc trường hợp đặc biệt về quan hệ cha - con đã chọn ở trên." },
        { id: "file_ban_dich", label: "Bản dịch sang tiếng Việt hoặc tiếng Anh của giấy tờ bằng tiếng nước ngoài", required: false, note: "Giấy tờ do cơ quan có thẩm quyền nước sở tại cấp KHÔNG phải hợp pháp hóa lãnh sự; giấy tờ do nước thứ ba cấp thì phải hợp pháp hóa theo quy định." },
      ],
    },

    "1.000689": {
      procedure: "Thủ tục đăng ký khai sinh kết hợp đăng ký nhận cha, mẹ, con",
      code: "1.000689",
      intro:
        "Làm một lần cả hai việc: đăng ký khai sinh và đăng ký nhận cha, mẹ, con. Nộp tại Trung tâm Phục vụ hành chính công, Ủy ban nhân dân cấp xã giải quyết trong 03 ngày. Kết quả gồm Giấy khai sinh và Trích lục đăng ký nhận cha, mẹ, con. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường, tỉnh/thành phố" },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_so_dinh_danh", label: "Số định danh cá nhân của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: true },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "cha_so_dinh_danh", label: "Số định danh cá nhân của cha", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Nội dung đăng ký nhận cha, mẹ, con",
          fields: [
            { id: "quan_he_nhan", label: "Quan hệ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn quan hệ", options: ["Cha nhận con", "Mẹ nhận con", "Cha và mẹ cùng nhận con"] },
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người nhận cha/mẹ cho con", type: "text", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân của người nhận", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "nguoi_nhan_noi_cu_tru", label: "Nơi cư trú của người nhận", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "loai_chung_cu", label: "Chứng cứ chứng minh quan hệ cha, mẹ, con", type: "select", required: true, placeholder: "Chọn loại chứng cứ", options: ["Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con (kết quả giám định ADN)", "Văn bản cam đoan của các bên, có ít nhất hai người làm chứng"], hint: "Chỉ dùng văn bản cam đoan khi không có văn bản nêu trên. Cam đoan không đúng sự thật thì kết quả đăng ký hộ tịch bị hủy bỏ." },
            { id: "nguoi_lam_chung", label: "Hai người làm chứng (nếu dùng văn bản cam đoan)", type: "textarea", required: false, placeholder: "Mỗi người một dòng: họ tên — số định danh — nơi cư trú — quan hệ với các bên", hint: "Bắt buộc có ít nhất hai người làm chứng khi không có chứng cứ y tế, giám định." },
          ],
        },
        {
          title: "Người đi đăng ký",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh, Trích lục nhận cha, mẹ, con đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh", required: true, note: "1 bản chính." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công, không cần tải tệp này." },
        { id: "file_to_khai_nhan_cha_me_con", label: "Tờ khai đăng ký nhận cha, mẹ, con theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_chung_cu_quan_he", label: "Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con", required: false, note: "01 bản chính. Chứng cứ chính chứng minh quan hệ cha, mẹ, con, ví dụ kết quả giám định ADN." },
        { id: "file_cam_doan_quan_he", label: "Văn bản cam đoan của các bên nhận cha, mẹ, con, có ít nhất hai người làm chứng", required: false, note: "Chỉ nộp khi không có văn bản của cơ quan y tế, cơ quan giám định nêu trên." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân, căn cước điện tử hoặc giấy tờ có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.000110": {
      procedure: "Thủ tục đăng ký khai sinh có yếu tố nước ngoài tại khu vực biên giới",
      code: "1.000110",
      intro:
        "Áp dụng khi công dân Việt Nam và công dân nước láng giềng đều thường trú ở khu vực biên giới. Kê khai theo Tờ khai đăng ký khai sinh, nộp tại Ủy ban nhân dân cấp xã nơi công dân Việt Nam thường trú, giải quyết trong 01 ngày. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường biên giới, tỉnh/thành phố" },
            { id: "quoc_tich_tre", label: "Quốc tịch lựa chọn cho trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quốc tịch", options: ["Việt Nam", "Quốc tịch nước láng giềng (theo quốc tịch của cha hoặc mẹ)"], hint: "Chỉ khi chọn quốc tịch Việt Nam thì hệ thống mới cấp Số định danh cá nhân cho trẻ. Chọn quốc tịch nước ngoài thì phải có xác nhận của cơ quan có thẩm quyền nước đó." },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
            { id: "mang_thai_ho", label: "Trẻ em sinh ra do mang thai hộ?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có — sinh ra do mang thai hộ"] },
          ],
        },
        {
          title: "Trường hợp biên giới",
          fields: [
            { id: "ben_nuoc_lang_gieng", label: "Ai là công dân nước láng giềng?", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Người cha là công dân nước láng giềng, người mẹ là công dân Việt Nam", "Người mẹ là công dân nước láng giềng, người cha là công dân Việt Nam"] },
            { id: "xa_bien_gioi_viet_nam", label: "Xã/phường biên giới nơi công dân Việt Nam thường trú", type: "text", required: true, placeholder: "Xã/phường, tỉnh/thành phố", hint: "Đây là căn cứ xác định Ủy ban nhân dân cấp xã có thẩm quyền đăng ký khai sinh." },
            { id: "noi_thuong_tru_lang_gieng", label: "Nơi thường trú ở khu vực biên giới của công dân nước láng giềng", type: "text", required: true, placeholder: "Bản/xã, huyện, tỉnh và tên nước láng giềng" },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước láng giềng" },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "me_giay_to_tuy_than", label: "Số định danh cá nhân / số giấy tờ tùy thân của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Công dân Việt Nam ghi số định danh 12 chữ số; công dân nước láng giềng ghi số giấy tờ tùy thân kèm nước cấp." },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, placeholder: "Số nhà/bản, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: true },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "cha_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước láng giềng" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_giay_to_tuy_than", label: "Số định danh cá nhân / số giấy tờ tùy thân của cha", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: true, placeholder: "Số nhà/bản, xã/phường, tỉnh/thành phố" },
            { id: "thong_tin_ket_hon", label: "Giấy chứng nhận kết hôn của cha, mẹ (nếu đã đăng ký kết hôn)", type: "text", required: false, placeholder: "Số giấy chứng nhận — ngày cấp — cơ quan cấp", hint: "Cơ quan hộ tịch tự tra cứu tình trạng hôn nhân từ thông tin này, bạn không phải nộp bản giấy." },
          ],
        },
        {
          title: "Người đi đăng ký khai sinh",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"], hint: "Người được ủy quyền phải có văn bản ủy quyền theo quy định ở phần hồ sơ." },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân / số giấy tờ tùy thân", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh", required: true, note: "1 bản chính." },
        { id: "file_thoa_thuan_quoc_tich", label: "Văn bản thỏa thuận của cha, mẹ về việc lựa chọn quốc tịch cho con", required: true, note: "Bắt buộc với thủ tục này vì một bên là công dân nước láng giềng. 1 bản chính." },
        { id: "file_giay_to_lang_gieng", label: "Giấy tờ chứng minh nhân thân và nơi thường trú ở khu vực biên giới của công dân nước láng giềng", required: true, note: "1 bản sao. Đây là căn cứ để áp dụng thủ tục rút gọn dành cho khu vực biên giới — thiếu giấy này hồ sơ sẽ phải chuyển sang thủ tục đăng ký khai sinh có yếu tố nước ngoài thông thường." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu", required: false, note: "Bắt buộc khi nộp trực tiếp hoặc qua bưu chính. Nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công, không cần tải tệp này." },
        { id: "file_xac_nhan_quoc_tich_nuoc_ngoai", label: "Xác nhận của cơ quan có thẩm quyền nước ngoài về việc trẻ có quốc tịch nước đó", required: false, note: "Chỉ nộp khi cha, mẹ lựa chọn quốc tịch nước láng giềng cho con." },
        { id: "file_mang_thai_ho", label: "Văn bản xác nhận của cơ sở y tế đã thực hiện kỹ thuật hỗ trợ sinh sản cho việc mang thai hộ", required: false, note: "Chỉ nộp khi trẻ em sinh ra do mang thai hộ. 1 bản chính." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền theo quy định của pháp luật", required: false, note: "Chỉ nộp khi ủy quyền cho người khác đi đăng ký khai sinh. 1 bản chính." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký khai sinh", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân, căn cước điện tử hoặc giấy tờ có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh nơi cư trú của công dân Việt Nam", required: false, note: "Dùng để chứng minh thẩm quyền đăng ký khai sinh. Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "2.001023": {
      procedure: "Liên thông các thủ tục hành chính về đăng ký khai sinh, cấp Thẻ bảo hiểm y tế cho trẻ em dưới 6 tuổi",
      code: "2.001023",
      intro:
        "Một lần nộp, nhận cả Giấy khai sinh và Thẻ bảo hiểm y tế. Chỉ nhận hồ sơ TRỰC TIẾP tại Bộ phận một cửa của Ủy ban nhân dân cấp xã. Miễn phí, tối đa 15 ngày làm việc: khai sinh xong ngay trong ngày, thẻ BHYT do Bảo hiểm xã hội cấp huyện làm trong 10 ngày. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true, hint: "Thủ tục liên thông này chỉ áp dụng cho trẻ em dưới 6 tuổi." },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường, tỉnh/thành phố" },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
            { id: "truong_hop_chung_sinh", label: "Giấy tờ chứng minh việc sinh", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Sinh tại cơ sở y tế — có Giấy chứng sinh", "Sinh ngoài cơ sở y tế — có văn bản xác nhận của người làm chứng", "Sinh ngoài cơ sở y tế, không có người làm chứng — làm giấy cam đoan về việc sinh", "Trẻ em bị bỏ rơi — có biên bản về việc trẻ em bị bỏ rơi"], hint: "Quyết định giấy tờ nộp thay cho Giấy chứng sinh ở phần hồ sơ bên dưới." },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_so_dinh_danh", label: "Số định danh cá nhân của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "me_noi_cu_tru", label: "Nơi cư trú của mẹ", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: false },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "cha_so_dinh_danh", label: "Số định danh cá nhân của cha", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_noi_cu_tru", label: "Nơi cư trú của cha", type: "text", required: false, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin cấp Thẻ bảo hiểm y tế",
          fields: [
            { id: "noi_kham_chua_benh_ban_dau", label: "Nơi đăng ký khám bệnh, chữa bệnh ban đầu", type: "text", required: true, placeholder: "Tên bệnh viện/trạm y tế và địa chỉ" },
            { id: "dia_chi_nhan_the", label: "Địa chỉ nhận Thẻ bảo hiểm y tế", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "xa_xa_tru_so_bhxh", label: "Xã cách trụ sở Bảo hiểm xã hội cấp huyện từ 50 km trở lên?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — giao thông khó khăn, chưa kết nối Internet"], hint: "Nếu có, thời hạn trả kết quả được kéo dài thêm nhưng không quá 05 ngày làm việc." },
          ],
        },
        {
          title: "Người đi đăng ký",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh do cơ sở y tế nơi trẻ em sinh ra cấp", required: true, note: "1 bản chính." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu quy định", required: true, note: "1 bản chính. Thủ tục này chỉ nhận hồ sơ trực tiếp nên luôn phải nộp tờ khai giấy." },
        { id: "file_to_khai_bhyt", label: "Tờ khai tham gia bảo hiểm y tế theo mẫu quy định", required: true, note: "1 bản chính." },
        { id: "file_bien_ban_bo_roi", label: "Biên bản về việc trẻ em bị bỏ rơi", required: false, note: "Chỉ nộp khi trẻ em bị bỏ rơi — nộp thay cho Giấy chứng sinh. 1 bản chính." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân hoặc giấy tờ có dán ảnh còn giá trị sử dụng, để chứng minh nhân thân khi nộp hồ sơ trực tiếp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú từ Cơ sở dữ liệu quốc gia về dân cư." },
      ],
    },

    "2.000986": {
      procedure: "Liên thông thủ tục hành chính về đăng ký khai sinh, đăng ký thường trú, cấp thẻ bảo hiểm y tế cho trẻ em dưới 6 tuổi",
      code: "2.000986",
      intro:
        "Một lần nộp, nhận cả Giấy khai sinh, kết quả đăng ký thường trú và Thẻ bảo hiểm y tế. Chỉ nhận hồ sơ TRỰC TIẾP tại Bộ phận một cửa của Ủy ban nhân dân cấp xã. Tối đa 20 ngày làm việc. Lệ phí đăng ký thường trú được tạm thu khi nộp hồ sơ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin trẻ em được đăng ký khai sinh",
          fields: [
            { id: "ho_ten_tre", label: "Họ, chữ đệm và tên của trẻ em", type: "text", required: true, placeholder: "Ghi có dấu" },
            { id: "gioi_tinh_tre", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "ngay_sinh_tre", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true, hint: "Thủ tục liên thông này chỉ áp dụng cho trẻ em dưới 6 tuổi." },
            { id: "noi_sinh", label: "Nơi sinh", type: "text", required: true, placeholder: "Bệnh viện/cơ sở y tế, xã/phường, tỉnh/thành phố" },
            { id: "dan_toc_tre", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Hoa..." },
            { id: "que_quan_tre", label: "Quê quán", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố" },
            { id: "truong_hop_chung_sinh", label: "Giấy tờ chứng minh việc sinh", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Sinh tại cơ sở y tế — có Giấy chứng sinh", "Sinh ngoài cơ sở y tế — có văn bản xác nhận của người làm chứng", "Sinh ngoài cơ sở y tế, không có người làm chứng — làm giấy cam đoan về việc sinh", "Trẻ em bị bỏ rơi — có biên bản về việc trẻ em bị bỏ rơi"], hint: "Quyết định giấy tờ nộp thay cho Giấy chứng sinh ở phần hồ sơ bên dưới." },
          ],
        },
        {
          title: "Thông tin người mẹ",
          fields: [
            { id: "me_ho_ten", label: "Họ, chữ đệm và tên của mẹ", type: "text", required: true },
            { id: "me_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "me_so_dinh_danh", label: "Số định danh cá nhân của mẹ", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "me_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "me_noi_cu_tru", label: "Nơi thường trú của mẹ", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thông tin người cha",
          fields: [
            { id: "cha_ho_ten", label: "Họ, chữ đệm và tên của cha", type: "text", required: false },
            { id: "cha_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "cha_so_dinh_danh", label: "Số định danh cá nhân của cha", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "cha_dan_toc", label: "Dân tộc", type: "text", required: false, half: true },
            { id: "cha_noi_cu_tru", label: "Nơi thường trú của cha", type: "text", required: false, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Đăng ký thường trú cho trẻ em",
          fields: [
            { id: "dien_dang_ky_thuong_tru", label: "Trẻ em đăng ký thường trú theo hộ của ai?", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Theo hộ của cả cha và mẹ", "Theo hộ của mẹ", "Theo hộ của cha", "Theo hộ của người nuôi dưỡng, chăm sóc (không cùng cha, mẹ)"] },
            { id: "noi_thuong_tru", label: "Nơi đề nghị đăng ký thường trú cho trẻ em", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố", hint: "Ghi theo đơn vị hành chính hiện hành sau sắp xếp từ 01/7/2025." },
            { id: "ho_ten_chu_ho", label: "Họ tên chủ hộ nơi đăng ký thường trú", type: "text", required: true, half: true },
            { id: "so_dinh_danh_chu_ho", label: "Số định danh cá nhân của chủ hộ", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "quan_he_chu_ho", label: "Quan hệ của trẻ em với chủ hộ", type: "text", required: true, half: true, placeholder: "Con, cháu, người được nuôi dưỡng..." },
          ],
        },
        {
          title: "Thông tin cấp Thẻ bảo hiểm y tế",
          fields: [
            { id: "noi_kham_chua_benh_ban_dau", label: "Nơi đăng ký khám bệnh, chữa bệnh ban đầu", type: "text", required: true, placeholder: "Tên bệnh viện/trạm y tế và địa chỉ" },
            { id: "dia_chi_nhan_the", label: "Địa chỉ nhận Thẻ bảo hiểm y tế và kết quả thường trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "xa_xa_tru_so_bhxh", label: "Xã cách trụ sở Công an hoặc Bảo hiểm xã hội cấp huyện từ 50 km trở lên?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — giao thông khó khăn, chưa kết nối Internet"], hint: "Nếu có, thời hạn trả kết quả được kéo dài thêm nhưng không quá 05 ngày làm việc." },
          ],
        },
        {
          title: "Người đi đăng ký",
          fields: [
            { id: "nguoi_yeu_cau_ho_ten", label: "Họ, chữ đệm và tên người đi đăng ký", type: "text", required: true, half: true },
            { id: "nguoi_yeu_cau_quan_he", label: "Quan hệ với trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Mẹ", "Cha", "Ông", "Bà", "Người nuôi dưỡng, chăm sóc", "Người thân thích khác", "Người được ủy quyền"] },
            { id: "nguoi_yeu_cau_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "so_ban_sao", label: "Số bản sao Giấy khai sinh đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_sinh", label: "Giấy chứng sinh do cơ sở y tế nơi trẻ em sinh ra cấp", required: true, note: "1 bản chính." },
        { id: "file_to_khai_khai_sinh", label: "Tờ khai đăng ký khai sinh theo mẫu quy định", required: true, note: "1 bản chính. Thủ tục này chỉ nhận hồ sơ trực tiếp nên luôn phải nộp tờ khai giấy." },
        { id: "file_to_khai_cu_tru", label: "Tờ khai thay đổi thông tin cư trú (Mẫu CT01) để đăng ký thường trú cho trẻ em", required: true, template: "mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc", note: "1 bản chính." },
        { id: "file_to_khai_bhyt", label: "Tờ khai tham gia bảo hiểm y tế theo mẫu quy định", required: true, note: "1 bản chính." },
        { id: "file_y_kien_cha_me", label: "Ý kiến bằng văn bản của cha, mẹ có xác nhận của Ủy ban nhân dân cấp xã và ý kiến đồng ý của chủ hộ", required: false, note: "Chỉ nộp khi trẻ em đăng ký thường trú theo hộ của người khác, không cùng cha, mẹ." },
        { id: "file_bien_ban_bo_roi", label: "Biên bản về việc trẻ em bị bỏ rơi", required: false, note: "Chỉ nộp khi trẻ em bị bỏ rơi — nộp thay cho Giấy chứng sinh. 1 bản chính." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của người đi đăng ký", required: false, note: "Hộ chiếu, thẻ căn cước, căn cước công dân hoặc giấy tờ có dán ảnh còn giá trị sử dụng, để chứng minh nhân thân khi nộp hồ sơ trực tiếp." },
      ],
    },

    "2.000907": {
      procedure: "Cấp giấy phép lao động cho chuyên gia khoa học công nghệ làm việc tại Việt Nam",
      code: "2.000907",
      intro:
        "Do cơ quan, tổ chức sử dụng chuyên gia nộp (không phải chuyên gia tự nộp). Nộp 1 bộ hồ sơ đến Cục Việc làm (Bộ Nội vụ) trước ít nhất 10 ngày làm việc kể từ ngày chuyên gia dự kiến bắt đầu làm việc tại Việt Nam. Miễn phí, cấp trong 3 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Cơ quan, tổ chức đề nghị cấp giấy phép",
          fields: [
            { id: "ten_to_chuc", label: "Tên cơ quan, tổ chức, doanh nghiệp", type: "text", required: true },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: false, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?" },
            { id: "so_quyet_dinh_thanh_lap", label: "Số quyết định thành lập (nếu là cơ quan, tổ chức)", type: "text", required: false, half: true, placeholder: "Số — ngày cấp — cơ quan cấp" },
            { id: "dia_chi_to_chuc", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_vu_nguoi_dai_dien", label: "Chức vụ", type: "text", required: true, half: true, placeholder: "Giám đốc, Viện trưởng, Hiệu trưởng..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true, hint: "Cục Việc làm dùng email này để trả lời khi hồ sơ không đủ điều kiện cấp phép." },
          ],
        },
        {
          title: "Chuyên gia khoa học công nghệ",
          fields: [
            { id: "ho_ten_chuyen_gia", label: "Họ và tên chuyên gia", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "ngay_sinh_chuyen_gia", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh_chuyen_gia", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "quoc_tich_chuyen_gia", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Tên nước" },
            { id: "so_ho_chieu", label: "Số hộ chiếu hoặc giấy tờ có giá trị đi lại quốc tế", type: "text", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "trinh_do_chuyen_mon", label: "Trình độ chuyên môn, học hàm, học vị", type: "text", required: true, half: true, placeholder: "Tiến sĩ, Giáo sư, Phó Giáo sư..." },
            { id: "linh_vuc_khoa_hoc", label: "Lĩnh vực khoa học và công nghệ", type: "text", required: true, half: true, placeholder: "Công nghệ sinh học, Vật liệu mới, Trí tuệ nhân tạo..." },
          ],
        },
        {
          title: "Vị trí công việc tại Việt Nam",
          fields: [
            { id: "vi_tri_cong_viec", label: "Vị trí công việc, chức danh chuyên môn", type: "text", required: true, placeholder: "Chủ nhiệm đề tài, Chuyên gia nghiên cứu..." },
            { id: "noi_lam_viec", label: "Địa điểm làm việc tại Việt Nam", type: "text", required: true, placeholder: "Tên đơn vị, xã/phường, tỉnh/thành phố" },
            { id: "ngay_du_kien_bat_dau", label: "Ngày dự kiến bắt đầu làm việc", type: "date", required: true, half: true, future: true, hint: "Hồ sơ phải nộp trước ngày này ít nhất 10 ngày làm việc." },
            { id: "ngay_du_kien_ket_thuc", label: "Ngày dự kiến kết thúc", type: "date", required: true, half: true, future: true },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cục Việc làm (Bộ Nội vụ)", "Qua đường bưu điện", "Thư điện tử qua website vieclamvietnam.gov.vn"], hint: "Nộp qua thư điện tử thì trước khi nhận giấy phép vẫn phải nộp trực tiếp hoặc gửi bưu điện 1 bộ hồ sơ giấy đến Cục Việc làm." },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị cấp giấy phép lao động của cơ quan, tổ chức", required: true, note: "1 bản chính, do cơ quan, tổ chức sử dụng chuyên gia ký và đóng dấu." },
        { id: "file_van_ban_chap_thuan", label: "Văn bản chấp thuận việc sử dụng chuyên gia khoa học công nghệ của cơ quan có thẩm quyền", required: true, note: "1 bản chính. Đây là giấy tờ tiền đề — phải có trước khi nộp hồ sơ xin giấy phép lao động." },
        { id: "file_ho_chieu", label: "Bản sao được chứng thực từ bản chính hộ chiếu hoặc giấy tờ có giá trị đi lại quốc tế còn giá trị", required: true, note: "1 bản. Phải là bản sao có chứng thực, không nhận bản chụp thường." },
        { id: "file_anh", label: "02 ảnh màu 3cm x 4cm", required: true, note: "Phông nền trắng, mặt nhìn thẳng, đầu để trần, không đeo kính màu." },
      ],
    },

    "2.000902": {
      procedure: "Cấp lại giấy phép lao động cho chuyên gia khoa học công nghệ làm việc tại Việt Nam",
      code: "2.000902",
      intro:
        "Do cơ quan, tổ chức sử dụng chuyên gia nộp (không phải chuyên gia tự nộp). Nộp 1 bộ hồ sơ đến Cục Việc làm (Bộ Nội vụ) trong thời hạn 60 ngày trước ngày giấy phép lao động hết thời hạn. Miễn phí, cấp lại trong 3 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Cơ quan, tổ chức đề nghị cấp lại giấy phép",
          fields: [
            { id: "ten_to_chuc", label: "Tên cơ quan, tổ chức, doanh nghiệp", type: "text", required: true },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: false, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?" },
            { id: "so_quyet_dinh_thanh_lap", label: "Số quyết định thành lập (nếu là cơ quan, tổ chức)", type: "text", required: false, half: true, placeholder: "Số — ngày cấp — cơ quan cấp" },
            { id: "dia_chi_to_chuc", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_vu_nguoi_dai_dien", label: "Chức vụ", type: "text", required: true, half: true, placeholder: "Giám đốc, Viện trưởng, Hiệu trưởng..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true, hint: "Cục Việc làm dùng email này để trả lời khi hồ sơ không đủ điều kiện cấp lại." },
          ],
        },
        {
          title: "Chuyên gia khoa học công nghệ",
          fields: [
            { id: "ho_ten_chuyen_gia", label: "Họ và tên chuyên gia", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "ngay_sinh_chuyen_gia", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh_chuyen_gia", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "quoc_tich_chuyen_gia", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Tên nước" },
            { id: "so_ho_chieu", label: "Số hộ chiếu hoặc giấy tờ có giá trị đi lại quốc tế", type: "text", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "vi_tri_cong_viec", label: "Vị trí công việc, chức danh chuyên môn", type: "text", required: true, half: true, placeholder: "Chủ nhiệm đề tài, Chuyên gia nghiên cứu..." },
            { id: "noi_lam_viec", label: "Địa điểm làm việc tại Việt Nam", type: "text", required: true, half: true, placeholder: "Tên đơn vị, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Giấy phép lao động đã được cấp và lý do cấp lại",
          fields: [
            { id: "so_giay_phep_da_cap", label: "Số giấy phép lao động đã được cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_giay_phep", label: "Ngày cấp giấy phép", type: "date", required: true, half: true },
            { id: "ngay_het_han_giay_phep", label: "Giấy phép hết thời hạn vào ngày", type: "date", required: true, half: true, future: true, hint: "Hồ sơ cấp lại phải nộp trong thời hạn 60 ngày trước ngày này." },
            { id: "ly_do_cap_lai", label: "Lý do đề nghị cấp lại", type: "select", required: true, placeholder: "Chọn lý do", options: ["Giấy phép lao động hết thời hạn", "Giấy phép lao động bị mất", "Giấy phép lao động bị hỏng", "Thay đổi nội dung ghi trên giấy phép lao động (khoản 1 Điều 7 Thông tư 24/2015/TT-BLĐTBXH)"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "noi_dung_thay_doi", label: "Nội dung thay đổi trên giấy phép (nếu cấp lại do thay đổi)", type: "textarea", required: false, placeholder: "Ghi rõ nội dung cũ và nội dung mới: họ tên, quốc tịch, số hộ chiếu, vị trí công việc, địa điểm làm việc...", hint: "Mỗi nội dung thay đổi phải có giấy tờ chứng minh kèm theo." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cục Việc làm (Bộ Nội vụ)", "Qua đường bưu điện", "Thư điện tử qua website vieclamvietnam.gov.vn"], hint: "Nộp qua thư điện tử thì trước khi nhận giấy phép vẫn phải nộp trực tiếp hoặc gửi bưu điện 1 bộ hồ sơ giấy đến Cục Việc làm." },
          ],
        },
      ],
      uploads: [
        { id: "file_van_ban_de_nghi", label: "Văn bản đề nghị cấp lại giấy phép lao động của cơ quan, tổ chức", required: true, note: "1 bản chính và 1 bản sao, theo mẫu ban hành kèm Thông tư 24/2015/TT-BLĐTBXH, do cơ quan, tổ chức sử dụng chuyên gia ký và đóng dấu." },
        { id: "file_giay_phep_da_cap", label: "Giấy phép lao động đã được cấp", required: true, note: "1 bản chính và 1 bản sao." },
        { id: "file_xac_nhan_mat_giay_phep", label: "Xác nhận của cơ quan Công an về việc mất giấy phép lao động", required: false, note: "Chỉ nộp khi giấy phép lao động bị mất." },
        { id: "file_giay_to_thay_doi", label: "Giấy tờ chứng minh nội dung thay đổi trên giấy phép lao động", required: false, note: "Chỉ nộp khi cấp lại do thay đổi nội dung ghi trên giấy phép theo khoản 1 Điều 7 Thông tư 24/2015/TT-BLĐTBXH." },
        { id: "file_anh", label: "02 ảnh màu 3cm x 4cm", required: true, note: "Phông nền trắng, mặt nhìn thẳng, đầu để trần, không đeo kính màu." },
      ],
    },

    "2.000731": {
      procedure: "Cấp giấy phép làm việc trong kỳ nghỉ cho công dân Niu Di-lân",
      code: "2.000731",
      intro:
        "Nộp tại Đại sứ quán Việt Nam tại Niu Di-lân, trước ít nhất 30 ngày kể từ ngày dự kiến nhập cảnh. Lệ phí 600.000 đồng, giải quyết trong 15 ngày làm việc. Giấy phép nhận tại Cục Việc làm hoặc Trung tâm Giới thiệu việc làm TP. Hồ Chí Minh trong 05 ngày kể từ ngày nhập cảnh. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin công dân Niu Di-lân",
          fields: [
            { id: "ho_ten", label: "Họ và tên", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true, hint: "Phải từ đủ 18 đến 30 tuổi tại thời điểm nộp hồ sơ." },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_ho_chieu", label: "Số hộ chiếu Niu Di-lân", type: "text", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true, hint: "Phải còn thời hạn nhiều hơn ít nhất 01 tháng so với thời hạn đề nghị cấp giấy phép." },
            { id: "dia_chi_niu_di_lan", label: "Địa chỉ cư trú tại Niu Di-lân", type: "text", required: true, placeholder: "Số nhà, đường, thành phố, mã bưu chính" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Kèm mã quốc gia, ví dụ +64..." },
            { id: "email", label: "Email", type: "email", required: true, half: true },
          ],
        },
        {
          title: "Kế hoạch tham gia Chương trình",
          fields: [
            { id: "ngay_du_kien_nhap_canh", label: "Ngày dự kiến nhập cảnh vào Việt Nam", type: "date", required: true, half: true, future: true, hint: "Hồ sơ phải nộp trước ngày này ít nhất 30 ngày." },
            { id: "thoi_han_de_nghi", label: "Thời hạn đề nghị cấp giấy phép (tháng)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 12", inputmode: "numeric", hint: "Hộ chiếu phải còn hạn dài hơn thời hạn này ít nhất 01 tháng." },
            { id: "noi_nhan_giay_phep", label: "Nơi nhận giấy phép sau khi nhập cảnh", type: "select", required: true, placeholder: "Chọn nơi nhận", options: ["Cục Việc làm (Bộ Nội vụ) — Hà Nội", "Trung tâm Giới thiệu việc làm TP. Hồ Chí Minh (Sở Nội vụ TP. Hồ Chí Minh)"], hint: "Phải đến nhận trong thời hạn 05 ngày kể từ ngày nhập cảnh vào Việt Nam." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ tại Đại sứ quán Việt Nam ở Niu Di-lân", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Đại sứ quán", "Qua đường bưu điện"] },
            { id: "du_dinh_dia_phuong", label: "Địa phương dự kiến lưu trú, làm việc tại Việt Nam", type: "text", required: false, half: true, placeholder: "Hà Nội, TP. Hồ Chí Minh, Đà Nẵng..." },
          ],
        },
        {
          title: "Tự khai điều kiện tham gia Chương trình",
          fields: [
            { id: "da_tung_tham_gia", label: "Đã từng tham gia Chương trình này chưa?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Chưa từng tham gia", "Đã từng tham gia"], hint: "Người đã từng tham gia Chương trình không đủ điều kiện được cấp giấy phép lần nữa." },
            { id: "nguoi_phu_thuoc", label: "Có người phụ thuộc đi cùng không?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không có người phụ thuộc đi cùng", "Có người phụ thuộc đi cùng"] },
            { id: "trinh_do_ncea", label: "Trình độ học vấn", type: "select", required: true, placeholder: "Chọn trình độ", options: ["Chứng chỉ quốc gia phổ thông trung học Niu Di-lân (NCEA) cấp độ 2", "Trình độ cao hơn NCEA cấp độ 2"], hint: "NCEA cấp độ 2 là mức tối thiểu theo Thỏa thuận giữa hai Chính phủ." },
            { id: "so_du_tai_khoan", label: "Số dư tài khoản ngân hàng (đô la Niu Di-lân)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 4200", inputmode: "numeric" },
            { id: "ngan_hang", label: "Ngân hàng mở tài khoản tại Niu Di-lân", type: "text", required: true, half: true },
            { id: "ngay_cap_giay_suc_khoe", label: "Ngày cấp Giấy chứng nhận sức khỏe", type: "date", required: true, half: true, hint: "Phải được cấp không quá 180 ngày tính đến ngày nộp hồ sơ." },
            { id: "chung_minh_ve_may_bay", label: "Vé máy bay rời khỏi Việt Nam", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có vé máy bay rời khỏi Việt Nam", "Có khả năng tài chính đủ để mua vé máy bay"] },
            { id: "dong_y_bao_hiem", label: "Cam kết đóng bảo hiểm y tế và bảo hiểm chi phí bệnh viện trong thời gian ở Việt Nam", type: "select", required: true, placeholder: "Chọn", options: ["Đồng ý", "Chưa đồng ý"], hint: "Đồng ý là điều kiện bắt buộc của Chương trình." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai", label: "Tờ khai đề nghị cấp giấy phép (Mẫu số 1 ban hành kèm Thông tư liên tịch 15/2012/TTLT-BLĐTBXH-BCA-BNG)", required: true, note: "1 bản chính, do công dân Niu Di-lân ký." },
        { id: "file_ho_chieu", label: "Bản chụp hộ chiếu Niu Di-lân", required: true, note: "Hộ chiếu còn thời hạn nhiều hơn ít nhất 01 tháng so với thời hạn đề nghị cấp giấy phép. 1 bản." },
        { id: "file_anh", label: "03 ảnh cỡ 3cm x 4cm kèm bản mềm ảnh màu", required: true, note: "Đầu để trần, chụp chính diện, rõ mặt, rõ hai tai, không đeo kính, phông ảnh màu trắng." },
        { id: "file_giay_suc_khoe", label: "Giấy chứng nhận sức khỏe đủ điều kiện làm việc theo quy định của pháp luật Niu Di-lân", required: true, note: "1 bản chính. Cấp không quá 180 ngày tính đến ngày nộp hồ sơ — nộp muộn hơn là hồ sơ bị trả lại." },
        { id: "file_chung_chi_ncea", label: "Chứng chỉ quốc gia phổ thông trung học Niu Di-lân (NCEA) cấp độ 2 hoặc trình độ cao hơn", required: true, note: "1 bản chính." },
        { id: "file_chung_minh_tai_chinh", label: "Văn bản chứng minh đủ điều kiện tài chính", required: true, note: "1 bản chính." },
      ],
    },

    "2.001830": {
      procedure: "Cấp Giấy phép làm việc cho công dân Ô-xtơ-rây-li-a tham gia Chương trình Lao động kết hợp kỳ nghỉ tại Việt Nam",
      code: "2.001830",
      intro:
        "Nộp hồ sơ tại cơ quan đại diện ngoại giao, cơ quan đại diện lãnh sự của Việt Nam tại Ô-xtơ-rây-li-a, trước ít nhất 30 ngày kể từ ngày dự kiến nhập cảnh vào Việt Nam. Lệ phí 600.000 đồng, giải quyết trong 12 ngày làm việc. Mỗi năm chỉ cấp tối đa 200 Giấy phép — nộp sớm để không lỡ hạn ngạch. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin công dân Ô-xtơ-rây-li-a",
          fields: [
            { id: "ho_ten", label: "Họ và tên", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_ho_chieu", label: "Số hộ chiếu Ô-xtơ-rây-li-a", type: "text", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true, hint: "Phải còn thời hạn nhiều hơn 06 tháng tính từ thời điểm dự kiến tham gia Chương trình." },
            { id: "dia_chi_o_xto_ray_li_a", label: "Địa chỉ cư trú tại Ô-xtơ-rây-li-a", type: "text", required: true, placeholder: "Số nhà, đường, thành phố, bang, mã bưu chính" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Kèm mã quốc gia, ví dụ +61..." },
            { id: "email", label: "Email", type: "email", required: true, half: true },
          ],
        },
        {
          title: "Kế hoạch tham gia Chương trình",
          fields: [
            { id: "co_quan_dai_dien", label: "Cơ quan đại diện của Việt Nam nơi nộp hồ sơ", type: "text", required: true, placeholder: "Ví dụ: Đại sứ quán Việt Nam tại Canberra" },
            { id: "ngay_du_kien_nhap_canh", label: "Ngày dự kiến nhập cảnh vào Việt Nam", type: "date", required: true, half: true, future: true, hint: "Hồ sơ phải nộp trước ngày này ít nhất 30 ngày." },
            { id: "thoi_han_de_nghi", label: "Thời hạn đề nghị cấp giấy phép (tháng)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 12", inputmode: "numeric" },
            { id: "du_dinh_dia_phuong", label: "Địa phương dự kiến lưu trú, làm việc tại Việt Nam", type: "text", required: false, half: true, placeholder: "Hà Nội, TP. Hồ Chí Minh, Đà Nẵng..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cơ quan đại diện của Việt Nam", "Qua dịch vụ bưu chính", "Trực tuyến (nếu đủ điều kiện áp dụng)"] },
          ],
        },
        {
          title: "Tự khai điều kiện tham gia Chương trình",
          fields: [
            { id: "trinh_do_hoc_van", label: "Trình độ học vấn", type: "select", required: true, placeholder: "Chọn trình độ", options: ["Có bằng tốt nghiệp trình độ đại học", "Đã hoàn thành ít nhất 02 năm đại học chính quy"], hint: "Quyết định giấy tờ học vấn cần nộp ở phần hồ sơ bên dưới." },
            { id: "ngay_cap_ly_lich_tu_phap", label: "Ngày cấp Phiếu lý lịch tư pháp", type: "date", required: true, half: true, hint: "Phải được cấp không quá 06 tháng tính đến ngày nộp hồ sơ." },
            { id: "ngay_cap_giay_suc_khoe", label: "Ngày cấp Giấy chứng nhận sức khỏe", type: "date", required: true, half: true, hint: "Phải được cấp không quá 12 tháng tính đến ngày nộp hồ sơ." },
            { id: "chung_minh_ve_may_bay", label: "Vé máy bay", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có vé máy bay", "Có giấy tờ chứng minh khoản tiền đủ để mua vé máy bay"] },
            { id: "thu_gioi_thieu", label: "Thư giới thiệu của cơ quan có thẩm quyền Chính phủ Ô-xtơ-rây-li-a", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có thư giới thiệu", "Chưa có — đang xin"], hint: "Chưa có thư giới thiệu thì hồ sơ chưa đủ điều kiện nộp." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai", label: "Tờ khai đề nghị cấp Giấy phép làm việc kết hợp kỳ nghỉ (Mẫu số 4 ban hành kèm Thông tư liên tịch 21/2016/TTLT-BLĐTBXH-BCA-BNG)", required: true, note: "1 bản chính, do công dân Ô-xtơ-rây-li-a ký." },
        { id: "file_ho_chieu", label: "Hộ chiếu của công dân Ô-xtơ-rây-li-a", required: true, note: "Còn thời hạn nhiều hơn 06 tháng tính từ thời điểm dự kiến tham gia Chương trình." },
        { id: "file_thu_gioi_thieu", label: "Thư giới thiệu của cơ quan có thẩm quyền của Chính phủ Ô-xtơ-rây-li-a đồng ý cho lưu trú tại Việt Nam theo các điều khoản của Chương trình", required: true, note: "Nộp 01 bản sao và xuất trình bản chính để đối chiếu, hoặc 01 bản sao được chứng thực từ bản chính." },
        { id: "file_giay_suc_khoe", label: "Giấy chứng nhận sức khỏe", required: true, note: "Cấp không quá 12 tháng tính đến ngày nộp hồ sơ." },
        { id: "file_ly_lich_tu_phap", label: "Phiếu lý lịch tư pháp hoặc văn bản có giá trị tương đương", required: true, note: "Cấp không quá 06 tháng tính đến ngày nộp hồ sơ." },
        { id: "file_bang_dai_hoc", label: "Bằng tốt nghiệp trình độ đại học hoặc giấy tờ chứng minh đã hoàn thành ít nhất 02 năm đại học chính quy", required: true, note: "Nộp 01 bản sao và xuất trình bản chính để đối chiếu, hoặc 01 bản sao được chứng thực từ bản chính." },
        { id: "file_ve_may_bay", label: "Vé máy bay hoặc giấy tờ chứng minh có một khoản tiền đủ để mua vé máy bay", required: true, note: "Nộp 01 bản sao và xuất trình bản chính để đối chiếu, hoặc 01 bản sao được chứng thực từ bản chính." },
      ],
    },

    "2.000725": {
      procedure: "Cấp lại Giấy phép làm việc trong kỳ nghỉ cho công dân Niu Di-lân",
      code: "2.000725",
      intro:
        "Áp dụng khi giấy phép làm việc trong kỳ nghỉ đã được cấp bị mất hoặc bị hỏng. Phải đề nghị cấp lại trong thời hạn 03 ngày kể từ ngày phát hiện mất hoặc hỏng. Nộp trực tiếp hoặc qua bưu điện đến Cục Việc làm (Bộ Nội vụ). Lệ phí 500.000 đồng, cấp lại trong 3 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin công dân Niu Di-lân",
          fields: [
            { id: "ho_ten", label: "Họ và tên", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_ho_chieu", label: "Số hộ chiếu Niu Di-lân", type: "text", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "dia_chi_tai_viet_nam", label: "Nơi đang lưu trú tại Việt Nam", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Số tại Việt Nam hoặc kèm mã quốc gia" },
            { id: "email", label: "Email", type: "email", required: true, half: true },
          ],
        },
        {
          title: "Giấy phép đã được cấp và lý do cấp lại",
          fields: [
            { id: "so_giay_phep_da_cap", label: "Số giấy phép làm việc trong kỳ nghỉ đã được cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_giay_phep", label: "Ngày cấp giấy phép", type: "date", required: true, half: true },
            { id: "ngay_het_han_giay_phep", label: "Giấy phép có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "ly_do_cap_lai", label: "Lý do đề nghị cấp lại", type: "select", required: true, half: true, placeholder: "Chọn lý do", options: ["Giấy phép bị mất", "Giấy phép bị hỏng"] },
            { id: "ngay_phat_hien", label: "Ngày phát hiện giấy phép bị mất hoặc bị hỏng", type: "date", required: true, half: true, hint: "Hồ sơ đề nghị cấp lại phải nộp trong thời hạn 03 ngày kể từ ngày này." },
            { id: "giai_thich_ly_do", label: "Giải thích rõ lý do bị mất hoặc bị hỏng", type: "textarea", required: true, placeholder: "Trình bày hoàn cảnh, thời gian, địa điểm xảy ra việc mất hoặc hỏng giấy phép", hint: "Nội dung này bắt buộc phải ghi trong Tờ khai đề nghị cấp lại (Mẫu số 3)." },
            { id: "noi_nhan_giay_phep", label: "Nơi nhận giấy phép được cấp lại", type: "select", required: true, placeholder: "Chọn nơi nhận", options: ["Cục Việc làm (Bộ Nội vụ) — Hà Nội", "Trung tâm Giới thiệu việc làm TP. Hồ Chí Minh (Sở Nội vụ TP. Hồ Chí Minh)"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cục Việc làm (Bộ Nội vụ)", "Qua đường bưu điện"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai", label: "Tờ khai đề nghị cấp lại giấy phép làm việc trong kỳ nghỉ (Mẫu số 3 ban hành kèm Thông tư liên tịch 15/2012/TTLT-BLĐTBXH-BCA-BNG)", required: true, note: "1 bản chính. Trong tờ khai phải giải thích rõ lý do giấy phép bị mất hoặc bị hỏng." },
        { id: "file_anh", label: "03 ảnh màu cỡ 3cm x 4cm", required: true, note: "Đầu để trần, chụp chính diện, rõ mặt, rõ hai tai, không đeo kính, phông ảnh màu trắng." },
        { id: "file_giay_phep_da_cap", label: "Giấy phép đã được cấp", required: false, note: "Chỉ nộp khi giấy phép bị hỏng — nộp lại bản giấy phép hỏng." },
      ],
    },

    "2.000037": {
      procedure: "Cấp lại Chứng chỉ kiểm định viên đối với trường hợp bổ sung, sửa đổi nội dung chứng chỉ kiểm định viên",
      code: "2.000037",
      intro:
        "Dành cho kiểm định viên đã có chứng chỉ, nay cần bổ sung đối tượng kiểm định hoặc sửa đổi thông tin ghi trên chứng chỉ. Nộp 01 bộ hồ sơ trực tuyến, qua bưu chính hoặc trực tiếp. Miễn phí, giải quyết không quá 05 ngày làm việc kể từ khi nhận đủ hồ sơ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị cấp lại",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true },
            { id: "trinh_do_chuyen_mon", label: "Trình độ chuyên môn", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Đại học", "Thạc sĩ", "Tiến sĩ"], hint: "Tiêu chuẩn kiểm định viên theo Điều 9 Nghị định 44/2016/NĐ-CP là đại học trở lên." },
            { id: "chuyen_nganh_dao_tao", label: "Chuyên ngành kỹ thuật được đào tạo", type: "text", required: true, half: true, placeholder: "Cơ khí, Điện, Xây dựng..." },
            { id: "so_nam_kinh_nghiem", label: "Số năm làm kỹ thuật kiểm định hoặc công việc liên quan", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 5", inputmode: "numeric", hint: "Tối thiểu 02 năm làm kỹ thuật kiểm định hoặc thiết kế, sản xuất, lắp đặt, sửa chữa, vận hành, bảo trì đối tượng kiểm định." },
          ],
        },
        {
          title: "Chứng chỉ kiểm định viên đã được cấp",
          fields: [
            { id: "so_chung_chi", label: "Số Chứng chỉ kiểm định viên đã được cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_chung_chi", label: "Ngày cấp chứng chỉ", type: "date", required: true, half: true },
            { id: "co_quan_cap_chung_chi", label: "Cơ quan đã cấp chứng chỉ", type: "text", required: true, placeholder: "Tên cơ quan ghi trên chứng chỉ" },
            { id: "doi_tuong_kiem_dinh_hien_co", label: "Đối tượng kiểm định đang được ghi trên chứng chỉ", type: "textarea", required: true, placeholder: "Mỗi đối tượng một dòng: nồi hơi, thiết bị nâng, thang máy, hệ thống lạnh..." },
          ],
        },
        {
          title: "Nội dung đề nghị bổ sung, sửa đổi",
          fields: [
            { id: "loai_bo_sung_sua_doi", label: "Loại đề nghị", type: "select", required: true, placeholder: "Chọn loại đề nghị", options: ["Bổ sung đối tượng kiểm định", "Sửa đổi thông tin cá nhân ghi trên chứng chỉ", "Vừa bổ sung đối tượng kiểm định, vừa sửa đổi thông tin"] },
            { id: "noi_dung_de_nghi", label: "Nội dung cụ thể đề nghị bổ sung, sửa đổi", type: "textarea", required: true, placeholder: "Bổ sung đối tượng: ghi rõ tên từng đối tượng kiểm định. Sửa đổi thông tin: ghi rõ nội dung cũ và nội dung mới.", hint: "Mỗi nội dung đề nghị phải có tài liệu chứng minh sự phù hợp kèm theo." },
            { id: "hoan_thanh_huan_luyen", label: "Điều kiện nghiệp vụ đối với đối tượng kiểm định đề nghị bổ sung", type: "select", required: false, placeholder: "Chọn (nếu bổ sung đối tượng)", options: ["Đã hoàn thành khóa huấn luyện và sát hạch đạt yêu cầu về nghiệp vụ kiểm định kỹ thuật an toàn lao động", "Có thời gian thực hiện kiểm định đối tượng đó trên 10 năm"], hint: "Chỉ điền khi đề nghị bổ sung đối tượng kiểm định — đây là điều kiện theo Điều 9 Nghị định 44/2016/NĐ-CP." },
            { id: "co_quan_tiep_nhan", label: "Cơ quan tiếp nhận hồ sơ", type: "select", required: true, placeholder: "Chọn cơ quan", options: ["Cơ quan chuyên môn thuộc bộ có thẩm quyền cấp Giấy chứng nhận đủ điều kiện hoạt động kiểm định (Phụ lục Ib Nghị định 44/2016/NĐ-CP)", "Sở Xây dựng TP. Hồ Chí Minh (theo phân cấp thay thẩm quyền của Bộ Xây dựng)", "Ủy ban nhân dân cấp tỉnh (theo phân cấp thay thẩm quyền của Bộ Công Thương)"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến qua Cổng Dịch vụ công Quốc gia", "Qua dịch vụ bưu chính", "Trực tiếp tại cơ quan tiếp nhận"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp lại chứng chỉ kiểm định viên (Mẫu số 03 Phụ lục II ban hành kèm Nghị định 04/2023/NĐ-CP)", required: true, template: "mau-don/_shared/Don-de-nghi-cap-lai-chung-chi-kiem-dinh-vien-mau-so-03.docx", note: "01 bản chính, do người đề nghị ký." },
        { id: "file_chung_chi_da_cap", label: "Chứng chỉ kiểm định viên đã được cấp", required: true, note: "01 bản gốc. Riêng trường hợp nộp hồ sơ trên Cổng Dịch vụ công Quốc gia thì được nộp 01 bản sao." },
        { id: "file_tai_lieu_chung_minh", label: "Tài liệu chứng minh sự phù hợp của yêu cầu bổ sung, sửa đổi", required: true, note: "Mỗi loại 01 bản." },
        { id: "file_anh", label: "02 ảnh màu cỡ 3cm x 4cm", required: true, note: "Ảnh của người đề nghị cấp lại, chụp trong khoảng thời gian 06 tháng kể từ ngày đề nghị." },
      ],
    },

    "1.000187": {
      procedure: "Cấp lại Chứng chỉ kiểm định viên trong trường hợp hết hạn",
      code: "1.000187",
      intro:
        "Dành cho kiểm định viên có chứng chỉ sắp hoặc đã hết hạn. Phải sát hạch đạt yêu cầu trước khi được cấp lại. Nộp 01 bộ hồ sơ trực tuyến, qua bưu chính hoặc trực tiếp. Miễn phí, giải quyết không quá 05 ngày làm việc kể từ khi nhận đủ hồ sơ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị cấp lại",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true },
            { id: "trinh_do_chuyen_mon", label: "Trình độ chuyên môn", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Đại học", "Thạc sĩ", "Tiến sĩ"], hint: "Tiêu chuẩn kiểm định viên theo Điều 9 Nghị định 44/2016/NĐ-CP là đại học trở lên." },
            { id: "chuyen_nganh_dao_tao", label: "Chuyên ngành kỹ thuật được đào tạo", type: "text", required: true, half: true, placeholder: "Cơ khí, Điện, Xây dựng..." },
          ],
        },
        {
          title: "Chứng chỉ kiểm định viên đã được cấp",
          fields: [
            { id: "so_chung_chi", label: "Số Chứng chỉ kiểm định viên đã được cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_chung_chi", label: "Ngày cấp chứng chỉ", type: "date", required: true, half: true },
            { id: "ngay_het_han_chung_chi", label: "Chứng chỉ hết hạn vào ngày", type: "date", required: true, half: true, future: true },
            { id: "co_quan_cap_chung_chi", label: "Cơ quan đã cấp chứng chỉ", type: "text", required: true, half: true, placeholder: "Tên cơ quan ghi trên chứng chỉ" },
            { id: "doi_tuong_kiem_dinh_hien_co", label: "Đối tượng kiểm định ghi trên chứng chỉ", type: "textarea", required: true, placeholder: "Mỗi đối tượng một dòng: nồi hơi, thiết bị nâng, thang máy, hệ thống lạnh..." },
          ],
        },
        {
          title: "Sát hạch và nơi nộp hồ sơ",
          fields: [
            { id: "ngay_sat_hach", label: "Ngày sát hạch trước khi cấp lại", type: "date", required: true, half: true, hint: "Phải sát hạch đạt yêu cầu trước khi nộp hồ sơ đề nghị cấp lại." },
            { id: "ket_qua_sat_hach", label: "Kết quả sát hạch", type: "select", required: true, half: true, placeholder: "Chọn kết quả", options: ["Đạt yêu cầu", "Chưa sát hạch", "Sát hạch chưa đạt"], hint: "Chỉ hồ sơ có kết quả sát hạch đạt yêu cầu mới đủ điều kiện cấp lại chứng chỉ." },
            { id: "co_quan_to_chuc_sat_hach", label: "Đơn vị tổ chức sát hạch", type: "text", required: false, half: true, placeholder: "Tên đơn vị tổ chức khóa sát hạch" },
            { id: "co_quan_tiep_nhan", label: "Cơ quan tiếp nhận hồ sơ", type: "select", required: true, placeholder: "Chọn cơ quan", options: ["Cơ quan chuyên môn thuộc bộ có thẩm quyền cấp Giấy chứng nhận đủ điều kiện hoạt động kiểm định (Phụ lục Ib Nghị định 44/2016/NĐ-CP)", "Sở Xây dựng TP. Hồ Chí Minh (theo phân cấp thay thẩm quyền của Bộ Xây dựng)", "Ủy ban nhân dân cấp tỉnh (theo phân cấp thay thẩm quyền của Bộ Công Thương)"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến qua Cổng Dịch vụ công Quốc gia", "Qua dịch vụ bưu chính", "Trực tiếp tại cơ quan tiếp nhận"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp lại chứng chỉ kiểm định viên (Mẫu số 03 Phụ lục II ban hành kèm Nghị định 04/2023/NĐ-CP)", required: true, template: "mau-don/_shared/Don-de-nghi-cap-lai-chung-chi-kiem-dinh-vien-mau-so-03.docx", note: "01 bản chính, do người đề nghị ký." },
        { id: "file_chung_chi_da_cap", label: "Bản gốc chứng chỉ kiểm định viên đã được cấp", required: true, note: "01 bản gốc." },
        { id: "file_ket_qua_sat_hach", label: "Kết quả sát hạch trước khi cấp lại", required: true, note: "01 bản. Đây là giấy tờ riêng của trường hợp hết hạn — không có kết quả sát hạch đạt yêu cầu thì chưa đủ điều kiện nộp hồ sơ." },
      ],
    },

    "1.000183": {
      procedure: "Cấp lại Chứng chỉ kiểm định viên đối với trường hợp bị hỏng hoặc mất",
      code: "1.000183",
      intro:
        "Chứng chỉ kiểm định viên bị hỏng hoặc mất thì đề nghị cấp lại, không phải sát hạch lại. Hồ sơ chỉ gồm đơn đề nghị và 02 ảnh. Nộp trực tuyến, qua bưu chính hoặc trực tiếp; miễn phí, giải quyết không quá 05 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị cấp lại",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Chứng chỉ đã được cấp và lý do cấp lại",
          fields: [
            { id: "so_chung_chi", label: "Số Chứng chỉ kiểm định viên đã được cấp", type: "text", required: true, half: true },
            { id: "ngay_cap_chung_chi", label: "Ngày cấp chứng chỉ", type: "date", required: true, half: true },
            { id: "co_quan_cap_chung_chi", label: "Cơ quan đã cấp chứng chỉ", type: "text", required: true, half: true, placeholder: "Tên cơ quan ghi trên chứng chỉ" },
            { id: "ly_do_cap_lai", label: "Lý do đề nghị cấp lại", type: "select", required: true, half: true, placeholder: "Chọn lý do", options: ["Chứng chỉ bị hỏng", "Chứng chỉ bị mất"] },
            { id: "co_quan_tiep_nhan", label: "Cơ quan tiếp nhận hồ sơ", type: "select", required: true, placeholder: "Chọn cơ quan", options: ["Cơ quan chuyên môn thuộc bộ có thẩm quyền cấp Giấy chứng nhận đủ điều kiện hoạt động kiểm định (Phụ lục Ib Nghị định 44/2016/NĐ-CP)", "Sở Xây dựng TP. Hồ Chí Minh (theo phân cấp thay thẩm quyền của Bộ Xây dựng)", "Ủy ban nhân dân cấp tỉnh (theo phân cấp thay thẩm quyền của Bộ Công Thương)"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến qua Cổng Dịch vụ công Quốc gia", "Qua dịch vụ bưu chính", "Trực tiếp tại cơ quan tiếp nhận"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị cấp lại chứng chỉ kiểm định viên (Mẫu số 03 Phụ lục II ban hành kèm Nghị định 04/2023/NĐ-CP)", required: true, template: "mau-don/_shared/Don-de-nghi-cap-lai-chung-chi-kiem-dinh-vien-mau-so-03.docx", note: "01 bản chính, do người đề nghị ký. Ghi rõ chứng chỉ bị hỏng hay bị mất." },
        { id: "file_anh", label: "02 ảnh màu cỡ 3cm x 4cm", required: true, note: "Ảnh của người đề nghị cấp lại, chụp trong khoảng thời gian 06 tháng kể từ ngày đề nghị." },
      ],
    },

    "1.003135": {
      procedure: "Cấp, cấp lại, chuyển đổi giấy chứng nhận khả năng chuyên môn, chứng chỉ chuyên môn",
      code: "1.003135",
      intro:
        "Dành cho thuyền viên, người lái phương tiện thủy nội địa. Nộp 01 bộ hồ sơ tại Sở Xây dựng (giấy chứng nhận khả năng chuyên môn thuyền trưởng, máy trưởng, chứng chỉ chuyên môn đặc biệt) hoặc cơ sở đào tạo (chứng chỉ nghiệp vụ, huấn luyện an toàn cơ bản). Giải quyết trong 05 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ tùy thân" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "giay_to_tuy_than", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Người Việt Nam ghi số định danh 12 chữ số; người nước ngoài ghi số hộ chiếu kèm nước cấp." },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "text", required: true, half: true, placeholder: "Số tại Việt Nam hoặc kèm mã quốc gia" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Loại giấy tờ đề nghị",
          fields: [
            { id: "loai_yeu_cau", label: "Đề nghị", type: "select", required: true, half: true, placeholder: "Chọn loại đề nghị", options: ["Cấp mới", "Cấp lại", "Chuyển đổi"] },
            { id: "loai_giay_to", label: "Loại giấy tờ", type: "select", required: true, half: true, placeholder: "Chọn loại giấy tờ", options: ["Giấy chứng nhận khả năng chuyên môn thuyền trưởng", "Giấy chứng nhận khả năng chuyên môn máy trưởng", "Chứng chỉ chuyên môn đặc biệt", "Chứng chỉ nghiệp vụ", "Chứng chỉ huấn luyện an toàn cơ bản"] },
            { id: "hang_chuyen_mon", label: "Hạng đề nghị (nếu là giấy chứng nhận khả năng chuyên môn)", type: "text", required: false, half: true, placeholder: "Hạng nhất, hạng nhì, hạng ba, hạng tư", hint: "Sở Xây dựng cấp cho thuyền trưởng từ hạng tư trở lên, máy trưởng từ hạng ba trở lên." },
            { id: "co_quan_tiep_nhan", label: "Cơ quan tiếp nhận hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn cơ quan", options: ["Sở Xây dựng nơi có cơ sở đào tạo", "Cơ sở đào tạo đủ điều kiện được công nhận"] },
            { id: "co_so_dao_tao", label: "Cơ sở đào tạo đã theo học", type: "text", required: true, placeholder: "Tên cơ sở đào tạo và tỉnh/thành phố", hint: "Sở Xây dựng có thẩm quyền là nơi cơ sở đào tạo này đóng trên địa bàn." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại cơ quan tiếp nhận", "Qua hệ thống bưu chính", "Trực tuyến qua hệ thống dịch vụ công"] },
          ],
        },
        {
          title: "Giấy tờ chuyên môn hiện có (khi cấp lại, chuyển đổi)",
          fields: [
            { id: "so_giay_to_hien_co", label: "Số giấy chứng nhận khả năng chuyên môn / chứng chỉ chuyên môn hiện có", type: "text", required: false, half: true },
            { id: "ngay_cap_giay_to_hien_co", label: "Ngày cấp", type: "date", required: false, half: true },
            { id: "co_quan_cap_giay_to_hien_co", label: "Cơ quan cấp", type: "text", required: false, half: true },
            { id: "do_nuoc_ngoai_cap", label: "Giấy tờ do cơ quan nước ngoài cấp?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không — do cơ quan Việt Nam cấp", "Có — do cơ quan có thẩm quyền của nước ngoài cấp"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị theo quy định", required: true, note: "01 bản chính hoặc biểu mẫu điện tử khi nộp trực tuyến." },
        { id: "file_giay_suc_khoe", label: "Giấy chứng nhận sức khỏe do cơ sở y tế có thẩm quyền cấp", required: true, note: "Bản chính, bản điện tử hoặc bản sao điện tử." },
        { id: "file_anh", label: "02 ảnh màu cỡ 2cm x 3cm", required: true, note: "Nền trắng, ảnh chụp không quá 06 tháng." },
        { id: "file_giay_to_chuyen_mon", label: "Giấy tờ chứng nhận về thuyền trưởng, máy trưởng hoặc chứng chỉ chuyên môn để chứng minh đủ điều kiện", required: false, note: "Chỉ với cấp lại, chuyển đổi. Nộp trực tiếp thì xuất trình bản chính; nộp bưu chính, trực tuyến thì dùng bản sao có chứng thực." },
      ],
    },

    "1.001692": {
      procedure: "Cấp chứng chỉ thẩm tra viên an toàn giao thông đường bộ",
      code: "1.001692",
      intro:
        "Do cơ sở đào tạo nộp cho cả khóa học viên, không phải học viên tự nộp. Nộp hồ sơ đến cơ quan chuyên môn thuộc Ủy ban nhân dân cấp tỉnh, trực tiếp hoặc qua bưu chính, trực tuyến. Cơ quan thẩm định và cấp chứng chỉ cho từng học viên trong 10 ngày làm việc kể từ khi nhận đủ hồ sơ. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Cơ sở đào tạo đề nghị cấp chứng chỉ",
          fields: [
            { id: "ten_to_chuc", label: "Tên cơ sở đào tạo", type: "text", required: true },
            { id: "ma_so_thue", label: "Mã số doanh nghiệp / Mã số thuế", type: "text", required: false, half: true, placeholder: "10 hoặc 13 chữ số", inputmode: "numeric", maxlength: 13, pattern: "\\d{10}(\\d{3})?" },
            { id: "so_quyet_dinh_thanh_lap", label: "Số quyết định thành lập (nếu là tổ chức, đơn vị sự nghiệp)", type: "text", required: false, half: true, placeholder: "Số — ngày cấp — cơ quan cấp" },
            { id: "dia_chi_to_chuc", label: "Địa chỉ trụ sở", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_dai_dien", label: "Người đại diện theo pháp luật", type: "text", required: true, half: true },
            { id: "chuc_vu_nguoi_dai_dien", label: "Chức vụ", type: "text", required: true, half: true, placeholder: "Giám đốc, Hiệu trưởng, Viện trưởng..." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true },
          ],
        },
        {
          title: "Khóa đào tạo thẩm tra viên an toàn giao thông đường bộ",
          fields: [
            { id: "ten_khoa_dao_tao", label: "Tên khóa đào tạo", type: "text", required: true, placeholder: "Khóa đào tạo thẩm tra viên an toàn giao thông đường bộ khóa ..." },
            { id: "ngay_khai_giang", label: "Ngày khai giảng", type: "date", required: true, half: true },
            { id: "ngay_be_giang", label: "Ngày bế giảng", type: "date", required: true, half: true },
            { id: "so_quyet_dinh_ket_qua", label: "Số quyết định công nhận kết quả thi", type: "text", required: true, half: true, placeholder: "Số — ngày ban hành" },
            { id: "ngay_quyet_dinh_ket_qua", label: "Ngày ban hành quyết định công nhận kết quả thi", type: "date", required: true, half: true },
            { id: "so_hoc_vien", label: "Số học viên đề nghị cấp chứng chỉ", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 25", inputmode: "numeric" },
            { id: "co_quan_tiep_nhan", label: "Cơ quan chuyên môn thuộc Ủy ban nhân dân cấp tỉnh nơi nộp hồ sơ", type: "text", required: true, half: true, placeholder: "Ví dụ: Sở Xây dựng tỉnh/thành phố ..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại cơ quan tiếp nhận", "Qua dịch vụ bưu chính", "Trực tuyến"], hint: "Nộp trực tiếp thì được viết phiếu hẹn ngay; nộp gián tiếp thì trong 02 ngày làm việc cơ quan mới thông báo nếu thiếu hồ sơ." },
          ],
        },
        {
          title: "Danh sách học viên đề nghị cấp chứng chỉ",
          fields: [
            { id: "danh_sach_hoc_vien", label: "Danh sách học viên", type: "textarea", required: true, placeholder: "Mỗi học viên một dòng: họ tên — ngày sinh — số định danh cá nhân — kết quả thi" },
            { id: "ghi_chu", label: "Ghi chú", type: "textarea", required: false, placeholder: "Thông tin cần lưu ý thêm về khóa đào tạo hoặc học viên (nếu có)" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_trinh", label: "Tờ trình cấp chứng chỉ theo quy định", required: true, note: "01 bản chính, do cơ sở đào tạo ký và đóng dấu.", template: "mau-don/1.001692/file_to_trinh__To-trinh-cap-chung-chi-theo-quy-dinh.docx" },
        { id: "file_quyet_dinh_ket_qua", label: "Quyết định công nhận kết quả thi của học viên tham gia khóa đào tạo", required: true, note: "01 bản chính. Danh sách học viên trong quyết định phải khớp với danh sách đề nghị cấp chứng chỉ." },
        { id: "file_anh_hoc_vien", label: "02 ảnh màu cỡ 4cm x 6cm của mỗi học viên (hoặc file ảnh điện tử định dạng JPG)", required: true, note: "Kiểu thẻ căn cước, chụp trong thời gian không quá 06 tháng." },
      ],
    },

    "1.003677": {
      procedure: "Khai báo tạm vắng",
      code: "1.003677",
      intro:
        "Khai báo với Công an cấp xã khi đi khỏi nơi cư trú. Giải quyết trong 01 ngày làm việc, trường hợp phức tạp không quá 02 ngày làm việc. Kết quả là Phiếu khai báo tạm vắng (Mẫu CT03). Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người khai báo tạm vắng",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, hint: "Ghi số định danh 12 chữ số; nếu dùng hộ chiếu thì ghi số hộ chiếu." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_thuong_tru", label: "Nơi thường trú hoặc nơi đang cư trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "truong_hop_khai_bao", label: "Thuộc trường hợp nào theo khoản 1 Điều 31 Luật Cư trú", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Điểm a — bị can, bị cáo tại ngoại; án treo; quản chế; cải tạo không giam giữ; tha tù trước hạn có điều kiện", "Điểm b — đang chấp hành biện pháp giáo dục tại xã, phường; được hoãn hoặc tạm đình chỉ đưa vào cơ sở giáo dục, cai nghiện bắt buộc, trường giáo dưỡng", "Điểm c — người trong độ tuổi nghĩa vụ quân sự hoặc đang phải thực hiện nghĩa vụ khác, đi khỏi xã nơi cư trú từ 01 ngày trở lên", "Điểm d — đi khỏi xã nơi thường trú từ 12 tháng liên tục trở lên"], hint: "Điểm a, b phải nộp thêm đề nghị khai báo và văn bản đồng ý của cơ quan quản lý; điểm c, d chỉ cần khai nội dung." },
            { id: "nguoi_khai_bao_thay", label: "Người khai báo thay (nếu người tạm vắng chưa thành niên)", type: "text", required: false, placeholder: "Họ tên cha, mẹ hoặc người giám hộ" },
          ],
        },
        {
          title: "Nội dung khai báo tạm vắng",
          fields: [
            { id: "ly_do_tam_vang", label: "Lý do tạm vắng", type: "text", required: true, placeholder: "Đi làm ăn xa, đi học, chữa bệnh, thăm thân..." },
            { id: "tu_ngay", label: "Tạm vắng từ ngày", type: "date", required: true, half: true, future: true },
            { id: "den_ngay", label: "Đến ngày", type: "date", required: true, half: true, future: true },
            { id: "dia_chi_noi_den", label: "Địa chỉ nơi đến", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố hoặc tên nước nếu ra nước ngoài" },
            { id: "hinh_thuc_khai_bao", label: "Hình thức khai báo", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Công an cấp xã hoặc địa điểm tiếp nhận khai báo", "Cổng dịch vụ công (quốc gia, Bộ Công an, quản lý cư trú)", "Ứng dụng VNeID trên thiết bị điện tử", "Số điện thoại hoặc hộp thư điện tử do cơ quan đăng ký cư trú thông báo"], hint: "Chỉ trường hợp điểm c, điểm d mới được khai báo qua điện thoại, hộp thư điện tử, cổng dịch vụ công hay ứng dụng. Điểm a, điểm b phải khai báo trực tiếp." },
          ],
        },
      ],
      uploads: [
        { id: "file_de_nghi_khai_bao", label: "Đề nghị khai báo tạm vắng", required: false, note: "Chỉ áp dụng với trường hợp điểm a, điểm b khoản 1 Điều 31 Luật Cư trú. 1 bản chính." },
        { id: "file_van_ban_dong_y", label: "Văn bản đồng ý của cơ quan có thẩm quyền giám sát, quản lý, giáo dục người đó", required: false, note: "Chỉ áp dụng với trường hợp điểm a, điểm b khoản 1 Điều 31 Luật Cư trú." },
      ],
    },

    "2.000539": {
      procedure: "Trình báo mất hộ chiếu phổ thông (thực hiện tại cấp trung ương)",
      code: "2.000539",
      intro:
        "Dành cho công dân Việt Nam bị mất hộ chiếu phổ thông ở trong nước. Hồ sơ chỉ gồm Đơn trình báo mẫu TK05. Nộp qua Cổng dịch vụ công, bưu chính công ích hoặc trực tiếp tại Cục Quản lý xuất nhập cảnh. Giải quyết trong 01 ngày làm việc; kết quả là Thông báo mẫu VB03. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người trình báo",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu đã mất" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ nhận kết quả", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện hợp pháp khai và ký thay (nếu có)", type: "text", required: false, placeholder: "Họ tên và quan hệ với người mất hộ chiếu", hint: "Áp dụng khi người mất hộ chiếu chưa đủ 14 tuổi, mất năng lực hành vi dân sự hoặc có khó khăn trong nhận thức, làm chủ hành vi." },
          ],
        },
        {
          title: "Hộ chiếu bị mất",
          fields: [
            { id: "so_ho_chieu", label: "Số hộ chiếu bị mất", type: "text", required: true, half: true, placeholder: "Ví dụ: C1234567" },
            { id: "ngay_cap_ho_chieu", label: "Ngày cấp hộ chiếu", type: "date", required: false, half: true },
            { id: "noi_cap_ho_chieu", label: "Nơi cấp hộ chiếu", type: "text", required: false, half: true, placeholder: "Cục Quản lý xuất nhập cảnh hoặc Công an tỉnh/thành phố" },
            { id: "ngay_phat_hien_mat", label: "Ngày phát hiện mất hộ chiếu", type: "date", required: true, half: true },
            { id: "hoan_canh_mat", label: "Địa điểm, hoàn cảnh mất hộ chiếu", type: "text", required: true, placeholder: "Trình bày ngắn gọn nơi và tình huống làm mất hộ chiếu" },
            { id: "hinh_thuc_nop", label: "Nơi nộp đơn trình báo", type: "select", required: true, placeholder: "Chọn nơi nộp", options: ["Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Dịch vụ bưu chính công ích", "Trực tiếp tại Cục Quản lý xuất nhập cảnh — số 44-46 Trần Phú, Ba Đình, Hà Nội", "Trực tiếp tại Cục Quản lý xuất nhập cảnh — số 333-335-337 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh", "Tại đơn vị kiểm soát xuất nhập cảnh thuộc Cục Quản lý xuất nhập cảnh"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_tk05", label: "Đơn trình báo mất hộ chiếu phổ thông (Mẫu TK05 ban hành kèm Thông tư 31/2023/TT-BCA)", required: true, note: "1 bản chính." },
      ],
    },

    "1.010386": {
      procedure: "Trình báo mất hộ chiếu phổ thông (thực hiện tại cấp xã)",
      code: "1.010386",
      intro:
        "Phải nộp đơn trong 02 ngày làm việc kể từ ngày phát hiện mất hộ chiếu. Nộp tại Công an cấp xã nơi gần nhất, qua Cổng dịch vụ công hoặc bưu chính công ích. Công an cấp xã thông báo trong 01 ngày làm việc, sau đó Cục Quản lý xuất nhập cảnh hủy giá trị sử dụng hộ chiếu. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người trình báo",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu đã mất" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ nhận kết quả", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện hợp pháp khai và ký thay (nếu có)", type: "text", required: false, placeholder: "Họ tên và quan hệ với người mất hộ chiếu", hint: "Áp dụng khi người mất hộ chiếu chưa đủ 14 tuổi, mất năng lực hành vi dân sự hoặc có khó khăn trong nhận thức, làm chủ hành vi." },
          ],
        },
        {
          title: "Hộ chiếu bị mất",
          fields: [
            { id: "so_ho_chieu", label: "Số hộ chiếu bị mất", type: "text", required: true, half: true, placeholder: "Ví dụ: C1234567" },
            { id: "ngay_cap_ho_chieu", label: "Ngày cấp hộ chiếu", type: "date", required: false, half: true },
            { id: "noi_cap_ho_chieu", label: "Nơi cấp hộ chiếu", type: "text", required: false, half: true, placeholder: "Cục Quản lý xuất nhập cảnh hoặc Công an tỉnh/thành phố" },
            { id: "ngay_phat_hien_mat", label: "Ngày phát hiện mất hộ chiếu", type: "date", required: true, half: true, hint: "Phải nộp đơn trong 02 ngày làm việc kể từ ngày này." },
            { id: "hoan_canh_mat", label: "Địa điểm, hoàn cảnh mất hộ chiếu", type: "text", required: true, placeholder: "Trình bày ngắn gọn nơi và tình huống làm mất hộ chiếu" },
            { id: "ly_do_bat_kha_khang", label: "Lý do bất khả kháng (nếu nộp muộn hơn 02 ngày làm việc)", type: "text", required: false, placeholder: "Ví dụ: đang điều trị bệnh, thiên tai, đang ở nơi không liên lạc được", hint: "Nộp muộn mà không giải thích cụ thể lý do bất khả kháng trong đơn thì hồ sơ có thể không được tiếp nhận." },
            { id: "cong_an_cap_xa", label: "Công an cấp xã nơi nộp đơn", type: "text", required: true, half: true, placeholder: "Công an xã/phường ... , tỉnh/thành phố", hint: "Được nộp tại Công an cấp xã nơi gần nhất, không bắt buộc là nơi thường trú." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp đơn", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại trụ sở Công an cấp xã", "Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Dịch vụ bưu chính công ích"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_tk05", label: "Đơn trình báo mất hộ chiếu phổ thông (Mẫu TK05 ban hành kèm Thông tư 31/2023/TT-BCA)", required: true, note: "01 bản chính." },
      ],
    },

    "1.010385": {
      procedure: "Trình báo mất hộ chiếu phổ thông (thực hiện tại cấp huyện)",
      code: "1.010385",
      intro:
        "Lưu ý: Công an cấp huyện đã kết thúc hoạt động từ 01/3/2025, nhiệm vụ chuyển về Công an cấp xã — nên nộp theo thủ tục cấp xã hoặc nộp trực tuyến. Phải nộp đơn trong 02 ngày làm việc kể từ ngày phát hiện mất hộ chiếu; miễn phí, giải quyết trong 01 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người trình báo",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu đã mất" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ nhận kết quả", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện hợp pháp khai và ký thay (nếu có)", type: "text", required: false, placeholder: "Họ tên và quan hệ với người mất hộ chiếu", hint: "Áp dụng khi người mất hộ chiếu chưa đủ 14 tuổi, mất năng lực hành vi dân sự hoặc có khó khăn trong nhận thức, làm chủ hành vi." },
          ],
        },
        {
          title: "Hộ chiếu bị mất",
          fields: [
            { id: "so_ho_chieu", label: "Số hộ chiếu bị mất", type: "text", required: true, half: true, placeholder: "Ví dụ: C1234567" },
            { id: "ngay_cap_ho_chieu", label: "Ngày cấp hộ chiếu", type: "date", required: false, half: true },
            { id: "noi_cap_ho_chieu", label: "Nơi cấp hộ chiếu", type: "text", required: false, half: true, placeholder: "Cục Quản lý xuất nhập cảnh hoặc Công an tỉnh/thành phố" },
            { id: "ngay_phat_hien_mat", label: "Ngày phát hiện mất hộ chiếu", type: "date", required: true, half: true, hint: "Phải nộp đơn trong 02 ngày làm việc kể từ ngày này." },
            { id: "hoan_canh_mat", label: "Địa điểm, hoàn cảnh mất hộ chiếu", type: "text", required: true, placeholder: "Trình bày ngắn gọn nơi và tình huống làm mất hộ chiếu" },
            { id: "ly_do_bat_kha_khang", label: "Lý do bất khả kháng (nếu nộp muộn hơn 02 ngày làm việc)", type: "text", required: false, placeholder: "Ví dụ: đang điều trị bệnh, thiên tai, đang ở nơi không liên lạc được", hint: "Nộp muộn mà không giải thích cụ thể lý do bất khả kháng trong đơn thì hồ sơ có thể không được tiếp nhận." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp đơn", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Dịch vụ bưu chính công ích", "Trực tiếp tại trụ sở Công an cấp huyện nơi gần nhất"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_tk05", label: "Đơn trình báo mất hộ chiếu phổ thông (Mẫu TK05 ban hành kèm Thông tư 31/2023/TT-BCA)", required: true, note: "01 bản chính." },
      ],
    },

    "1.010384": {
      procedure: "Khôi phục giá trị sử dụng hộ chiếu phổ thông (thực hiện tại cấp tỉnh)",
      code: "1.010384",
      intro:
        "Dành cho hộ chiếu đã bị hủy giá trị sử dụng do trình báo mất, nay tìm lại được. Chỉ khôi phục khi hộ chiếu còn nguyên vẹn VÀ còn thị thực nước ngoài còn thời hạn. Nộp tại Phòng Quản lý xuất nhập cảnh Công an cấp tỉnh nơi thuận lợi; giải quyết không quá 05 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện hợp pháp khai và ký thay (nếu có)", type: "text", required: false, placeholder: "Họ tên và quan hệ với người đề nghị", hint: "Áp dụng khi người đề nghị chưa đủ 14 tuổi, mất năng lực hành vi dân sự hoặc có khó khăn trong nhận thức, làm chủ hành vi." },
          ],
        },
        {
          title: "Hộ chiếu tìm lại được và điều kiện khôi phục",
          fields: [
            { id: "so_ho_chieu", label: "Số hộ chiếu đề nghị khôi phục", type: "text", required: true, half: true, placeholder: "Ví dụ: C1234567" },
            { id: "ngay_cap_ho_chieu", label: "Ngày cấp hộ chiếu", type: "date", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "tinh_trang_ho_chieu", label: "Tình trạng hộ chiếu tìm lại được", type: "select", required: true, half: true, placeholder: "Chọn tình trạng", options: ["Còn nguyên vẹn", "Bị rách, ướt, mờ thông tin hoặc hư hỏng"], hint: "Hộ chiếu không còn nguyên vẹn thì không được khôi phục, phải đề nghị cấp hộ chiếu mới." },
            { id: "nuoc_cap_thi_thuc", label: "Nước cấp thị thực còn thời hạn trong hộ chiếu", type: "text", required: true, half: true, placeholder: "Tên nước cấp thị thực", hint: "Hộ chiếu phải còn thị thực do nước ngoài cấp còn thời hạn thì mới đủ điều kiện khôi phục." },
            { id: "ngay_het_han_thi_thuc", label: "Thị thực có thời hạn đến ngày", type: "date", required: true, half: true, future: true, hint: "Thị thực đã hết hạn thì không đủ điều kiện khôi phục giá trị sử dụng hộ chiếu." },
            { id: "noi_nop", label: "Phòng Quản lý xuất nhập cảnh Công an cấp tỉnh nơi nộp hồ sơ", type: "text", required: true, placeholder: "Công an tỉnh/thành phố ...", hint: "Được chọn nơi thuận lợi, không bắt buộc là nơi thường trú." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Phòng Quản lý xuất nhập cảnh Công an cấp tỉnh", "Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an"] },
            { id: "hinh_thuc_nhan_ket_qua", label: "Hình thức nhận kết quả", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại nơi đã nộp hồ sơ", "Qua dịch vụ bưu chính (tự trả phí chuyển phát)"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_tk04", label: "Tờ khai đề nghị khôi phục giá trị sử dụng hộ chiếu phổ thông (Mẫu TK04 ban hành kèm Thông tư 31/2023/TT-BCA)", required: true, note: "01 bản chính." },
        { id: "file_ho_chieu", label: "Hộ chiếu phổ thông còn nguyên vẹn và có thị thực do nước ngoài cấp còn thời hạn", required: true, note: "01 bản chính. Nộp trực tuyến thì thành phần hồ sơ phải được chứng thực điện tử, nếu chưa thì gửi qua dịch vụ bưu chính công ích." },
      ],
    },

    "1.010382": {
      procedure: "Khôi phục giá trị sử dụng hộ chiếu phổ thông (thực hiện tại cấp trung ương)",
      code: "1.010382",
      intro:
        "Dành cho hộ chiếu đã bị hủy giá trị sử dụng do trình báo mất, nay tìm lại được. Chỉ khôi phục khi hộ chiếu còn nguyên vẹn VÀ còn thị thực nước ngoài còn thời hạn. Nộp tại Cục Quản lý xuất nhập cảnh (Hà Nội hoặc TP. Hồ Chí Minh); giải quyết không quá 03 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người đề nghị",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "nguoi_dai_dien", label: "Người đại diện hợp pháp khai và ký thay (nếu có)", type: "text", required: false, placeholder: "Họ tên và quan hệ với người đề nghị", hint: "Áp dụng khi người đề nghị chưa đủ 14 tuổi, mất năng lực hành vi dân sự hoặc có khó khăn trong nhận thức, làm chủ hành vi." },
          ],
        },
        {
          title: "Hộ chiếu tìm lại được và điều kiện khôi phục",
          fields: [
            { id: "so_ho_chieu", label: "Số hộ chiếu đề nghị khôi phục", type: "text", required: true, half: true, placeholder: "Ví dụ: C1234567" },
            { id: "ngay_cap_ho_chieu", label: "Ngày cấp hộ chiếu", type: "date", required: true, half: true },
            { id: "ngay_het_han_ho_chieu", label: "Hộ chiếu có giá trị đến ngày", type: "date", required: true, half: true, future: true },
            { id: "tinh_trang_ho_chieu", label: "Tình trạng hộ chiếu tìm lại được", type: "select", required: true, half: true, placeholder: "Chọn tình trạng", options: ["Còn nguyên vẹn", "Bị rách, ướt, mờ thông tin hoặc hư hỏng"], hint: "Hộ chiếu không còn nguyên vẹn thì không được khôi phục, phải đề nghị cấp hộ chiếu mới." },
            { id: "nuoc_cap_thi_thuc", label: "Nước cấp thị thực còn thời hạn trong hộ chiếu", type: "text", required: true, half: true, placeholder: "Tên nước cấp thị thực", hint: "Hộ chiếu phải còn thị thực do nước ngoài cấp còn thời hạn thì mới đủ điều kiện khôi phục." },
            { id: "ngay_het_han_thi_thuc", label: "Thị thực có thời hạn đến ngày", type: "date", required: true, half: true, future: true, hint: "Thị thực đã hết hạn thì không đủ điều kiện khôi phục giá trị sử dụng hộ chiếu." },
            { id: "hinh_thuc_nop", label: "Nơi nộp hồ sơ", type: "select", required: true, placeholder: "Chọn nơi nộp", options: ["Trực tiếp tại Cục Quản lý xuất nhập cảnh — số 44-46 Trần Phú, Ba Đình, Hà Nội", "Trực tiếp tại Cục Quản lý xuất nhập cảnh — số 333-335-337 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh", "Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an"] },
            { id: "hinh_thuc_nhan_ket_qua", label: "Hình thức nhận kết quả", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cục Quản lý xuất nhập cảnh", "Qua dịch vụ bưu chính (tự trả phí chuyển phát)"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_tk04", label: "Tờ khai đề nghị khôi phục giá trị sử dụng hộ chiếu phổ thông (Mẫu TK04 ban hành kèm Thông tư 31/2023/TT-BCA)", required: true, note: "01 bản chính." },
        { id: "file_ho_chieu", label: "Hộ chiếu phổ thông còn nguyên vẹn và có thị thực do nước ngoài cấp còn thời hạn", required: true, note: "01 bản chính. Nộp trực tuyến thì thành phần hồ sơ phải được chứng thực điện tử, nếu chưa thì gửi qua dịch vụ bưu chính công ích." },
      ],
    },

    "2.001159": {
      procedure: "Thông báo lưu trú",
      code: "2.001159",
      intro:
        "Người thông báo là đại diện nơi có người đến ở — chủ hộ, khách sạn, bệnh viện, cơ sở lưu trú khu công nghiệp — không phải người đến lưu trú tự khai. Phải thông báo trước 23 giờ ngày bắt đầu lưu trú; người đến sau 23 giờ thì thông báo trước 08 giờ sáng hôm sau. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Nơi lưu trú và người thông báo",
          fields: [
            { id: "loai_co_so_luu_tru", label: "Loại nơi lưu trú", type: "select", required: true, placeholder: "Chọn loại nơi lưu trú", options: ["Hộ gia đình", "Cơ sở lưu trú du lịch (khách sạn, nhà nghỉ, homestay)", "Cơ sở lưu trú ở khu công nghiệp", "Cơ sở khám bệnh, chữa bệnh", "Cơ sở khác có chức năng lưu trú"] },
            { id: "ten_co_so_hoac_chu_ho", label: "Tên cơ sở lưu trú hoặc họ tên chủ hộ", type: "text", required: true },
            { id: "dia_chi_luu_tru", label: "Địa chỉ nơi lưu trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ho_ten_nguoi_thong_bao", label: "Họ tên người thực hiện thông báo", type: "text", required: true, half: true, placeholder: "Chủ hộ, thành viên hộ gia đình hoặc đại diện cơ sở" },
            { id: "so_dien_thoai", label: "Số điện thoại người thông báo", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Người đến lưu trú",
          fields: [
            { id: "ho_ten_nguoi_luu_tru", label: "Họ, chữ đệm và tên người đến lưu trú", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "so_dinh_danh_nguoi_luu_tru", label: "Số định danh cá nhân của người đến lưu trú", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "quan_he_voi_chu_ho", label: "Quan hệ với chủ hộ hoặc lý do lưu trú", type: "text", required: true, half: true, placeholder: "Con, cháu, anh, chị, em ruột, khách du lịch, bệnh nhân nội trú...", hint: "Ông, bà, cha, mẹ, vợ, chồng, con, cháu, anh, chị, em ruột đến lưu trú nhiều lần thì chỉ cần thông báo một lần." },
            { id: "tu_ngay", label: "Lưu trú từ ngày", type: "date", required: true, half: true, future: true },
            { id: "den_ngay", label: "Dự kiến đến ngày", type: "date", required: false, half: true, future: true },
            { id: "hinh_thuc_thong_bao", label: "Hình thức thông báo", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Ứng dụng VNeID", "Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Số điện thoại hoặc hộp thư điện tử do cơ quan đăng ký cư trú thông báo, niêm yết", "Trực tiếp tại Công an cấp xã hoặc địa điểm tiếp nhận thông báo lưu trú"] },
          ],
        },
      ],
      uploads: [
        { id: "file_danh_sach_noi_tru", label: "Danh sách người đến điều trị nội trú", required: false, note: "Chỉ áp dụng với cơ sở khám bệnh, chữa bệnh." },
      ],
    },

    "1.010028": {
      procedure: "Xóa đăng ký tạm trú",
      code: "1.010028",
      intro:
        "Kê khai theo Tờ khai thay đổi thông tin cư trú (Mẫu CT01). Nộp tại Công an cấp xã, giải quyết trong 02 ngày làm việc. Phần lớn trường hợp không phải nộp giấy tờ chứng minh vì cơ quan tự khai thác từ cơ sở dữ liệu. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người bị xóa đăng ký tạm trú",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "noi_tam_tru", label: "Nơi tạm trú đề nghị xóa đăng ký", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "ho_ten_chu_ho", label: "Họ tên chủ hộ nơi tạm trú", type: "text", required: false, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Lý do xóa đăng ký tạm trú và người đề nghị",
          fields: [
            { id: "ly_do_xoa", label: "Thuộc trường hợp nào theo Điều 29 Luật Cư trú", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Đã được đăng ký thường trú tại chính nơi tạm trú", "Vắng mặt liên tục tại nơi tạm trú từ 06 tháng trở lên mà không đăng ký tạm trú tại chỗ ở khác", "Đã chấm dứt việc thuê, mượn, ở nhờ mà không đăng ký tạm trú tại chỗ ở khác", "Chỗ ở đã chuyển quyền sở hữu cho người khác và chủ mới không đồng ý cho tiếp tục ở", "Chỗ ở đã bị phá dỡ, tịch thu hoặc phương tiện đã bị xóa đăng ký", "Chết, có quyết định tuyên bố mất tích hoặc đã chết", "Đã thôi quốc tịch, bị tước quốc tịch hoặc bị hủy quyết định cho nhập quốc tịch Việt Nam", "Có quyết định hủy bỏ đăng ký tạm trú"] },
            { id: "ngay_phat_sinh", label: "Ngày phát sinh căn cứ xóa đăng ký", type: "date", required: false, half: true, placeholder: "Ngày chuyển đi, chấm dứt thuê, chuyển quyền sở hữu..." },
            { id: "nguoi_de_nghi", label: "Người đề nghị xóa đăng ký tạm trú", type: "select", required: true, half: true, placeholder: "Chọn người đề nghị", options: ["Chính người bị xóa đăng ký tạm trú", "Chủ hộ hoặc chủ sở hữu chỗ ở", "Đại diện cơ quan, tổ chức quản lý nơi tạm trú"] },
            { id: "ho_ten_nguoi_de_nghi", label: "Họ tên người đề nghị (nếu không phải người bị xóa đăng ký)", type: "text", required: false, half: true },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến qua VNeID, Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Trực tiếp tại Công an cấp xã", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_ct01", label: "Tờ khai thay đổi thông tin cư trú (Mẫu CT01 ban hành kèm Thông tư 53/2025/TT-BCA)", required: true, template: "mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc", note: "1 bản chính, đã điền và ký." },
        { id: "file_chung_minh_xoa", label: "Giấy tờ, tài liệu chứng minh thuộc trường hợp xóa đăng ký tạm trú", required: false, note: "Chỉ xuất trình khi thông tin chưa được kết nối, chia sẻ với cơ quan đăng ký cư trú." },
      ],
    },

    "1.002755": {
      procedure: "Gia hạn tạm trú",
      code: "1.002755",
      intro:
        "Phải làm thủ tục trong 15 ngày TRƯỚC ngày kết thúc thời hạn tạm trú — quá hạn là mất hiệu lực, phải đăng ký lại từ đầu. Kê khai theo Mẫu CT01, nộp tại Công an cấp xã, giải quyết trong 03 ngày làm việc. Lệ phí 5.000-7.000 đồng trực tuyến, 10.000 đồng/người trực tiếp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người gia hạn tạm trú",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_tam_tru", label: "Nơi tạm trú đang đăng ký", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Thời hạn gia hạn và người đề nghị",
          fields: [
            { id: "ngay_het_han_tam_tru", label: "Thời hạn tạm trú hiện tại kết thúc vào ngày", type: "date", required: true, half: true, future: true, hint: "Hồ sơ gia hạn phải nộp trong 15 ngày trước ngày này." },
            { id: "thoi_han_gia_han", label: "Thời hạn đề nghị gia hạn", type: "select", required: true, half: true, placeholder: "Chọn thời hạn", options: ["06 tháng", "12 tháng", "24 tháng"], hint: "Mỗi lần tạm trú tối đa 02 năm, được gia hạn nhiều lần." },
            { id: "loai_dang_ky", label: "Hình thức gia hạn tạm trú", type: "select", required: true, placeholder: "Chọn hình thức", options: ["Cá nhân, hộ gia đình", "Theo danh sách (nhiều người cùng một chỗ ở)", "Tại nơi đơn vị đóng quân, nhà ở công vụ trong Công an nhân dân, Quân đội nhân dân"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "y_kien_chu_so_huu", label: "Chủ sở hữu chỗ ở hợp pháp đồng ý", type: "text", required: true, half: true, placeholder: "Họ tên chủ sở hữu đã ghi ý kiến đồng ý trong tờ khai" },
            { id: "y_kien_cha_me", label: "Ý kiến đồng ý của cha, mẹ hoặc người giám hộ (nếu người gia hạn chưa thành niên)", type: "text", required: false, half: true, placeholder: "Họ tên cha, mẹ hoặc người giám hộ" },
            { id: "nguoi_ke_khai", label: "Người kê khai hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn người kê khai", options: ["Chính người gia hạn tạm trú", "Đại diện thành viên hộ gia đình kê khai thay"], hint: "Đại diện hộ gia đình được gia hạn cho các thành viên khác khi chủ sở hữu chỗ ở đồng ý, và không phải xuất trình giấy tờ chứng minh chỗ ở hợp pháp." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến qua VNeID, Cổng Dịch vụ công quốc gia hoặc Cổng dịch vụ công Bộ Công an", "Trực tiếp tại Công an cấp xã"], hint: "Nộp trực tuyến thì bản quét, bản chụp giấy tờ KHÔNG bắt buộc công chứng, chứng thực hay ký số." },
          ],
        },
      ],
      uploads: [
        { id: "file_ct01", label: "Tờ khai thay đổi thông tin cư trú (Mẫu CT01 ban hành kèm Thông tư 53/2025/TT-BCA)", required: true, template: "mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc", note: "1 bản chính, ghi rõ ý kiến đồng ý của chủ sở hữu chỗ ở hợp pháp (và của cha, mẹ nếu người gia hạn chưa thành niên), trừ trường hợp đã có ý kiến đồng ý bằng văn bản." },
        { id: "file_van_ban_de_nghi_danh_sach", label: "Văn bản đề nghị gia hạn tạm trú kèm danh sách người gia hạn", required: false, note: "Chỉ nộp khi gia hạn theo danh sách." },
        { id: "file_gioi_thieu_don_vi", label: "Giấy giới thiệu của đơn vị (Công an nhân dân, Quân đội nhân dân)", required: false, note: "Chỉ nộp khi gia hạn tại nơi đơn vị đóng quân, nhà ở công vụ." },
        { id: "file_cho_o", label: "Giấy tờ chứng minh chỗ ở hợp pháp", required: false, note: "Không phải nộp khi đại diện hộ gia đình gia hạn cho thành viên và được chủ sở hữu chỗ ở đồng ý, hoặc khi cơ quan đã khai thác được thông tin từ cơ sở dữ liệu quốc gia, cơ sở dữ liệu chuyên ngành — trường hợp đó cơ quan không được yêu cầu bạn nộp." },
      ],
    },

    "3.000001": {
      procedure: "Cấp điện mới từ lưới điện hạ áp",
      code: "3.000001",
      intro:
        "Đăng ký mua điện mới từ lưới hạ áp với Tập đoàn Điện lực Việt Nam. Miễn phí, giải quyết trong 07 ngày làm việc, gồm ba bước: tiếp nhận yêu cầu → khảo sát → lắp đặt, nghiệm thu thiết bị đo đếm và ký hợp đồng mua bán điện. Giấy tờ cần nộp phụ thuộc vào nhóm khách hàng bạn chọn bên dưới. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin khách hàng mua điện",
          fields: [
            { id: "ten_khach_hang", label: "Tên khách hàng (cá nhân hoặc tổ chức)", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ tùy thân hoặc giấy chứng nhận đăng ký doanh nghiệp" },
            { id: "loai_khach_hang", label: "Loại khách hàng", type: "select", required: true, half: true, placeholder: "Chọn loại khách hàng", options: ["Cá nhân, hộ gia đình", "Tổ chức, doanh nghiệp, hợp tác xã"] },
            { id: "so_dinh_danh_ma_so_thue", label: "Số định danh cá nhân / Mã số doanh nghiệp", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là cá nhân", hint: "Cá nhân ghi số định danh 12 chữ số; tổ chức ghi mã số doanh nghiệp. Người nước ngoài ghi số hộ chiếu." },
            { id: "dia_chi_su_dung_dien", label: "Địa chỉ nơi sử dụng điện", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
          ],
        },
        {
          title: "Nhu cầu sử dụng điện",
          fields: [
            { id: "nhom_khach_hang", label: "Nhóm khách hàng", type: "select", required: true, placeholder: "Chọn nhóm khách hàng", options: ["Mua điện sinh hoạt", "Mua điện sinh hoạt, sử dụng chung công tơ", "Tách công tơ dùng chung", "Mua điện ngoài sinh hoạt, công suất lớn nhất dưới 40kW", "Mua điện ngoài sinh hoạt, công suất lớn nhất từ 40kW trở lên"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "so_pha", label: "Số pha đề nghị cấp", type: "select", required: true, half: true, placeholder: "Chọn số pha", options: ["01 pha", "03 pha"] },
            { id: "cong_suat_de_nghi", label: "Công suất đề nghị (kW)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 15", inputmode: "numeric", hint: "Từ 40kW trở lên phải nộp thêm bản đăng ký biểu đồ phụ tải nếu là khách hàng sản xuất, kinh doanh dịch vụ." },
            { id: "muc_dich_su_dung", label: "Mục đích sử dụng điện", type: "text", required: true, placeholder: "Sinh hoạt gia đình, sản xuất, kinh doanh dịch vụ, cơ quan hành chính..." },
            { id: "so_ho_dung_chung", label: "Số hộ dùng chung công tơ", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 3", inputmode: "numeric", hint: "Chỉ điền khi mua điện sinh hoạt sử dụng chung công tơ — mỗi hộ dùng chung phải ký vào giấy ủy quyền." },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi_mua_dien", label: "Giấy đề nghị mua điện", required: true, note: "01 bản chính. Áp dụng cho mọi nhóm khách hàng." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của cá nhân hoặc người đại diện hợp pháp của tổ chức", required: true, note: "01 bản sao." },
        { id: "file_giay_to_chu_the_hdmbd", label: "Giấy tờ xác định chủ thể hợp đồng mua bán điện", required: true, note: "01 bản sao, phải có tên tổ chức/cá nhân tại địa điểm mua điện: giấy chứng nhận quyền sở hữu nhà, giấy chứng nhận quyền sử dụng đất, hợp đồng mua bán nhà, quyết định phân nhà, hợp đồng thuê nhà từ 01 năm trở lên kèm đồng ý của chủ sở hữu, hợp đồng ủy quyền quản lý sử dụng nhà/đất, giấy chứng nhận đăng ký doanh nghiệp, đăng ký hộ kinh doanh, giấy phép đầu tư, quyết định thành lập đơn vị." },
        { id: "file_giay_to_muc_dich_su_dung", label: "Giấy tờ xác định mục đích sử dụng điện", required: false, note: "01 bản sao. Chỉ áp dụng với khách hàng mua điện NGOÀI sinh hoạt." },
        { id: "file_bieu_do_phu_tai", label: "Bản đăng ký biểu đồ phụ tải", required: false, note: "01 bản chính. Chỉ áp dụng với khách hàng ngoài sinh hoạt có công suất lớn nhất từ 40kW trở lên và thuộc diện sản xuất, kinh doanh dịch vụ." },
        { id: "file_giay_uy_quyen_ho_dung_chung", label: "Giấy ủy quyền có chữ ký của các hộ dùng chung", required: false, note: "01 bản chính. Chỉ áp dụng khi mua điện sinh hoạt sử dụng chung công tơ — thiếu chữ ký của một hộ là hồ sơ chưa hợp lệ." },
        { id: "file_giay_to_cu_tru_ho_dung_chung", label: "Giấy tờ chứng minh cư trú của các hộ dùng chung", required: false, note: "01 bản sao. Chỉ áp dụng khi sử dụng chung công tơ." },
        { id: "file_cam_ket_no_tien_dien", label: "Giấy cam kết thanh toán hết nợ tiền điện với chủ hợp đồng đang dùng chung", required: false, note: "01 bản chính. Chỉ áp dụng khi tách công tơ dùng chung — Điện lực không tách công tơ nếu còn nợ tiền điện chưa thanh toán." },
      ],
    },

    "1.002179": {
      procedure: "Đăng ký, đăng ký lại, điều chỉnh đóng BHXH tự nguyện; cấp sổ BHXH",
      code: "1.002179",
      intro:
        "Dành cho người tham gia bảo hiểm xã hội tự nguyện. Nộp cho cơ quan BHXH trên phạm vi toàn quốc, cho Tổ chức dịch vụ thu, hoặc trực tuyến qua Cổng Dịch vụ công. Miễn phí, giải quyết trong 05 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người tham gia",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Gồm đúng 12 chữ số như trên thẻ căn cước." },
            { id: "ma_so_bhxh", label: "Mã số BHXH (nếu đã có)", type: "text", required: false, half: true, placeholder: "10 chữ số" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ thường trú", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Nội dung đăng ký và phương thức đóng",
          fields: [
            { id: "loai_yeu_cau", label: "Nội dung đề nghị", type: "select", required: true, placeholder: "Chọn nội dung", options: ["Đăng ký tham gia lần đầu", "Đăng ký lại sau thời gian dừng đóng", "Điều chỉnh mức thu nhập hoặc phương thức đóng", "Hoàn trả tiền đã đóng"], hint: "Quyết định giấy tờ cần nộp ở phần hồ sơ bên dưới." },
            { id: "phuong_thuc_dong", label: "Phương thức đóng", type: "select", required: true, half: true, placeholder: "Chọn phương thức", options: ["Hàng tháng", "03 tháng một lần", "06 tháng một lần", "12 tháng một lần", "Một lần cho nhiều năm về sau", "Một lần cho những năm còn thiếu"] },
            { id: "muc_thu_nhap_lua_chon", label: "Mức thu nhập tháng làm căn cứ đóng (đồng)", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 1500000", inputmode: "numeric" },
            { id: "noi_nop_ho_so", label: "Nơi nộp hồ sơ và đóng tiền", type: "select", required: true, half: true, placeholder: "Chọn nơi nộp", options: ["Cơ quan BHXH (trên phạm vi toàn quốc)", "Tổ chức dịch vụ thu BHXH", "Cổng Dịch vụ công (nộp và đóng tiền trực tuyến)"] },
            { id: "hinh_thuc_nhan_ket_qua", label: "Hình thức nhận kết quả", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại nơi nộp hồ sơ", "Qua dịch vụ bưu chính", "Bản điện tử trên Cổng Dịch vụ công"] },
          ],
        },
      ],
      uploads: [
        { id: "file_tk1_ts", label: "Tờ khai tham gia, điều chỉnh thông tin BHXH, BHYT (Mẫu TK1-TS)", required: false, note: "01 bản chính. Chỉ khi đóng trực tiếp cho cơ quan BHXH hoặc Tổ chức dịch vụ; nộp qua Cổng Dịch vụ công thì không cần." },
        { id: "file_to_khai_02tk", label: "Tờ khai điện tử đăng ký tham gia BHXH tự nguyện trên Cổng Dịch vụ công (Mẫu 02-TK)", required: false, note: "01 bản chính điện tử. Chỉ áp dụng khi nộp hồ sơ qua Cổng Dịch vụ công — khai trực tiếp trên cổng, không phải tải tệp lên." },
        { id: "file_so_bhxh", label: "Sổ BHXH", required: false, note: "Chỉ nộp khi đề nghị hoàn trả tiền đã đóng." },
        { id: "file_giay_chung_tu", label: "Giấy chứng tử", required: false, note: "Chỉ nộp khi đề nghị hoàn trả tiền đã đóng của người tham gia đã chết." },
        { id: "file_d05_ts", label: "Danh sách người tham gia BHXH tự nguyện (Mẫu D05-TS)", required: false, note: "01 bản chính. Do Tổ chức dịch vụ thu lập — người tham gia không phải chuẩn bị." },
        { id: "file_c66a_hd", label: "Giấy thanh toán thù lao cho tổ chức làm dịch vụ thu (Mẫu C66a-HD)", required: false, note: "01 bản chính. Do Tổ chức dịch vụ thu lập — người tham gia không phải chuẩn bị." },
      ],
    },

    "2.000821": {
      procedure: "Giải quyết hưởng chế độ tử tuất",
      code: "2.000821",
      intro:
        "Thân nhân người lao động đã mất lập hồ sơ đề nghị hưởng trợ cấp mai táng và trợ cấp tuất. Miễn phí, giải quyết trong 08 ngày làm việc. Nơi nộp tùy tình trạng tham gia BHXH của người đã mất — chọn ở mục dưới để biết nộp ở đâu và cần giấy tờ gì. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động đã mất",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người đã mất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "ngay_chet", label: "Ngày chết (hoặc ngày Tòa án tuyên bố là đã chết)", type: "date", required: true, half: true },
            { id: "tinh_trang_tham_gia", label: "Tình trạng tham gia BHXH của người đã mất", type: "select", required: true, placeholder: "Chọn tình trạng", options: ["Đang đóng BHXH bắt buộc", "Đang bảo lưu thời gian đóng BHXH bắt buộc", "Đang chờ đủ tuổi hưởng lương hưu, trợ cấp cán bộ xã hàng tháng", "Đang tham gia BHXH tự nguyện", "Đang hưởng lương hưu hoặc trợ cấp BHXH hàng tháng", "Đang tạm dừng hưởng lương hưu, trợ cấp BHXH hàng tháng"], hint: "Đang đóng BHXH bắt buộc thì nộp hồ sơ qua đơn vị sử dụng lao động; các trường hợp còn lại thân nhân nộp thẳng cho cơ quan BHXH." },
            { id: "chet_do_tnld_bnn", label: "Chết do tai nạn lao động hoặc bệnh nghề nghiệp?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có — chết do tai nạn lao động, bệnh nghề nghiệp"] },
            { id: "ten_don_vi_sdld", label: "Tên đơn vị sử dụng lao động (nếu đang đóng BHXH bắt buộc)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Thân nhân đề nghị hưởng chế độ",
          fields: [
            { id: "ho_ten_than_nhan", label: "Họ, chữ đệm và tên người đứng đơn", type: "text", required: true, half: true },
            { id: "quan_he_voi_nguoi_chet", label: "Quan hệ với người đã mất", type: "text", required: true, half: true, placeholder: "Vợ, chồng, con, cha, mẹ, người nuôi dưỡng..." },
            { id: "so_dinh_danh_than_nhan", label: "Số định danh cá nhân của người đứng đơn", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "loai_tro_cap_de_nghi", label: "Chế độ tuất đề nghị hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Trợ cấp tuất hàng tháng", "Trợ cấp tuất một lần", "Chưa xác định, đề nghị cơ quan BHXH xét theo quy định"], hint: "Trợ cấp mai táng được giải quyết trong mọi trường hợp, không phải chọn." },
            { id: "than_nhan_suy_giam_kn_ld", label: "Có thân nhân bị suy giảm khả năng lao động từ 81% trở lên?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — hưởng trợ cấp tuất hàng tháng do suy giảm khả năng lao động"] },
            { id: "danh_sach_than_nhan", label: "Danh sách thân nhân đề nghị hưởng trợ cấp tuất", type: "textarea", required: true, placeholder: "Mỗi người một dòng: họ tên — ngày sinh — số định danh — quan hệ với người đã mất — tình trạng (đi học, mất sức lao động...)" },
            { id: "phuc_vu_quan_doi_truoc_2007", label: "Người đã mất có thời gian phục vụ trong Quân đội trước 01/01/2007 tại địa bàn có phụ cấp khu vực?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — sổ BHXH chưa thể hiện đầy đủ thông tin phụ cấp khu vực"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_09hsb", label: "Tờ khai của thân nhân (Mẫu 09-HSB)", required: true, note: "01 bản chính. Áp dụng cho mọi trường hợp." },
        { id: "file_giay_chung_tu", label: "Giấy chứng tử, giấy báo tử, trích lục khai tử hoặc quyết định tuyên bố là đã chết của Tòa án", required: true, note: "01 bản sao. Nộp trực tuyến thì được dùng bản chính điện tử." },
        { id: "file_so_bhxh", label: "Sổ BHXH", required: false, note: "01 bản chính. Chỉ áp dụng với thân nhân của người đang đóng hoặc đang bảo lưu thời gian đóng BHXH." },
        { id: "file_bien_ban_giam_dinh", label: "Biên bản giám định mức suy giảm khả năng lao động của Hội đồng giám định y khoa", required: false, note: "01 bản chính, đối với thân nhân bị suy giảm khả năng lao động từ 81% trở lên khi hưởng trợ cấp tuất hàng tháng." },
        { id: "file_bien_ban_dieu_tra_tnld", label: "Biên bản điều tra tai nạn lao động hoặc bản sao bệnh án điều trị bệnh nghề nghiệp", required: false, note: "01 bản sao. Chỉ áp dụng khi người lao động chết do tai nạn lao động, bệnh nghề nghiệp." },
        { id: "file_ban_khai_quan_doi", label: "Bản khai cá nhân về thời gian, địa bàn phục vụ trong Quân đội có hưởng phụ cấp khu vực (Mẫu 04C-HBQP)", required: false, note: "01 bản chính (Mẫu 04C-HBQP). Chỉ với người phục vụ trong Quân đội trước 01/01/2007 tại địa bàn có phụ cấp khu vực." },
        { id: "file_hoa_don_phi_giam_dinh", label: "Hóa đơn, chứng từ thu phí giám định kèm bảng kê nội dung giám định", required: false, note: "01 bản chính, của cơ sở thực hiện giám định y khoa. Chỉ nộp khi đề nghị thanh toán phí giám định y khoa." },
      ],
    },

    "1.001731": {
      procedure: "Hỗ trợ chi phí mai táng cho đối tượng bảo trợ xã hội",
      code: "1.001731",
      intro:
        "Người khai là cá nhân, hộ gia đình, cơ quan hoặc tổ chức ĐỨNG RA TỔ CHỨC MAI TÁNG — không nhất thiết là thân nhân. Gửi hồ sơ đến Chủ tịch Ủy ban nhân dân cấp xã; trong 03 ngày làm việc Chủ tịch xã quyết định hỗ trợ và chi trả kinh phí. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người, tổ chức đứng ra tổ chức mai táng",
          fields: [
            { id: "loai_nguoi_de_nghi", label: "Người đề nghị hỗ trợ là", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Cá nhân", "Hộ gia đình", "Cơ quan, tổ chức"] },
            { id: "ten_nguoi_de_nghi", label: "Họ tên cá nhân hoặc tên cơ quan, tổ chức", type: "text", required: true, half: true },
            { id: "so_dinh_danh_nguoi_de_nghi", label: "Số định danh cá nhân của người đứng đơn", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi", label: "Địa chỉ liên hệ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "quan_he_voi_nguoi_chet", label: "Quan hệ với người đã mất", type: "text", required: true, half: true, placeholder: "Con, cháu, hàng xóm, đại diện tổ dân phố, không có quan hệ..." },
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi gửi hồ sơ", type: "text", required: true, half: true, placeholder: "Xã/phường ..., tỉnh/thành phố ..." },
          ],
        },
        {
          title: "Người đã mất và diện được hỗ trợ",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người đã mất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên giấy chứng tử" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân của người đã mất", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "ngay_chet", label: "Ngày chết", type: "date", required: true, half: true },
            { id: "dien_duoc_ho_tro", label: "Người đã mất thuộc diện nào", type: "select", required: true, placeholder: "Chọn diện được hỗ trợ", options: ["Đối tượng bảo trợ xã hội đang hưởng trợ cấp xã hội hàng tháng (Điều 5 Nghị định 20/2021/NĐ-CP)", "Con của người đơn thân nghèo đang nuôi con (khoản 4 Điều 5 Nghị định 20/2021/NĐ-CP)", "Người từ đủ 80 tuổi đang hưởng trợ cấp tuất BHXH hàng tháng hoặc trợ cấp hàng tháng khác", "Người chết, mất tích do thiên tai, hỏa hoạn, dịch bệnh, tai nạn giao thông, tai nạn lao động nghiêm trọng hoặc lý do bất khả kháng khác", "Người chết không có người nhận trách nhiệm tổ chức mai táng (khoản 1 Điều 14 Nghị định 20/2021/NĐ-CP)"], hint: "Quyết định giấy tờ cần nộp thêm ở phần hồ sơ bên dưới." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Ủy ban nhân dân cấp xã", "Trực tuyến", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_mau_04", label: "Tờ khai đề nghị hỗ trợ chi phí mai táng (Mẫu số 04 ban hành kèm Nghị định 20/2021/NĐ-CP)", required: true, note: "01 bản chính, do cơ quan, tổ chức, hộ gia đình hoặc cá nhân đứng ra tổ chức mai táng ký." },
        { id: "file_giay_chung_tu", label: "Giấy chứng tử hoặc giấy báo tử của người đã mất", required: true, note: "01 bản sao." },
        { id: "file_quyet_dinh_thoi_huong", label: "Quyết định hoặc danh sách thôi hưởng trợ cấp bảo hiểm xã hội, trợ cấp khác", required: false, note: "01 bản sao. Chỉ áp dụng với người từ đủ 80 tuổi đang hưởng trợ cấp tuất BHXH hàng tháng hoặc trợ cấp hàng tháng khác." },
      ],
    },

    "2.001960": {
      procedure: "Cấp chính sách nội trú cho học sinh, sinh viên tham gia chương trình đào tạo trình độ cao đẳng, trung cấp tại các cơ sở giáo dục nghề nghiệp tư thục hoặc cơ sở giáo dục có vốn đầu tư nước ngoài",
      code: "2.001960",
      intro:
        "Xin nhà trường XÁC NHẬN vào đơn trước (trường có 10 ngày làm việc), rồi nộp cho Ủy ban nhân dân cấp xã nơi thường trú. Miễn phí, xã thẩm định trong 03 ngày làm việc. Học bổng chi trả 02 lần mỗi năm học: tháng 10-11 và tháng 3-4 năm sau. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin học sinh, sinh viên",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "dan_toc", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Mông, Ê Đê..." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố", hint: "Hồ sơ nộp tại Ủy ban nhân dân cấp xã nơi thường trú, không phải nơi học. Sổ hộ khẩu giấy đã bỏ từ 01/01/2023 — dùng thông tin cư trú điện tử hoặc xác nhận cư trú." },
            { id: "vung_dac_biet_kho_khan", label: "Nơi thường trú thuộc vùng có điều kiện kinh tế - xã hội đặc biệt khó khăn, vùng dân tộc thiểu số, biên giới, hải đảo?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có"], hint: "Bắt buộc phải có nếu bạn là người dân tộc Kinh — đây là điều kiện để người Kinh được hưởng chính sách này." },
          ],
        },
        {
          title: "Cơ sở đào tạo và diện được hưởng",
          fields: [
            { id: "ten_co_so_dao_tao", label: "Tên cơ sở giáo dục nghề nghiệp đang theo học", type: "text", required: true, hint: "Chỉ áp dụng với cơ sở tư thục hoặc cơ sở có vốn đầu tư nước ngoài. Học tại cơ sở công lập thì thuộc thủ tục khác." },
            { id: "trinh_do_dao_tao", label: "Trình độ đào tạo", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Cao đẳng", "Trung cấp"] },
            { id: "nganh_nghe_dao_tao", label: "Ngành, nghề đào tạo", type: "text", required: true, half: true },
            { id: "khoa_hoc", label: "Khóa học / năm học đề nghị cấp", type: "text", required: true, half: true, placeholder: "Ví dụ: Khóa 2026 - 2028, năm học 2026-2027" },
            { id: "dien_duoc_huong", label: "Thuộc diện nào theo Quyết định 53/2015/QĐ-TTg", type: "select", required: true, placeholder: "Chọn diện được hưởng", options: ["Người dân tộc thiểu số thuộc hộ nghèo, hộ cận nghèo", "Người dân tộc thiểu số là người khuyết tật", "Tốt nghiệp trường phổ thông dân tộc nội trú", "Người dân tộc Kinh thuộc hộ nghèo, hộ cận nghèo, có nơi thường trú tại vùng đặc biệt khó khăn", "Người dân tộc Kinh là người khuyết tật, có nơi thường trú tại vùng đặc biệt khó khăn"], hint: "Quyết định giấy tờ cần nộp kèm đơn ở phần hồ sơ bên dưới." },
            { id: "o_lai_truong_dip_tet", label: "Có ở lại trường trong dịp Tết Nguyên đán không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đề nghị cấp thêm khoản hỗ trợ"] },
            { id: "da_co_xac_nhan_cua_truong", label: "Đơn đã có xác nhận của thủ trưởng cơ sở giáo dục nghề nghiệp chưa?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có xác nhận", "Chưa — đang chờ nhà trường xác nhận"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_mau_02", label: "Đơn đề nghị cấp chính sách nội trú (Mẫu số 2 ban hành kèm Thông tư 08/2023/TT-BLĐTBXH)", required: true, note: "01 bản chính, PHẢI có xác nhận của thủ trưởng cơ sở giáo dục nghề nghiệp trước khi nộp cho Ủy ban nhân dân cấp xã." },
        { id: "file_giay_chung_nhan_ho_ngheo", label: "Giấy chứng nhận hộ nghèo, hộ cận nghèo do Ủy ban nhân dân cấp xã cấp", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Áp dụng với diện hộ nghèo, hộ cận nghèo (cả người dân tộc thiểu số và người Kinh ở vùng đặc biệt khó khăn)." },
        { id: "file_giay_xac_nhan_khuyet_tat", label: "Giấy xác nhận khuyết tật do Ủy ban nhân dân cấp xã cấp", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Áp dụng với diện người khuyết tật." },
        { id: "file_bang_tot_nghiep_ptdtnt", label: "Bằng tốt nghiệp hoặc giấy chứng nhận tốt nghiệp tạm thời trường phổ thông dân tộc nội trú", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Chỉ áp dụng với diện tốt nghiệp trường phổ thông dân tộc nội trú." },
        { id: "file_don_mau_04", label: "Đơn đề nghị xác nhận và cấp hỗ trợ khi ở lại trường dịp Tết Nguyên đán (Mẫu số 4 ban hành kèm Thông tư 08/2023/TT-BLĐTBXH)", required: false, note: "01 bản chính. Chỉ nộp khi học sinh, sinh viên ở lại trường trong dịp Tết Nguyên đán." },
      ],
    },

    "1.002543": {
      procedure: "Gia hạn thời gian học tập ở nước ngoài",
      code: "1.002543",
      intro:
        "Dành cho du học sinh cần kéo dài thời gian học ở nước ngoài. Nộp 01 bộ hồ sơ cho CƠ QUAN CỬ ĐI HỌC, miễn phí. Hồ sơ không hợp lệ được thông báo trong 05 ngày làm việc; hồ sơ hợp lệ có quyết định trong 20 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin du học sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_ho_chieu", label: "Số hộ chiếu", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Kèm mã quốc gia nếu đang ở nước ngoài" },
            { id: "email", label: "Email", type: "email", required: true, half: true },
            { id: "co_quan_cong_tac", label: "Cơ quan quản lý trực tiếp (nếu có cơ quan công tác)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Việc học tập và đề nghị gia hạn",
          fields: [
            { id: "co_quan_cu_di_hoc", label: "Cơ quan cử đi học", type: "text", required: true, half: true, placeholder: "Bộ Giáo dục và Đào tạo, Cục Hợp tác quốc tế..." },
            { id: "co_so_giao_duc_nuoc_ngoai", label: "Cơ sở giáo dục nước ngoài đang theo học", type: "text", required: true, half: true, placeholder: "Tên trường và nước" },
            { id: "trinh_do_dao_tao", label: "Trình độ đang học", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Đại học", "Thạc sĩ", "Tiến sĩ", "Thực tập sinh", "Trình độ khác"] },
            { id: "nganh_nghe_dao_tao", label: "Ngành học", type: "text", required: true, half: true },
            { id: "ngay_het_han_hoc_tap", label: "Thời hạn học tập hiện tại kết thúc vào ngày", type: "date", required: true, half: true, future: true },
            { id: "thoi_gian_xin_gia_han", label: "Thời gian xin gia hạn", type: "text", required: true, half: true, placeholder: "Ví dụ: 06 tháng, từ 01/9/2027 đến 28/02/2028" },
            { id: "ly_do_gia_han", label: "Lý do đề nghị gia hạn", type: "textarea", required: true, placeholder: "Trình bày rõ lý do phải kéo dài thời gian học tập", hint: "Nội dung này bắt buộc phải có trong Đơn theo Mẫu số 04." },
            { id: "nguon_kinh_phi", label: "Nguồn kinh phí cho việc học tập trong thời gian gia hạn", type: "text", required: true, placeholder: "Học bổng ngân sách nhà nước, học bổng của trường, tự túc, gia đình chu cấp...", hint: "Bắt buộc phải nêu trong đơn — thiếu là hồ sơ không hợp lệ." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến", "Qua đường bưu điện", "Trực tiếp tại cơ quan cử đi học"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_gia_han_mau_04", label: "Đơn đề nghị gia hạn thời gian học tập (Mẫu số 04 tại Phụ lục ban hành kèm Nghị định 86/2021/NĐ-CP)", required: true, note: "01 bản chính." },
        { id: "file_dong_y_co_so_nuoc_ngoai", label: "Văn bản đồng ý của cơ sở giáo dục nước ngoài về việc kéo dài thời gian học tập", required: true, note: "01 bản sao. Đây là căn cứ chính để cơ quan cử đi học xét gia hạn — không có văn bản này thì hồ sơ không hợp lệ." },
        { id: "file_y_kien_co_quan_quan_ly", label: "Ý kiến đồng ý bằng văn bản của cơ quan quản lý trực tiếp về việc gia hạn", required: false, note: "01 bản sao. Chỉ áp dụng với du học sinh có cơ quan công tác. Quyết định gia hạn cũng được gửi về cơ quan này." },
      ],
    },

    "1.002499": {
      procedure: "Tiếp nhận du học sinh học bổng ngân sách nhà nước tốt nghiệp về nước",
      code: "1.002499",
      intro:
        "Phải nộp hồ sơ trong 45 ngày làm việc KỂ TỪ NGÀY VỀ NƯỚC. Nộp 01 bộ cho cơ quan cử đi học, miễn phí. Hồ sơ không hợp lệ được thông báo trong 05 ngày làm việc; hồ sơ hợp lệ có văn bản trả lời trong 20 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin du học sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true },
            { id: "dia_chi", label: "Địa chỉ liên hệ tại Việt Nam", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "co_quan_cong_tac", label: "Cơ quan quản lý trực tiếp (nếu có cơ quan công tác)", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Kết quả học tập và việc về nước",
          fields: [
            { id: "co_quan_cu_di_hoc", label: "Cơ quan cử đi học", type: "text", required: true, half: true, placeholder: "Bộ Giáo dục và Đào tạo, Cục Hợp tác quốc tế..." },
            { id: "co_so_giao_duc_nuoc_ngoai", label: "Cơ sở giáo dục nước ngoài đã theo học", type: "text", required: true, half: true, placeholder: "Tên trường và nước" },
            { id: "trinh_do_dao_tao", label: "Trình độ đã tốt nghiệp", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Giáo dục nghề nghiệp", "Đại học", "Thạc sĩ", "Thạc sĩ nghiên cứu", "Tiến sĩ"] },
            { id: "nganh_nghe_dao_tao", label: "Ngành học", type: "text", required: true, half: true },
            { id: "ngay_ve_nuoc", label: "Ngày về nước", type: "date", required: true, half: true, hint: "Hồ sơ phải nộp trong 45 ngày làm việc kể từ ngày này." },
            { id: "da_co_van_bang", label: "Đã được cấp văn bằng, chứng chỉ tốt nghiệp chưa?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có văn bằng, chứng chỉ tốt nghiệp", "Chưa được cấp — có văn bản xác nhận hoàn thành chương trình"] },
            { id: "nguyen_vong_sau_tot_nghiep", label: "Nguyện vọng sau khi về nước", type: "select", required: true, placeholder: "Chọn nguyện vọng", options: ["Trở về cơ quan công tác cũ", "Được giới thiệu với cơ quan có nhu cầu tuyển dụng", "Chỉ đề nghị xác nhận đã tốt nghiệp"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến", "Qua đường bưu điện", "Trực tiếp tại cơ quan cử đi học"] },
          ],
        },
      ],
      uploads: [
        { id: "file_bao_cao_tot_nghiep_mau_05", label: "Báo cáo tốt nghiệp (Mẫu số 05 tại Phụ lục ban hành kèm Nghị định 86/2021/NĐ-CP)", required: true, template: "mau-don/1.002499/file_bao_cao_tot_nghiep_mau_05__Bao-cao-tot-nghiep-mau-so-05-tai-phu-luc-ban-hanh.docx", note: "01 bản chính, do du học sinh lập." },
        { id: "file_van_bang_ket_qua_hoc_tap", label: "Văn bằng, chứng chỉ tốt nghiệp và kết quả học tập, đã dịch công chứng sang tiếng Việt", required: true, note: "01 bản sao." },
        { id: "file_bien_nhan_nop_luan_an", label: "Giấy biên nhận đã nộp luận án cho Thư viện Quốc gia Việt Nam hoặc Thư viện Khoa học Tổng hợp TP. Hồ Chí Minh", required: false, note: "01 bản sao. Chỉ áp dụng với du học sinh tốt nghiệp trình độ tiến sĩ — nhớ nộp luận án cho thư viện trước khi làm thủ tục này." },
      ],
    },

    "2.001959": {
      procedure: "Cấp chính sách nội trú cho học sinh, sinh viên tham gia chương trình đào tạo trình độ cao đẳng, trung cấp tại các cơ sở giáo dục nghề nghiệp công lập trực thuộc tỉnh, thành phố trực thuộc Trung ương",
      code: "2.001959",
      intro:
        "Áp dụng cho học sinh, sinh viên học tại cơ sở giáo dục nghề nghiệp CÔNG LẬP — nộp hồ sơ thẳng cho nhà trường, không phải Ủy ban nhân dân cấp xã. Miễn phí, trường thẩm định trong 03 ngày làm việc và trực tiếp chi trả bằng tiền mặt 02 lần mỗi năm học. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin học sinh, sinh viên",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "dan_toc", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Mông, Ê Đê..." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "vung_dac_biet_kho_khan", label: "Nơi thường trú thuộc vùng có điều kiện kinh tế - xã hội đặc biệt khó khăn, vùng dân tộc thiểu số, biên giới, hải đảo?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có"], hint: "Bắt buộc phải có nếu bạn là người dân tộc Kinh — đây là điều kiện để người Kinh được hưởng chính sách này." },
          ],
        },
        {
          title: "Cơ sở đào tạo và diện được hưởng",
          fields: [
            { id: "ten_co_so_dao_tao", label: "Tên cơ sở giáo dục nghề nghiệp công lập đang theo học", type: "text", required: true },
            { id: "trinh_do_dao_tao", label: "Trình độ đào tạo", type: "select", required: true, half: true, placeholder: "Chọn trình độ", options: ["Cao đẳng", "Trung cấp"] },
            { id: "nganh_nghe_dao_tao", label: "Ngành, nghề đào tạo", type: "text", required: true, half: true },
            { id: "khoa_hoc", label: "Khóa học / năm học đề nghị cấp", type: "text", required: true, half: true, placeholder: "Ví dụ: Khóa 2026 - 2028, năm học 2026-2027" },
            { id: "dien_duoc_huong", label: "Thuộc diện nào theo Quyết định 53/2015/QĐ-TTg", type: "select", required: true, placeholder: "Chọn diện được hưởng", options: ["Người dân tộc thiểu số thuộc hộ nghèo, hộ cận nghèo", "Người dân tộc thiểu số là người khuyết tật", "Tốt nghiệp trường phổ thông dân tộc nội trú", "Người dân tộc Kinh thuộc hộ nghèo, hộ cận nghèo, có nơi thường trú tại vùng đặc biệt khó khăn", "Người dân tộc Kinh là người khuyết tật, có nơi thường trú tại vùng đặc biệt khó khăn"], hint: "Quyết định giấy tờ cần nộp kèm đơn ở phần hồ sơ bên dưới." },
            { id: "o_lai_truong_dip_tet", label: "Có ở lại trường trong dịp Tết Nguyên đán không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đề nghị cấp thêm khoản hỗ trợ"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_mau_01", label: "Đơn đề nghị cấp chính sách nội trú (Mẫu số 1 ban hành kèm Thông tư 08/2023/TT-BLĐTBXH)", required: true, template: "mau-don/2.001959/file_don_mau_01__Don-de-nghi-cap-chinh-sach-noi-tru-mau-so-1-ban.docx", note: "01 bản chính." },
        { id: "file_giay_chung_nhan_ho_ngheo", label: "Giấy chứng nhận hộ nghèo, hộ cận nghèo do Ủy ban nhân dân cấp xã cấp", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Áp dụng với diện hộ nghèo, hộ cận nghèo (cả người dân tộc thiểu số và người Kinh ở vùng đặc biệt khó khăn)." },
        { id: "file_giay_xac_nhan_khuyet_tat", label: "Giấy xác nhận khuyết tật do Ủy ban nhân dân cấp xã cấp", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Áp dụng với diện người khuyết tật." },
        { id: "file_bang_tot_nghiep_ptdtnt", label: "Bằng tốt nghiệp hoặc giấy chứng nhận tốt nghiệp tạm thời trường phổ thông dân tộc nội trú", required: false, note: "01 bản sao được chứng thực từ bản chính, hoặc bản sao kèm bản chính để đối chiếu. Chỉ áp dụng với diện tốt nghiệp trường phổ thông dân tộc nội trú." },
        { id: "file_don_mau_03", label: "Đơn đề nghị xác nhận và cấp hỗ trợ khi ở lại trường dịp Tết Nguyên đán (Mẫu số 3 ban hành kèm Thông tư 08/2023/TT-BLĐTBXH)", required: false, template: "mau-don/2.001959/file_don_mau_03__Don-de-nghi-xac-nhan-va-cap-ho-tro-khi-o-lai-truong.docx", note: "01 bản chính. Chỉ nộp khi học sinh, sinh viên ở lại trường trong dịp Tết Nguyên đán." },
      ],
    },

    "1.003702": {
      procedure: "Hỗ trợ học tập đối với trẻ mẫu giáo, học sinh tiểu học, học sinh trung học cơ sở, sinh viên các dân tộc thiểu số rất ít người",
      code: "1.003702",
      intro:
        "Chỉ áp dụng cho 16 dân tộc thiểu số rất ít người. Miễn phí. Học tại cơ sở CÔNG LẬP chỉ phải nộp đơn MỘT LẦN khi bắt đầu vào học, các năm sau nhà trường tự lập danh sách; học NGOÀI CÔNG LẬP thì nộp cho Phòng phụ trách Giáo dục hoặc Ủy ban nhân dân cấp xã. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người học",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người học", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên giấy khai sinh hoặc căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "dan_toc", label: "Dân tộc", type: "select", required: true, placeholder: "Chọn dân tộc", options: ["Cống", "Mảng", "Pu Péo", "Si La", "Cờ Lao", "Bố Y", "La Ha", "Ngái", "Chứt", "Ơ Đu", "Brâu", "Rơ Măm", "Lô Lô", "Lự", "Pà Thẻn", "La Hủ"], hint: "Chỉ 16 dân tộc thiểu số rất ít người này được hưởng chính sách. Không thấy dân tộc của mình trong danh sách nghĩa là không thuộc diện hỗ trợ theo thủ tục này." },
            { id: "so_dinh_danh", label: "Số định danh cá nhân của người học", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/bản, xã/phường, tỉnh/thành phố", hint: "Học sinh, sinh viên ngoài công lập nộp đơn tại Ủy ban nhân dân cấp xã nơi thường trú." },
          ],
        },
        {
          title: "Người làm đơn và cơ sở giáo dục",
          fields: [
            { id: "nguoi_lam_don", label: "Người làm đơn", type: "select", required: true, half: true, placeholder: "Chọn người làm đơn", options: ["Cha, mẹ hoặc người chăm sóc (đối với trẻ mẫu giáo)", "Chính người học (học sinh, sinh viên)", "Cha, mẹ nộp thay học sinh, sinh viên"] },
            { id: "ho_ten_nguoi_lam_don", label: "Họ tên người làm đơn", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "ten_co_so_giao_duc", label: "Tên cơ sở giáo dục đang theo học", type: "text", required: true, half: true, placeholder: "Tên trường và địa phương" },
            { id: "loai_co_so_giao_duc", label: "Loại hình cơ sở giáo dục", type: "select", required: true, placeholder: "Chọn loại hình", options: ["Công lập", "Ngoài công lập"], hint: "Công lập: nộp đơn cho nhà trường, trường xét trong 10 ngày làm việc và chi trả theo tháng. Ngoài công lập: xin nhà trường xác nhận vào đơn, sau đó nộp cho Phòng phụ trách Giáo dục (mẫu giáo, tiểu học, THCS) hoặc Ủy ban nhân dân cấp xã nơi thường trú (dự bị đại học, đại học)." },
            { id: "cap_hoc", label: "Cấp học", type: "select", required: true, half: true, placeholder: "Chọn cấp học", options: ["Mẫu giáo", "Tiểu học", "Trung học cơ sở", "Dự bị đại học", "Đại học"], hint: "Quyết định nơi nộp đơn nếu học ngoài công lập." },
            { id: "lop_khoa_hoc", label: "Lớp / khóa học", type: "text", required: true, half: true, placeholder: "Ví dụ: Lớp 5A, Khóa 2026-2030" },
            { id: "nam_hoc", label: "Năm học đề nghị hỗ trợ", type: "text", required: true, half: true, placeholder: "Ví dụ: 2026-2027" },
            { id: "lan_dau_nop_don", label: "Đây có phải lần đầu nộp đơn tại cơ sở giáo dục này không?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đúng — lần đầu vào học tại cơ sở này", "Không — đã nộp đơn từ năm học trước"], hint: "Học tại cơ sở công lập chỉ nộp đơn một lần khi bắt đầu vào học; các năm sau nhà trường tự lập danh sách, không phải nộp lại." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_ho_tro", label: "Đơn đề nghị hỗ trợ học tập (Mẫu số 01 hoặc Mẫu số 02 Phụ lục III Nghị định 24)", required: true, note: "01 bản chính." },
      ],
    },

    "1.002982": {
      procedure: "Hỗ trợ học tập đối với học sinh trung học phổ thông các dân tộc thiểu số rất ít người",
      code: "1.002982",
      intro:
        "Chỉ áp dụng cho học sinh THPT thuộc 16 dân tộc thiểu số rất ít người. Miễn phí. Học trường CÔNG LẬP thì nộp đơn cho nhà trường và chỉ nộp một lần khi vào học; học NGOÀI CÔNG LẬP thì xin trường xác nhận rồi nộp cho Sở Giáo dục và Đào tạo trong 30 ngày làm việc kể từ khai giảng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin học sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên học sinh", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên giấy khai sinh hoặc căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "dan_toc", label: "Dân tộc", type: "select", required: true, placeholder: "Chọn dân tộc", options: ["Cống", "Mảng", "Pu Péo", "Si La", "Cờ Lao", "Bố Y", "La Ha", "Ngái", "Chứt", "Ơ Đu", "Brâu", "Rơ Măm", "Lô Lô", "Lự", "Pà Thẻn", "La Hủ"], hint: "Chỉ 16 dân tộc thiểu số rất ít người này được hưởng chính sách. Không thấy dân tộc của mình trong danh sách nghĩa là không thuộc diện hỗ trợ theo thủ tục này." },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/bản, xã/phường, tỉnh/thành phố", hint: "Học sinh trường ngoài công lập nộp đơn tại Sở Giáo dục và Đào tạo nơi thường trú, không phải nơi trường đóng." },
          ],
        },
        {
          title: "Trường học và người nộp đơn",
          fields: [
            { id: "ten_co_so_giao_duc", label: "Tên trường trung học phổ thông đang theo học", type: "text", required: true, half: true },
            { id: "loai_co_so_giao_duc", label: "Loại hình trường", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công lập", "Ngoài công lập"], hint: "Công lập: nộp đơn cho nhà trường, trường xét trong 10 ngày làm việc và chi trả theo tháng. Ngoài công lập: xin trường xác nhận vào đơn rồi nộp cho Sở Giáo dục và Đào tạo nơi thường trú." },
            { id: "lop_khoa_hoc", label: "Lớp", type: "text", required: true, half: true, placeholder: "Ví dụ: 10A1, 11B2, 12C3" },
            { id: "nam_hoc", label: "Năm học đề nghị hỗ trợ", type: "text", required: true, half: true, placeholder: "Ví dụ: 2026-2027" },
            { id: "so_giao_duc_dao_tao", label: "Sở Giáo dục và Đào tạo nơi nộp đơn (nếu học ngoài công lập)", type: "text", required: false, placeholder: "Sở Giáo dục và Đào tạo tỉnh/thành phố ..." },
            { id: "nguoi_lam_don", label: "Người nộp đơn", type: "select", required: true, half: true, placeholder: "Chọn người nộp đơn", options: ["Chính học sinh", "Cha, mẹ nộp thay"] },
            { id: "ho_ten_nguoi_lam_don", label: "Họ tên người nộp đơn (nếu cha, mẹ nộp thay)", type: "text", required: false, half: true },
            { id: "lan_dau_nop_don", label: "Đây có phải lần đầu nộp đơn tại trường này không?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đúng — lần đầu vào học tại trường này", "Không — đã nộp đơn từ năm học trước"], hint: "Học tại trường công lập chỉ nộp đơn một lần khi bắt đầu vào học; các năm sau nhà trường tự lập danh sách, không phải nộp lại." },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_ho_tro", label: "Đơn đề nghị hỗ trợ học tập (Mẫu số 01 hoặc Mẫu số 02 Phụ lục III Nghị định 24)", required: true, note: "01 bản chính." },
      ],
    },

    "1.001714": {
      procedure: "Cấp học bổng và hỗ trợ kinh phí mua phương tiện, đồ dùng học tập dùng riêng cho người khuyết tật học tại các cơ sở giáo dục",
      code: "1.001714",
      intro:
        "Điều kiện: người khuyết tật thuộc hộ nghèo hoặc hộ cận nghèo đang đi học. Miễn phí, nộp trong 30 ngày làm việc kể từ đầu năm học. Học cơ sở CÔNG LẬP nộp cho nhà trường; học NGOÀI CÔNG LẬP phải có đơn được trường xác nhận rồi nộp cho UBND cấp xã hoặc Sở Giáo dục và Đào tạo. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người khuyết tật đang học",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người học", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước hoặc giấy khai sinh" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "muc_do_khuyet_tat", label: "Mức độ khuyết tật theo giấy chứng nhận", type: "select", required: true, half: true, placeholder: "Chọn mức độ", options: ["Đặc biệt nặng", "Nặng", "Nhẹ"], hint: "Phải có Giấy chứng nhận khuyết tật do cơ quan có thẩm quyền cấp." },
            { id: "dien_ho_ngheo", label: "Thuộc diện", type: "select", required: true, half: true, placeholder: "Chọn diện", options: ["Hộ nghèo", "Hộ cận nghèo"], hint: "Đây là điều kiện bắt buộc — người khuyết tật không thuộc hộ nghèo hoặc hộ cận nghèo không được hưởng chính sách này." },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/bản, xã/phường, tỉnh/thành phố", hint: "Người học đại học, trung cấp chuyên nghiệp ngoài công lập nộp hồ sơ tại Ủy ban nhân dân cấp xã nơi thường trú." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Cơ sở giáo dục và nơi nộp hồ sơ",
          fields: [
            { id: "ten_co_so_giao_duc", label: "Tên cơ sở giáo dục đang theo học", type: "text", required: true, half: true },
            { id: "loai_co_so_giao_duc", label: "Loại hình cơ sở giáo dục", type: "select", required: true, half: true, placeholder: "Chọn loại hình", options: ["Công lập", "Ngoài công lập"], hint: "Công lập: nộp hồ sơ cho chính nhà trường, không cần đơn. Ngoài công lập: phải có đơn được nhà trường xác nhận rồi nộp cho cơ quan quản lý." },
            { id: "cap_hoc", label: "Cấp học, trình độ đào tạo", type: "text", required: true, half: true, placeholder: "Mầm non, tiểu học, THCS, THPT, trung cấp chuyên nghiệp, đại học..." },
            { id: "lop_khoa_hoc", label: "Lớp / khóa học", type: "text", required: true, half: true, placeholder: "Ví dụ: Lớp 7A, Khóa 2026-2030" },
            { id: "nam_hoc", label: "Năm học đề nghị hưởng chính sách", type: "text", required: true, half: true, placeholder: "Ví dụ: 2026-2027" },
            { id: "noi_nop_ho_so", label: "Nơi nộp hồ sơ", type: "select", required: true, placeholder: "Chọn nơi nộp", options: ["Cơ sở giáo dục công lập nơi đang học", "Ủy ban nhân dân cấp xã (cơ sở giáo dục ngoài công lập trực thuộc xã quản lý)", "Sở Giáo dục và Đào tạo (cơ sở giáo dục ngoài công lập trực thuộc cấp tỉnh quản lý)", "Ủy ban nhân dân cấp xã nơi thường trú (học đại học, trung cấp chuyên nghiệp ngoài công lập)"] },
            { id: "nguoi_lam_don", label: "Người làm hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn người làm hồ sơ", options: ["Chính người khuyết tật", "Cha, mẹ", "Người giám hộ"] },
            { id: "ho_ten_nguoi_lam_don", label: "Họ tên người làm hồ sơ (nếu không phải người học)", type: "text", required: false, half: true },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_chung_nhan_khuyet_tat", label: "Giấy chứng nhận khuyết tật do cơ quan có thẩm quyền cấp", required: true, note: "01 bản sao có công chứng. Bắt buộc với cả cơ sở giáo dục công lập và ngoài công lập." },
        { id: "file_giay_chung_nhan_ho_ngheo", label: "Giấy chứng nhận hộ nghèo hoặc hộ cận nghèo do Ủy ban nhân dân cấp xã cấp", required: true, note: "01 bản sao có công chứng. Bắt buộc với cả cơ sở giáo dục công lập và ngoài công lập — đây là điều kiện để được hưởng chính sách." },
        { id: "file_don_co_xac_nhan_nha_truong", label: "Đơn có xác nhận của nhà trường (theo mẫu tại Phụ lục ban hành kèm Thông tư liên tịch 42/2013/TTLT-BGDĐT-BLĐTBXH-BTC)", required: false, template: "mau-don/1.001714/file_don_co_xac_nhan_nha_truong__Don-co-xac-nhan-cua-nha-truong-theo-mau-tai-phu-luc.docx", note: "01 bản chính. CHỈ áp dụng với người học tại cơ sở giáo dục NGOÀI CÔNG LẬP." },
      ],
    },

    "1.005142": {
      procedure: "Đăng ký dự thi tốt nghiệp trung học phổ thông",
      code: "1.005142",
      intro:
        "Đăng ký trực tuyến trên Cổng thông tin của Bộ Giáo dục và Đào tạo hoặc trực tiếp tại nơi đăng ký dự thi. Miễn phí. Tài khoản đăng nhập chính là số thẻ căn cước / số định danh cá nhân; thí sinh tự do đăng nhập bằng VNeID rồi in phiếu thành 02 bản nộp cho nơi đăng ký. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thí sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên thẻ căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số thẻ căn cước / số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "dan_toc", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Kinh, Tày, Mông..." },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/bản, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Diện dự thi và nơi đăng ký",
          fields: [
            { id: "dien_du_thi", label: "Thí sinh thuộc diện nào (khoản 1 Điều 19 Quy chế thi)", type: "select", required: true, placeholder: "Chọn diện dự thi", options: ["Điểm a — đang học lớp 12, hoàn thành chương trình trong năm tổ chức kỳ thi", "Điểm b — đã hoàn thành chương trình nhưng chưa tốt nghiệp THPT ở những năm trước", "Điểm c — đã có Bằng tốt nghiệp THPT, dự thi để lấy kết quả xét tuyển sinh", "Điểm d — đã có Bằng tốt nghiệp trung cấp, dự thi để lấy kết quả xét tuyển sinh"], hint: "Quyết định nơi đăng ký và giấy tờ phải nộp. Điểm a đăng ký tại trường đang học lớp 12; điểm b, c, d đăng ký tại nơi do Sở Giáo dục và Đào tạo quy định." },
            { id: "muc_dich_du_thi", label: "Mục đích dự thi", type: "select", required: true, half: true, placeholder: "Chọn mục đích", options: ["Xét công nhận tốt nghiệp THPT (có thể kèm xét tuyển sinh)", "Chỉ lấy kết quả để xét tuyển sinh"], hint: "Xét công nhận tốt nghiệp thì BẮT BUỘC thi Ngữ văn, Toán và 01 bài thi tự chọn gồm 02 môn." },
            { id: "noi_dang_ky_du_thi", label: "Nơi đăng ký dự thi", type: "text", required: true, half: true, placeholder: "Tên trường THPT hoặc địa điểm do Sở Giáo dục và Đào tạo quy định" },
            { id: "truong_lop_12", label: "Trường học lớp 12 (nếu là thí sinh đang học lớp 12)", type: "text", required: false, half: true },
            { id: "hinh_thuc_dang_ky", label: "Hình thức đăng ký", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến trên Cổng thông tin của Bộ Giáo dục và Đào tạo", "Trực tiếp tại nơi đăng ký dự thi"] },
          ],
        },
        {
          title: "Đăng ký môn thi",
          fields: [
            { id: "mon_ngu_van", label: "Môn Ngữ văn", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có đăng ký dự thi", "Không đăng ký"], hint: "Bắt buộc nếu xét công nhận tốt nghiệp THPT." },
            { id: "mon_toan", label: "Môn Toán", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có đăng ký dự thi", "Không đăng ký"], hint: "Bắt buộc nếu xét công nhận tốt nghiệp THPT." },
            { id: "mon_tu_chon_1", label: "Môn tự chọn thứ nhất", type: "select", required: false, half: true, placeholder: "Chọn môn", options: ["Vật lí", "Hóa học", "Sinh học", "Lịch sử", "Địa lí", "Giáo dục kinh tế và pháp luật", "Tin học", "Công nghệ Công nghiệp", "Công nghệ Nông nghiệp", "Ngoại ngữ"] },
            { id: "mon_tu_chon_2", label: "Môn tự chọn thứ hai", type: "select", required: false, half: true, placeholder: "Chọn môn", options: ["Vật lí", "Hóa học", "Sinh học", "Lịch sử", "Địa lí", "Giáo dục kinh tế và pháp luật", "Tin học", "Công nghệ Công nghiệp", "Công nghệ Nông nghiệp", "Ngoại ngữ"], hint: "Xét tốt nghiệp thì phải đủ 02 môn tự chọn; thí sinh diện điểm c, d chỉ được chọn tối đa 02 môn." },
            { id: "che_do_uu_tien", label: "Diện ưu tiên, khuyến khích (nếu có)", type: "text", required: false, placeholder: "Con thương binh, người dân tộc thiểu số, khu vực ưu tiên, chứng chỉ nghề..." },
            { id: "diem_bao_luu", label: "Có điểm bảo lưu từ kỳ thi năm trước không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đề nghị bảo lưu điểm"] },
          ],
        },
      ],
      uploads: [
        { id: "file_phieu_dang_ky_du_thi", label: "Phiếu Đăng ký dự thi (Phụ lục II ban hành kèm Thông tư 24/2024/TT-BGDĐT)", required: true, note: "01 bản chính. Đăng ký trực tuyến thì in phiếu tải về từ hệ thống thành 02 bản nộp cho nơi đăng ký dự thi." },
        { id: "file_anh_4x6", label: "Ảnh cỡ 4cm x 6cm", required: true, note: "Chụp theo kiểu thẻ căn cước, chụp trước thời gian nộp hồ sơ không quá 06 tháng." },
        { id: "file_minh_chung_uu_tien", label: "Giấy tờ minh chứng để hưởng chế độ ưu tiên, khuyến khích", required: false, note: "Bản chính, bản sao chứng thực từ bản chính, bản sao cấp từ sổ gốc hoặc bản sao kèm bản gốc để đối chiếu. Chỉ nộp nếu thuộc diện ưu tiên, khuyến khích." },
        { id: "file_hoc_ba_thpt", label: "Học bạ trung học phổ thông", required: false, note: "01 bản sao. Chỉ áp dụng với thí sinh diện điểm b — đã hoàn thành chương trình nhưng chưa tốt nghiệp THPT ở những năm trước." },
        { id: "file_bang_tot_nghiep_thpt", label: "Bằng tốt nghiệp trung học phổ thông", required: false, note: "01 bản sao. Chỉ áp dụng với thí sinh diện điểm c — đã có bằng tốt nghiệp THPT, dự thi để lấy kết quả xét tuyển sinh." },
        { id: "file_bang_trung_cap_bang_diem", label: "Bằng tốt nghiệp trung cấp kèm Sổ học tập hoặc bảng điểm các môn văn hóa trung học phổ thông", required: false, note: "01 bản sao. Chỉ áp dụng với thí sinh diện điểm d." },
        { id: "file_xac_nhan_diem_bao_luu", label: "Giấy xác nhận điểm bảo lưu", required: false, note: "01 bản sao. Chỉ nộp nếu có điểm bảo lưu từ kỳ thi năm trước." },
      ],
    },

    "1.005090": {
      procedure: "Xét tuyển sinh vào trường phổ thông dân tộc nội trú",
      code: "1.005090",
      intro:
        "Miễn phí, tuyển sinh theo đợt trước khi khai giảng năm học. Chỉ tiêu và địa bàn do Ủy ban nhân dân cấp tỉnh phê duyệt hằng năm — xem kế hoạch tuyển sinh của Sở Giáo dục và Đào tạo trước khi nộp. Học sinh dân tộc thiểu số rất ít người và học sinh đạt giải quốc gia được tuyển thẳng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin học sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên học sinh", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên giấy khai sinh hoặc căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "dan_toc", label: "Dân tộc", type: "text", required: true, half: true, placeholder: "Tày, Mông, Ê Đê, La Hủ..." },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/bản, xã/phường, tỉnh/thành phố" },
            { id: "thuoc_xa_thon_dbkk", label: "Nơi thường trú thuộc xã, thôn đặc biệt khó khăn?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có", "Không"] },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ của cha, mẹ hoặc người giám hộ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Nguyện vọng và diện tuyển sinh",
          fields: [
            { id: "cap_hoc_du_tuyen", label: "Dự tuyển vào cấp học", type: "select", required: true, half: true, placeholder: "Chọn cấp học", options: ["Trung học cơ sở (tuyển từ tiểu học lên)", "Trung học phổ thông (tuyển từ trung học cơ sở lên)"], hint: "Quyết định giấy tờ học bạ, bằng tốt nghiệp phải nộp ở phần hồ sơ bên dưới." },
            { id: "truong_du_tuyen", label: "Trường phổ thông dân tộc nội trú đăng ký dự tuyển", type: "text", required: true, half: true, placeholder: "Tên trường PTDTNT và tỉnh/thành phố" },
            { id: "truong_dang_hoc", label: "Trường đang theo học", type: "text", required: true, half: true, placeholder: "Tên trường tiểu học hoặc trung học cơ sở" },
            { id: "nam_hoc", label: "Năm học đăng ký tuyển sinh", type: "text", required: true, half: true, placeholder: "Ví dụ: 2026-2027" },
            { id: "dien_tuyen_thang", label: "Thuộc diện tuyển thẳng không?", type: "select", required: true, placeholder: "Chọn", options: ["Không thuộc diện tuyển thẳng", "Học sinh dân tộc thiểu số rất ít người (Nghị định 57/2017/NĐ-CP)", "Đạt giải cấp quốc gia về văn hóa, văn nghệ, thể thao, nghiên cứu khoa học kỹ thuật", "Đạt giải cuộc thi quốc tế do Bộ trưởng Bộ Giáo dục và Đào tạo quyết định chọn cử"] },
            { id: "che_do_uu_tien", label: "Diện ưu tiên, khuyến khích (nếu có)", type: "text", required: false, half: true, placeholder: "Con thương binh, con liệt sĩ, học sinh khuyết tật...", hint: "Có diện ưu tiên thì phải nộp Giấy xác nhận chế độ ưu tiên do cơ quan có thẩm quyền cấp." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại trường hoặc nơi nhận hồ sơ", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_hoc_ba_tieu_hoc", label: "Học bạ cấp tiểu học hoặc hồ sơ khác có giá trị thay thế học bạ", required: false, note: "01 bản chính. Chỉ áp dụng khi dự tuyển vào trung học cơ sở." },
        { id: "file_hoc_ba_thcs", label: "Học bạ cấp trung học cơ sở", required: false, note: "01 bản chính. Chỉ áp dụng khi dự tuyển vào trung học phổ thông." },
        { id: "file_bang_tot_nghiep_thcs", label: "Bằng tốt nghiệp trung học cơ sở hoặc giấy chứng nhận tốt nghiệp trung học cơ sở tạm thời", required: false, note: "Bản sao chứng thực, hoặc bản chụp kèm bản chính để đối chiếu. Chỉ áp dụng khi dự tuyển vào trung học phổ thông." },
        { id: "file_xac_nhan_uu_tien", label: "Giấy xác nhận chế độ ưu tiên do cơ quan có thẩm quyền cấp", required: false, note: "01 bản chính. Chỉ nộp nếu thuộc diện ưu tiên, khuyến khích." },
        { id: "file_chung_minh_tuyen_thang", label: "Giấy tờ chứng minh thuộc diện tuyển thẳng", required: false, note: "Chỉ nộp nếu thuộc diện tuyển thẳng: quyết định công nhận giải hoặc giấy tờ xác định thành phần dân tộc." },
      ],
    },

    "1.001942": {
      procedure: "Đăng ký xét tuyển trình độ đại học, trình độ cao đẳng ngành giáo dục mầm non",
      code: "1.001942",
      intro:
        "Đăng ký hoàn toàn TRỰC TUYẾN trên Cổng thông tin tuyển sinh của Bộ Giáo dục và Đào tạo hoặc Cổng Dịch vụ công quốc gia. Được đăng ký không giới hạn nguyện vọng nhưng phải xếp theo thứ tự ưu tiên — đủ điều kiện nhiều nguyện vọng thì chỉ trúng tuyển nguyện vọng CAO NHẤT. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin thí sinh",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên thẻ căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: true, half: true },
            { id: "noi_thuong_tru", label: "Nơi thường trú", type: "text", required: true, placeholder: "Thôn/xã/phường, tỉnh/thành phố" },
            { id: "truong_thpt", label: "Trường trung học phổ thông đã học", type: "text", required: true, half: true },
            { id: "che_do_uu_tien", label: "Đối tượng ưu tiên (nếu có)", type: "text", required: false, half: true, placeholder: "Con thương binh, người dân tộc thiểu số, khu vực 1..." },
          ],
        },
        {
          title: "Phương thức và nguyện vọng xét tuyển",
          fields: [
            { id: "dien_xet_tuyen", label: "Diện xét tuyển", type: "select", required: true, placeholder: "Chọn diện xét tuyển", options: ["Xét tuyển thẳng (Điều 8 Quy chế tuyển sinh)", "Xét tuyển sớm theo kế hoạch riêng của cơ sở đào tạo", "Xét tuyển theo kế hoạch chung của Bộ Giáo dục và Đào tạo", "Xét tuyển đợt bổ sung"] },
            { id: "phuong_thuc_xet_tuyen", label: "Phương thức xét tuyển chính", type: "select", required: true, half: true, placeholder: "Chọn phương thức", options: ["Kết quả thi tốt nghiệp THPT", "Kết quả học tập cấp THPT (học bạ)", "Kết quả kỳ thi đánh giá năng lực, đánh giá tư duy", "Xét tuyển thẳng theo quy định", "Phương thức riêng của cơ sở đào tạo"] },
            { id: "to_hop_xet_tuyen", label: "Tổ hợp xét tuyển (mã tổ hợp)", type: "text", required: false, half: true, placeholder: "Ví dụ: A00, B00, D01", hint: "Chỉ cần với phương thức xét theo bài thi/môn thi hoặc theo kết quả học tập cấp THPT." },
            { id: "so_nguyen_vong", label: "Số nguyện vọng đăng ký", type: "number", min: 0, required: true, half: true, placeholder: "Ví dụ: 8", inputmode: "numeric" },
            { id: "danh_sach_nguyen_vong", label: "Danh sách nguyện vọng theo thứ tự ưu tiên", type: "textarea", required: true, placeholder: "Mỗi nguyện vọng một dòng, số 1 là cao nhất: thứ tự — mã trường — mã ngành — mã phương thức — mã tổ hợp", hint: "Thứ tự rất quan trọng: đủ điều kiện trúng tuyển nhiều nguyện vọng thì chỉ được công nhận trúng tuyển nguyện vọng CAO NHẤT. Xếp ngành mình thích nhất lên số 1." },
            { id: "da_nop_le_phi", label: "Đã nộp lệ phí xét tuyển chưa?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã nộp lệ phí trực tuyến", "Chưa nộp"], hint: "Phải hoàn thành thanh toán TRƯỚC khi kết thúc thời gian đăng ký, nếu không hồ sơ không được xử lý." },
            { id: "da_xac_nhan_nhap_hoc_noi_khac", label: "Đã xác nhận nhập học ở cơ sở đào tạo nào chưa?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Chưa xác nhận nhập học ở đâu", "Đã xác nhận nhập học tại một cơ sở đào tạo"], hint: "Đã xác nhận nhập học một nơi thì không được tham gia xét tuyển ở nơi khác hoặc đợt bổ sung, trừ khi cơ sở đào tạo cho phép." },
          ],
        },
      ],
      uploads: [
        { id: "file_minh_chung_uu_tien", label: "Giấy tờ minh chứng để hưởng chế độ ưu tiên", required: false, note: "Chỉ nộp nếu thuộc diện ưu tiên khu vực, đối tượng." },
        { id: "file_chung_minh_tuyen_thang", label: "Giấy tờ chứng minh thuộc diện xét tuyển thẳng", required: false, note: "Chỉ nộp với thí sinh xét tuyển thẳng theo Điều 8 Quy chế tuyển sinh — nộp trực tiếp hoặc trực tuyến tại cơ sở đào tạo theo đề án tuyển sinh đã công bố." },
        { id: "file_giay_to_ly_do_cham_nhap_hoc", label: "Giấy tờ chứng minh lý do không xác nhận nhập học đúng hạn", required: false, note: "Chỉ dùng khi trúng tuyển nhưng không kịp xác nhận nhập học: giấy xác nhận của bệnh viện cấp quận, huyện trở lên nếu ốm đau, tai nạn; hoặc xác nhận của UBND cấp huyện trở lên nếu do thiên tai." },
      ],
    },

    "2.000809": {
      procedure: "Giải quyết hưởng tiếp lương hưu, trợ cấp BHXH hàng tháng đối với người chấp hành xong hình phạt tù, người xuất cảnh trái phép trở về nước định cư hợp pháp, người được Tòa án hủy quyết định tuyên bố mất tích",
      code: "2.000809",
      intro:
        "Dành cho người từng bị tạm dừng hưởng lương hưu, trợ cấp BHXH hàng tháng, nay đủ điều kiện hưởng tiếp. Nộp cho cơ quan BHXH NƠI ĐÃ CHI TRẢ trước khi đi tù, xuất cảnh hoặc bị tuyên bố mất tích. Miễn phí, giải quyết trong 05 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người hưởng",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "dia_chi_hien_nay", label: "Địa chỉ nơi ở hiện nay", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
          ],
        },
        {
          title: "Chế độ đang hưởng và lý do hưởng tiếp",
          fields: [
            { id: "loai_che_do", label: "Chế độ đang được hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Lương hưu hàng tháng", "Trợ cấp mất sức lao động hàng tháng", "Trợ cấp tai nạn lao động, bệnh nghề nghiệp hàng tháng", "Trợ cấp BHXH hàng tháng khác"] },
            { id: "co_quan_bhxh_chi_tra", label: "Cơ quan BHXH đã chi trả trước khi tạm dừng", type: "text", required: true, half: true, placeholder: "BHXH tỉnh/thành phố hoặc BHXH khu vực ..." },
            { id: "ly_do_huong_tiep", label: "Lý do đề nghị hưởng tiếp", type: "select", required: true, placeholder: "Chọn lý do", options: ["Đã chấp hành xong hình phạt tù", "Được đặc xá ra tù trước thời hạn", "Được miễn hoặc tạm hoãn chấp hành hình phạt tù", "Xuất cảnh trái phép, nay trở về nước định cư hợp pháp", "Được Tòa án hủy quyết định tuyên bố mất tích"], hint: "Quyết định giấy tờ cần nộp kèm đơn ở phần hồ sơ bên dưới." },
            { id: "thoi_diem_tam_dung", label: "Thời điểm bị tạm dừng hưởng", type: "date", required: false, half: true },
            { id: "thoi_diem_du_dieu_kien", label: "Thời điểm đủ điều kiện hưởng tiếp", type: "date", required: true, half: true, placeholder: "Ngày chấp hành xong án, ngày về nước, ngày quyết định của Tòa án có hiệu lực" },
            { id: "truong_hop_tu_1995_2016", label: "Trường hợp chấp hành xong hình phạt tù giam trong khoảng 01/01/1995 đến trước 01/01/2016?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến", "Trực tiếp tại cơ quan BHXH", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi", label: "Đơn đề nghị hưởng tiếp lương hưu, trợ cấp BHXH hàng tháng", required: true, note: "01 bản chính, do người hưởng ký. Áp dụng cho mọi trường hợp." },
        { id: "file_chung_nhan_chap_hanh_xong_an", label: "Giấy chứng nhận chấp hành xong hình phạt tù, giấy đặc xá ra tù trước thời hạn hoặc quyết định miễn, tạm hoãn chấp hành hình phạt tù", required: false, note: "01 bản sao. Áp dụng với người hưởng tiếp do chấp hành xong hình phạt tù giam từ ngày 01/01/1995 đến trước ngày 01/01/2016." },
        { id: "file_van_ban_ve_nuoc_dinh_cu", label: "Văn bản của cơ quan có thẩm quyền về việc trở về nước định cư hợp pháp", required: false, note: "01 bản sao. Chỉ áp dụng với người xuất cảnh trái phép nay trở về nước định cư hợp pháp." },
        { id: "file_quyet_dinh_huy_mat_tich", label: "Quyết định của Tòa án hủy bỏ quyết định tuyên bố mất tích", required: false, note: "01 bản sao, quyết định phải đã có hiệu lực pháp luật. Chỉ áp dụng với người được Tòa án hủy quyết định tuyên bố mất tích." },
      ],
    },

    "2.000755": {
      procedure: "Giải quyết hưởng trợ cấp một lần đối với người đang hưởng lương hưu, trợ cấp BHXH hàng tháng ra nước ngoài để định cư và công dân nước ngoài đang hưởng lương hưu, trợ cấp BHXH hàng tháng không còn cư trú ở Việt Nam",
      code: "2.000755",
      intro:
        "Chuyển từ hưởng hàng tháng sang nhận MỘT LẦN khi ra nước ngoài định cư hoặc khi công dân nước ngoài không còn cư trú ở Việt Nam. Nộp cho cơ quan BHXH nơi đang chi trả, miễn phí, giải quyết trong 05 ngày làm việc. Nhận một lần là chấm dứt hưởng hàng tháng, không khôi phục lại được. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người hưởng",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi đúng như trên căn cước hoặc hộ chiếu" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "so_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Kèm mã quốc gia nếu đang ở nước ngoài" },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "dia_chi_nuoc_ngoai", label: "Địa chỉ cư trú ở nước ngoài", type: "text", required: false, placeholder: "Địa chỉ và tên nước" },
          ],
        },
        {
          title: "Chế độ đang hưởng và lý do đề nghị",
          fields: [
            { id: "loai_che_do", label: "Chế độ đang được hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Lương hưu hàng tháng", "Trợ cấp mất sức lao động hàng tháng", "Trợ cấp tai nạn lao động, bệnh nghề nghiệp hàng tháng", "Trợ cấp BHXH hàng tháng khác"] },
            { id: "co_quan_bhxh_chi_tra", label: "Cơ quan BHXH đang chi trả", type: "text", required: true, half: true, placeholder: "BHXH tỉnh/thành phố hoặc BHXH khu vực ..." },
            { id: "truong_hop_de_nghi", label: "Trường hợp đề nghị", type: "select", required: true, placeholder: "Chọn trường hợp", options: ["Người đang hưởng lương hưu, trợ cấp BHXH hàng tháng ra nước ngoài để định cư", "Công dân nước ngoài đang hưởng lương hưu, trợ cấp BHXH hàng tháng không còn cư trú ở Việt Nam"], hint: "Trường hợp ra nước ngoài định cư phải nộp thêm giấy tờ chứng minh việc định cư; công dân nước ngoài chỉ cần đơn đề nghị." },
            { id: "giay_to_chung_minh_dinh_cu", label: "Giấy tờ chứng minh định cư sẽ nộp (nếu ra nước ngoài định cư)", type: "select", required: false, placeholder: "Chọn loại giấy tờ", options: ["Giấy xác nhận thôi quốc tịch Việt Nam", "Hộ chiếu do nước ngoài cấp", "Thị thực do cơ quan nước ngoài có thẩm quyền cấp", "Giấy tờ xác nhận đang làm thủ tục nhập quốc tịch nước ngoài", "Thẻ thường trú hoặc giấy tờ cư trú có thời hạn từ 05 năm trở lên do cơ quan nước ngoài cấp"], hint: "Giấy tờ do nước ngoài cấp phải có bản dịch tiếng Việt được chứng thực." },
            { id: "thoi_diem_ra_nuoc_ngoai", label: "Thời điểm ra nước ngoài định cư hoặc không còn cư trú tại Việt Nam", type: "date", required: false, half: true, future: true },
            { id: "hinh_thuc_nhan_tro_cap", label: "Hình thức nhận tiền trợ cấp", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Qua tài khoản ngân hàng", "Trực tiếp tại cơ quan BHXH", "Thông qua người được ủy quyền"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến", "Trực tiếp tại cơ quan BHXH", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_de_nghi_14hsb", label: "Đơn đề nghị (Mẫu 14-HSB)", required: true, note: "01 bản chính. Áp dụng cho cả hai trường hợp — người Việt Nam ra nước ngoài định cư và công dân nước ngoài không còn cư trú tại Việt Nam." },
        { id: "file_chung_minh_dinh_cu", label: "Giấy tờ chứng minh việc ra nước ngoài định cư", required: false, note: "01 bản sao. Chỉ với người ra nước ngoài định cư; giấy do nước ngoài cấp phải có bản dịch tiếng Việt chứng thực." },
      ],
    },

    "2.000740": {
      procedure: "Người hưởng lĩnh chế độ bảo hiểm xã hội bằng tiền mặt chuyển sang lĩnh bằng tài khoản cá nhân và ngược lại, hoặc thay đổi thông tin cá nhân",
      code: "2.000740",
      intro:
        "Hồ sơ chỉ cần Thông báo thay đổi thông tin người hưởng (Mẫu số 2-CBH). Miễn phí, giải quyết trong 01 ngày làm việc, nộp cho cơ quan bưu điện hoặc cơ quan BHXH. Mở thẻ ATM lần đầu để nhận lương hưu thì giữ chứng từ thu phí — bạn được hoàn lại khoản này. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người hưởng",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "loai_che_do", label: "Chế độ đang hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Lương hưu hàng tháng", "Trợ cấp mất sức lao động hàng tháng", "Trợ cấp tai nạn lao động, bệnh nghề nghiệp hàng tháng", "Trợ cấp tuất hàng tháng", "Trợ cấp BHXH hàng tháng khác"] },
            { id: "co_quan_bhxh_chi_tra", label: "Cơ quan BHXH đang chi trả", type: "text", required: true, half: true, placeholder: "BHXH tỉnh/thành phố hoặc BHXH khu vực ..." },
          ],
        },
        {
          title: "Nội dung đề nghị thay đổi",
          fields: [
            { id: "noi_dung_thay_doi", label: "Nội dung đề nghị", type: "select", required: true, placeholder: "Chọn nội dung", options: ["Chuyển từ lĩnh tiền mặt sang lĩnh qua tài khoản cá nhân", "Chuyển từ lĩnh qua tài khoản cá nhân sang lĩnh tiền mặt", "Thay đổi số tài khoản hoặc ngân hàng nhận tiền", "Thay đổi nơi nhận chế độ BHXH hàng tháng", "Thay đổi thông tin cá nhân khác"] },
            { id: "so_tai_khoan", label: "Số tài khoản cá nhân / số thẻ ATM", type: "text", required: false, half: true, inputmode: "numeric", hint: "Bắt buộc nếu chuyển sang nhận qua tài khoản hoặc đổi số tài khoản. Kiểm tra kỹ từng chữ số — sai một số là tiền không về được." },
            { id: "ngan_hang", label: "Ngân hàng nơi mở tài khoản", type: "text", required: false, half: true, placeholder: "Tên ngân hàng và chi nhánh" },
            { id: "chu_tai_khoan", label: "Tên chủ tài khoản", type: "text", required: false, half: true },
            { id: "noi_nhan_moi", label: "Nơi nhận chế độ BHXH hàng tháng mới", type: "text", required: false, half: true, placeholder: "Điểm chi trả, xã/phường, tỉnh/thành phố", hint: "Chỉ điền khi thay đổi nơi nhận hoặc chuyển sang lĩnh tiền mặt." },
            { id: "thong_tin_ca_nhan_thay_doi", label: "Thông tin cá nhân đề nghị thay đổi (nếu có)", type: "textarea", required: false, placeholder: "Ghi rõ nội dung cũ và nội dung mới: họ tên, ngày sinh, số định danh, địa chỉ...", hint: "Chỉ điền khi đề nghị sửa thông tin cá nhân trên hồ sơ hưởng." },
            { id: "mo_the_atm_lan_dau", label: "Có mở thẻ ATM lần đầu để nhận chế độ không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đề nghị thanh toán phí phát hành thẻ"] },
            { id: "noi_nop_ho_so", label: "Nơi nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn nơi nộp", options: ["Cơ quan bưu điện (điểm chi trả)", "Cơ quan BHXH"] },
          ],
        },
      ],
      uploads: [
        { id: "file_thong_bao_2cbh", label: "Thông báo thay đổi thông tin người hưởng (Mẫu số 2-CBH)", required: true, note: "01 bản chính." },
        { id: "file_chung_tu_phi_the_atm", label: "Chứng từ thu phí mở tài khoản cá nhân lần đầu của ngân hàng", required: false, note: "01 bản chính. Chỉ nộp khi phát hành thẻ ATM lần đầu — nộp cho Bưu điện tỉnh hoặc Bưu điện huyện để được thanh toán lại khoản phí này." },
      ],
    },

    "2.000717": {
      procedure: "Truy lĩnh lương hưu, trợ cấp bảo hiểm xã hội của người hưởng đã chết nhưng còn chế độ chưa nhận",
      code: "2.000717",
      intro:
        "Thân nhân nhận thay khoản lương hưu, trợ cấp mà người đã mất chưa kịp lĩnh. Hồ sơ chỉ gồm Giấy đề nghị Mẫu số 3-CBH, phải có xác nhận của chính quyền địa phương nơi người hưởng cư trú. Miễn phí, nộp trực tiếp, giải quyết trong 02 ngày làm việc. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người hưởng đã mất",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người đã mất", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên hồ sơ hưởng chế độ" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: false, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "ngay_chet", label: "Ngày chết", type: "date", required: true, half: true },
            { id: "loai_che_do", label: "Chế độ người đã mất đang hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Lương hưu hàng tháng", "Trợ cấp mất sức lao động hàng tháng", "Trợ cấp tai nạn lao động, bệnh nghề nghiệp hàng tháng", "Trợ cấp tuất hàng tháng", "Trợ cấp BHXH hàng tháng khác"] },
            { id: "noi_cu_tru_nguoi_huong", label: "Nơi cư trú của người hưởng trước khi mất", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố", hint: "Giấy đề nghị Mẫu 3-CBH phải có xác nhận của chính quyền địa phương nơi này." },
            { id: "co_quan_bhxh_chi_tra", label: "Cơ quan BHXH đang chi trả", type: "text", required: true, half: true, placeholder: "BHXH tỉnh/thành phố hoặc BHXH khu vực ..." },
          ],
        },
        {
          title: "Thân nhân đề nghị nhận thay",
          fields: [
            { id: "ho_ten_than_nhan", label: "Họ, chữ đệm và tên thân nhân đứng đơn", type: "text", required: true, half: true },
            { id: "quan_he_voi_nguoi_chet", label: "Quan hệ với người đã mất", type: "text", required: true, half: true, placeholder: "Vợ, chồng, con, cha, mẹ, anh, chị, em..." },
            { id: "so_dinh_danh_than_nhan", label: "Số định danh cá nhân của thân nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_than_nhan", label: "Địa chỉ liên hệ của thân nhân", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_thang_chua_nhan", label: "Số tháng chế độ chưa nhận (nếu biết)", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
            { id: "da_co_xac_nhan_dia_phuong", label: "Giấy đề nghị đã có xác nhận của chính quyền địa phương chưa?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đã có xác nhận", "Chưa — đang xin xác nhận"] },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_de_nghi_3cbh", label: "Giấy đề nghị nhận chế độ BHXH khi người hưởng từ trần (Mẫu số 3-CBH)", required: true, note: "01 bản chính, PHẢI có xác nhận của chính quyền địa phương nơi người hưởng cư trú. Đây là giấy tờ duy nhất của hồ sơ — xin xác nhận trước khi mang đến cơ quan BHXH." },
      ],
    },

    "2.000605": {
      procedure: "Giải quyết hưởng lương hưu, trợ cấp hàng tháng đối với cán bộ xã",
      code: "2.000605",
      intro:
        "Miễn phí, giải quyết trong 12 ngày làm việc. Đang đóng BHXH bắt buộc thì nộp qua ĐƠN VỊ SỬ DỤNG LAO ĐỘNG; đang tham gia tự nguyện, bảo lưu hoặc có quyết định chờ đủ tuổi thì nộp thẳng cho cơ quan BHXH. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Thông tin người lao động",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ thường trú", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "ten_don_vi_sdld", label: "Tên đơn vị sử dụng lao động (nếu đang đóng BHXH bắt buộc)", type: "text", required: false, half: true, hint: "Người đang đóng BHXH bắt buộc nộp hồ sơ cho đơn vị này, đơn vị nộp tiếp cho cơ quan BHXH nơi đóng BHXH." },
          ],
        },
        {
          title: "Tình trạng tham gia và điều kiện hưởng",
          fields: [
            { id: "tinh_trang_tham_gia", label: "Tình trạng tham gia BHXH", type: "select", required: true, placeholder: "Chọn tình trạng", options: ["Đang tham gia BHXH bắt buộc tại đơn vị sử dụng lao động", "Đang tham gia BHXH tự nguyện hoặc bảo lưu thời gian đóng BHXH", "Có Quyết định hoặc Giấy chứng nhận chờ đủ điều kiện về tuổi đời (Nghị định 09/1998/NĐ-CP)"], hint: "Quyết định nơi nộp hồ sơ và bộ giấy tờ phải nộp ở phần hồ sơ bên dưới." },
            { id: "loai_che_do_de_nghi", label: "Chế độ đề nghị hưởng", type: "select", required: true, half: true, placeholder: "Chọn chế độ", options: ["Lương hưu hàng tháng", "Trợ cấp hàng tháng đối với cán bộ xã, phường, thị trấn"] },
            { id: "ly_do_nghi_huu", label: "Điều kiện nghỉ hưu", type: "select", required: true, half: true, placeholder: "Chọn điều kiện", options: ["Đủ tuổi nghỉ hưu theo quy định", "Nghỉ hưu do suy giảm khả năng lao động", "Bị nhiễm HIV/AIDS do tai nạn rủi ro nghề nghiệp"] },
            { id: "ngay_nghi_viec", label: "Ngày nghỉ việc / ngày đề nghị hưởng", type: "date", required: true, half: true, future: true },
            { id: "truong_hop_dac_biet", label: "Thuộc trường hợp đặc biệt nào không?", type: "select", required: false, placeholder: "Chọn nếu thuộc trường hợp", options: ["Không thuộc trường hợp nào", "Đang chấp hành hình phạt tù, bắt đầu chấp hành từ 01/01/2016 trở đi", "Đã chấp hành xong hình phạt tù giam từ 01/01/1995 đến trước 01/01/2016", "Xuất cảnh trái phép nay trở về nước định cư hợp pháp", "Được Tòa án hủy quyết định tuyên bố mất tích"] },
            { id: "phuc_vu_quan_doi_truoc_2007", label: "Có thời gian phục vụ trong Quân đội trước 01/01/2007 tại địa bàn có phụ cấp khu vực?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — sổ BHXH chưa thể hiện đầy đủ thông tin phụ cấp khu vực"] },
            { id: "mat_quyet_dinh_cho", label: "Bị mất Quyết định hoặc Giấy chứng nhận chờ đủ điều kiện về tuổi đời?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đề nghị giải quyết khi đã mất giấy tờ"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến", "Trực tiếp", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_so_bhxh", label: "Sổ BHXH", required: true, note: "01 bản chính. Bắt buộc với mọi trường hợp." },
        { id: "file_quyet_dinh_nghi_viec", label: "Quyết định nghỉ việc hưởng chế độ hưu trí (mẫu kèm Nghị định 46/2010/NĐ-CP hoặc Mẫu số 12-HSB) hoặc văn bản chấm dứt hợp đồng lao động hưởng chế độ hưu trí", required: false, note: "01 bản chính. CHỈ áp dụng với người đang tham gia BHXH bắt buộc tại đơn vị sử dụng lao động." },
        { id: "file_don_de_nghi", label: "Đơn đề nghị hưởng lương hưu, trợ cấp hàng tháng", required: false, note: "01 bản chính. CHỈ áp dụng với người đang tham gia BHXH tự nguyện hoặc bảo lưu thời gian đóng BHXH." },
        { id: "file_quyet_dinh_cho_du_tuoi", label: "Quyết định hoặc Giấy chứng nhận chờ đủ điều kiện về tuổi đời để hưởng lương hưu, trợ cấp hàng tháng (Nghị định 09/1998/NĐ-CP)", required: false, note: "01 bản chính. CHỈ áp dụng với người thuộc diện chờ đủ tuổi." },
        { id: "file_don_14hsb_mat_giay", label: "Đơn đề nghị (Mẫu số 14-HSB) nêu rõ lý do mất Quyết định, Giấy chứng nhận chờ đủ điều kiện", required: false, note: "01 bản chính. Chỉ nộp khi đã mất Quyết định hoặc Giấy chứng nhận chờ đủ điều kiện về tuổi đời." },
        { id: "file_bien_ban_giam_dinh", label: "Biên bản giám định mức suy giảm khả năng lao động của Hội đồng giám định y khoa", required: false, note: "01 bản chính. Chỉ với người nghỉ hưu do suy giảm khả năng lao động hoặc nhiễm HIV/AIDS do tai nạn nghề nghiệp." },
        { id: "file_giay_uy_quyen_13hsb", label: "Giấy ủy quyền (Mẫu số 13-HSB)", required: false, note: "01 bản chính. Chỉ áp dụng với người đang chấp hành hình phạt tù mà thời gian bắt đầu chấp hành từ ngày 01/01/2016 trở đi." },
        { id: "file_chung_nhan_chap_hanh_xong_an", label: "Giấy chứng nhận chấp hành xong hình phạt tù, giấy đặc xá tha tù trước thời hạn hoặc quyết định miễn, tạm hoãn chấp hành hình phạt tù", required: false, note: "01 bản sao. Chỉ áp dụng với người đã chấp hành xong hình phạt tù giam từ ngày 01/01/1995 đến trước ngày 01/01/2016." },
        { id: "file_van_ban_ve_nuoc_dinh_cu", label: "Văn bản của cơ quan nhà nước có thẩm quyền về việc trở về nước định cư hợp pháp", required: false, note: "01 bản sao. Chỉ áp dụng với người xuất cảnh trái phép nay trở về nước định cư hợp pháp." },
        { id: "file_quyet_dinh_huy_mat_tich", label: "Quyết định của Tòa án hủy bỏ quyết định tuyên bố mất tích", required: false, note: "01 bản sao, quyết định phải đã có hiệu lực pháp luật. Chỉ áp dụng với người được Tòa án hủy quyết định tuyên bố mất tích." },
        { id: "file_ban_khai_quan_doi", label: "Bản khai cá nhân về thời gian, địa bàn phục vụ trong Quân đội có hưởng phụ cấp khu vực (Mẫu số 04B-HBQP)", required: false, note: "01 bản chính (Mẫu 04B-HBQP). Chỉ với người phục vụ trong Quân đội trước 01/01/2007 tại địa bàn có phụ cấp khu vực." },
        { id: "file_hoa_don_phi_giam_dinh", label: "Hóa đơn, chứng từ thu phí giám định kèm bảng kê nội dung giám định", required: false, note: "Của cơ sở thực hiện giám định y khoa. Chỉ nộp khi đề nghị thanh toán phí giám định y khoa." },
      ],
    },

    "1.001601": {
      procedure: "Ủy quyền lĩnh thay các chế độ bảo hiểm xã hội, trợ cấp thất nghiệp",
      code: "1.001601",
      intro:
        "Hồ sơ chỉ gồm Giấy ủy quyền (Mẫu số 13-HSB) hoặc Hợp đồng ủy quyền. Miễn phí, giải quyết trong 01 ngày làm việc. Người được ủy quyền phải báo giảm kịp thời khi người hưởng qua đời hoặc bị tạm dừng hưởng — nhận sai phải hoàn trả quỹ BHXH và chịu trách nhiệm trước pháp luật. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người hưởng chế độ (người ủy quyền)",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên người hưởng", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_so_bhxh", label: "Số sổ BHXH / Mã số BHXH", type: "text", required: true, half: true },
            { id: "dia_chi_thuong_tru", label: "Địa chỉ nơi cư trú của người hưởng", type: "text", required: true, half: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "loai_che_do", label: "Chế độ được ủy quyền lĩnh thay", type: "select", required: true, placeholder: "Chọn chế độ", options: ["Chế độ BHXH hàng tháng (lương hưu, trợ cấp hàng tháng)", "Trợ cấp thất nghiệp", "Chế độ BHXH một lần", "Chế độ ốm đau, thai sản, dưỡng sức phục hồi sức khỏe"], hint: "Quyết định nơi nộp giấy ủy quyền: chế độ hàng tháng và trợ cấp thất nghiệp nộp cho cơ quan Bưu điện; chế độ một lần nộp cho cơ quan BHXH hoặc Bưu điện nơi chi trả; ốm đau, thai sản, dưỡng sức nộp cho cơ quan BHXH." },
            { id: "ly_do_uy_quyen", label: "Lý do ủy quyền", type: "text", required: false, placeholder: "Ốm đau, già yếu đi lại khó khăn, đang ở xa, đang điều trị bệnh...", hint: "Không bắt buộc nhưng nên ghi để cơ quan chi trả nắm được hoàn cảnh." },
          ],
        },
        {
          title: "Người được ủy quyền lĩnh thay",
          fields: [
            { id: "ho_ten_nguoi_duoc_uy_quyen", label: "Họ, chữ đệm và tên người được ủy quyền", type: "text", required: true, half: true },
            { id: "quan_he_voi_nguoi_huong", label: "Quan hệ với người hưởng", type: "text", required: true, half: true, placeholder: "Vợ, chồng, con, cháu, người thân khác..." },
            { id: "so_dinh_danh_nguoi_duoc_uy_quyen", label: "Số định danh cá nhân của người được ủy quyền", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "so_dien_thoai", label: "Số điện thoại của người được ủy quyền", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "dia_chi_nguoi_duoc_uy_quyen", label: "Địa chỉ của người được ủy quyền", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "thoi_han_uy_quyen", label: "Thời hạn ủy quyền đến ngày", type: "date", required: false, half: true, future: true },
            { id: "loai_van_ban_uy_quyen", label: "Loại văn bản ủy quyền sử dụng", type: "select", required: true, half: true, placeholder: "Chọn loại văn bản", options: ["Giấy ủy quyền theo Mẫu số 13-HSB", "Hợp đồng ủy quyền theo quy định của pháp luật"] },
            { id: "noi_nop", label: "Nơi nộp văn bản ủy quyền", type: "select", required: true, half: true, placeholder: "Chọn nơi nộp", options: ["Cơ quan Bưu điện (điểm chi trả)", "Cơ quan BHXH"] },
          ],
        },
      ],
      uploads: [
        { id: "file_giay_uy_quyen_13hsb", label: "Giấy ủy quyền (Mẫu số 13-HSB) hoặc Hợp đồng ủy quyền theo quy định của pháp luật", required: true, note: "01 bản chính. Đây là giấy tờ duy nhất của hồ sơ." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân có ảnh của người được ủy quyền", required: false, note: "Không phải nộp, chỉ XUẤT TRÌNH khi đến nhận tiền để cơ quan chi trả đối chiếu — thẻ căn cước, căn cước công dân, chứng minh nhân dân hoặc giấy tờ có ảnh khác." },
      ],
    },

    "2.000806": {
      procedure: "Thủ tục đăng ký kết hôn có yếu tố nước ngoài",
      code: "2.000806",
      intro:
        "Kê khai theo Tờ khai đăng ký kết hôn, giải quyết trong 05 ngày. Giấy tờ tình trạng hôn nhân của người nước ngoài và giấy xác nhận y tế chỉ có giá trị 06 tháng. Khi nhận Giấy chứng nhận, cả hai bên phải có mặt; quá 60 ngày không đến nhận là giấy bị hủy. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Bên là công dân Việt Nam",
          fields: [
            { id: "vn_ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "vn_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "vn_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "vn_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "vn_noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "vn_so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "vn_nghe_nghiep", label: "Là công chức, viên chức hoặc đang phục vụ trong lực lượng vũ trang?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có"] },
            { id: "vn_dang_o_nuoc_ngoai", label: "Đang công tác, học tập, lao động có thời hạn ở nước ngoài?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không", "Có"] },
            { id: "vn_tinh_trang_hon_nhan", label: "Tình trạng hôn nhân hiện tại", type: "select", required: true, placeholder: "Chọn tình trạng", options: ["Chưa từng kết hôn", "Đã ly hôn tại cơ quan có thẩm quyền của Việt Nam", "Đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của NƯỚC NGOÀI", "Vợ hoặc chồng đã chết"] },
          ],
        },
        {
          title: "Bên là người nước ngoài hoặc người Việt Nam định cư ở nước ngoài",
          fields: [
            { id: "nn_ho_ten", label: "Họ và tên", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "nn_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nn_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "nn_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Tên nước" },
            { id: "nn_so_ho_chieu", label: "Số hộ chiếu hoặc giấy tờ có giá trị thay thế hộ chiếu", type: "text", required: true, half: true },
            { id: "nn_noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, placeholder: "Địa chỉ ở nước ngoài hoặc tại Việt Nam" },
            { id: "nn_ngay_cap_giay_tinh_trang_hon_nhan", label: "Ngày cấp giấy tờ chứng minh tình trạng hôn nhân", type: "date", required: true, half: true, hint: "Nếu giấy không ghi thời hạn sử dụng thì chỉ có giá trị 06 tháng kể từ ngày này." },
            { id: "ngay_cap_giay_y_te", label: "Ngày cấp giấy xác nhận của tổ chức y tế", type: "date", required: true, half: true, hint: "Giấy xác nhận không mắc bệnh tâm thần hoặc bệnh khác mà không có khả năng nhận thức, làm chủ hành vi — cũng chỉ có giá trị 06 tháng." },
          ],
        },
        {
          title: "Nộp hồ sơ và nhận kết quả",
          fields: [
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi đăng ký kết hôn", type: "text", required: true, half: true, placeholder: "Xã/phường ..., tỉnh/thành phố ..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì cơ quan gửi biểu mẫu Giấy chứng nhận kết hôn điện tử về email này; bạn phải kiểm tra và xác nhận trong tối đa 01 ngày." },
            { id: "so_ban_sao", label: "Số bản sao Trích lục kết hôn đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_ket_hon", label: "Tờ khai đăng ký kết hôn theo mẫu", required: false, note: "01 bản chính, có đủ thông tin của hai bên nam, nữ — hai bên có thể khai chung vào một tờ khai." },
        { id: "file_giay_y_te", label: "Giấy xác nhận của tổ chức y tế về việc không mắc bệnh tâm thần hoặc bệnh khác mà không có khả năng nhận thức, làm chủ hành vi", required: true, note: "01 bản chính, cho CẢ HAI BÊN." },
        { id: "file_giay_tinh_trang_hon_nhan_nn", label: "Giấy tờ chứng minh tình trạng hôn nhân của người nước ngoài", required: true, note: "01 bản chính, do cơ quan có thẩm quyền của nước mà người đó là công dân cấp, xác nhận hiện không có vợ hoặc không có chồng." },
        { id: "file_ho_chieu_nn", label: "Hộ chiếu hoặc giấy tờ có giá trị thay thế hộ chiếu của người nước ngoài, người Việt Nam định cư ở nước ngoài", required: true, note: "01 bản sao." },
        { id: "file_xac_nhan_co_quan_quan_ly", label: "Văn bản của cơ quan, đơn vị quản lý xác nhận việc kết hôn với người nước ngoài không trái quy định của ngành", required: false, note: "01 bản chính. CHỈ áp dụng với công dân Việt Nam là công chức, viên chức hoặc đang phục vụ trong lực lượng vũ trang." },
        { id: "file_xac_nhan_ttnn_co_quan_dai_dien", label: "Giấy xác nhận tình trạng hôn nhân do Cơ quan đại diện ngoại giao, Cơ quan đại diện lãnh sự của Việt Nam ở nước ngoài cấp", required: false, note: "01 bản chính. CHỈ áp dụng khi người yêu cầu đăng ký kết hôn đang công tác, học tập, lao động có thời hạn ở nước ngoài." },
        { id: "file_trich_luc_ghi_chu_ly_hon", label: "Trích lục hộ tịch về việc đã ghi vào sổ việc ly hôn hoặc hủy việc kết hôn (Trích lục ghi chú ly hôn)", required: false, note: "01 bản sao. CHỈ áp dụng với công dân Việt Nam đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của nước ngoài." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
        { id: "file_ban_dich_hop_phap_hoa", label: "Bản dịch và hợp pháp hóa lãnh sự giấy tờ do nước ngoài cấp", required: false, note: "Giấy tờ do cơ quan có thẩm quyền của nước ngoài cấp, công chứng hoặc xác nhận phải được hợp pháp hóa lãnh sự theo quy định, trừ trường hợp được miễn theo điều ước quốc tế mà Việt Nam là thành viên." },
      ],
    },

    "1.000894": {
      procedure: "Thủ tục đăng ký kết hôn",
      code: "1.000894",
      intro:
        "MIỄN LỆ PHÍ, giải quyết trong 01 ngày. Hồ sơ chỉ gồm một Tờ khai — hai bên nam, nữ khai chung. Không phải nộp giấy xác nhận tình trạng hôn nhân, cơ quan hộ tịch tự tra cứu. Khi nhận Giấy chứng nhận, cả hai bên phải có mặt và cùng ký. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Bên nam",
          fields: [
            { id: "nam_ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "nam_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nam_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "nam_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "nam_noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nam_tinh_trang_hon_nhan", label: "Tình trạng hôn nhân", type: "select", required: true, half: true, placeholder: "Chọn tình trạng", options: ["Chưa từng kết hôn", "Đã ly hôn tại cơ quan có thẩm quyền của Việt Nam", "Đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của NƯỚC NGOÀI", "Vợ đã chết"] },
          ],
        },
        {
          title: "Bên nữ",
          fields: [
            { id: "nu_ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "nu_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nu_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "nu_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "nu_noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nu_tinh_trang_hon_nhan", label: "Tình trạng hôn nhân", type: "select", required: true, half: true, placeholder: "Chọn tình trạng", options: ["Chưa từng kết hôn", "Đã ly hôn tại cơ quan có thẩm quyền của Việt Nam", "Đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của NƯỚC NGOÀI", "Chồng đã chết"] },
          ],
        },
        {
          title: "Nộp hồ sơ và nhận kết quả",
          fields: [
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi đăng ký kết hôn", type: "text", required: true, half: true, placeholder: "Xã/phường ..., tỉnh/thành phố ..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì cơ quan gửi biểu mẫu Giấy chứng nhận kết hôn điện tử về email này; bạn phải kiểm tra và xác nhận trong tối đa 01 ngày, không phản hồi thì coi như đã đồng ý." },
            { id: "so_ban_sao", label: "Số bản sao Trích lục kết hôn đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_ket_hon", label: "Tờ khai đăng ký kết hôn theo mẫu", required: false, note: "01 bản chính, có đủ thông tin của hai bên nam, nữ — hai bên có thể khai chung vào một tờ khai." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của hai bên nam, nữ", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp — hộ chiếu, thẻ căn cước, căn cước công dân, căn cước điện tử hoặc giấy tờ có dán ảnh còn giá trị sử dụng." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
        { id: "file_trich_luc_ghi_chu_ly_hon", label: "Trích lục ghi chú ly hôn", required: false, note: "Chỉ áp dụng khi một bên đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của NƯỚC NGOÀI." },
      ],
    },

    "1.000094": {
      procedure: "Thủ tục đăng ký kết hôn có yếu tố nước ngoài tại khu vực biên giới",
      code: "1.000094",
      intro:
        "Áp dụng khi hai bên đều thường trú ở khu vực biên giới. Giải quyết trong 03 ngày, hồ sơ nhẹ hơn kết hôn có yếu tố nước ngoài thông thường: KHÔNG cần giấy xác nhận của tổ chức y tế. Giấy xác nhận không có vợ, chồng của nước láng giềng phải cấp không quá 06 tháng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Bên là công dân Việt Nam",
          fields: [
            { id: "vn_ho_ten", label: "Họ, chữ đệm và tên", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "vn_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "vn_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "vn_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "vn_dan_toc", label: "Dân tộc", type: "text", required: true, half: true },
            { id: "xa_bien_gioi_viet_nam", label: "Xã/phường biên giới nơi thường trú", type: "text", required: true, placeholder: "Xã/phường, tỉnh/thành phố", hint: "Phải thường trú ở khu vực biên giới thì mới áp dụng được thủ tục rút gọn này. Đây cũng là căn cứ xác định Ủy ban nhân dân cấp xã có thẩm quyền." },
            { id: "vn_tinh_trang_hon_nhan", label: "Tình trạng hôn nhân", type: "select", required: true, half: true, placeholder: "Chọn tình trạng", options: ["Chưa từng kết hôn", "Đã ly hôn tại cơ quan có thẩm quyền của Việt Nam", "Đã ly hôn hoặc hủy việc kết hôn tại cơ quan có thẩm quyền của NƯỚC NGOÀI", "Vợ hoặc chồng đã chết"] },
            { id: "vn_so_dien_thoai", label: "Số điện thoại", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Bên là công dân nước láng giềng",
          fields: [
            { id: "nn_ho_ten", label: "Họ và tên", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ nhân thân" },
            { id: "nn_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nn_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "nn_quoc_tich", label: "Quốc tịch (nước láng giềng)", type: "text", required: true, half: true, placeholder: "Trung Quốc, Lào, Cam-pu-chia" },
            { id: "nn_so_giay_to_nhan_than", label: "Số giấy tờ chứng minh nhân thân", type: "text", required: true, half: true, placeholder: "Số giấy tờ do nước láng giềng cấp" },
            { id: "noi_thuong_tru_lang_gieng", label: "Nơi thường trú ở khu vực biên giới của công dân nước láng giềng", type: "text", required: true, placeholder: "Bản/xã, huyện, tỉnh và tên nước láng giềng", hint: "Bắt buộc phải thường trú ở khu vực biên giới — nếu không, phải làm theo thủ tục đăng ký kết hôn có yếu tố nước ngoài thông thường (2.000806)." },
            { id: "nn_ngay_cap_giay_tinh_trang_hon_nhan", label: "Ngày cấp giấy xác nhận không có vợ, không có chồng", type: "date", required: true, half: true, hint: "Do cơ quan có thẩm quyền của nước láng giềng cấp, KHÔNG QUÁ 06 THÁNG tính đến ngày nhận hồ sơ — canh lịch nộp cho khớp." },
          ],
        },
        {
          title: "Nộp hồ sơ và nhận kết quả",
          fields: [
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi đăng ký kết hôn", type: "text", required: true, half: true, placeholder: "Xã/phường biên giới ..., tỉnh/thành phố ..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Giấy chứng nhận kết hôn điện tử trong tối đa 01 ngày." },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_ket_hon", label: "Tờ khai đăng ký kết hôn theo mẫu", required: false, note: "01 bản chính, có đủ thông tin của hai bên nam, nữ — hai bên có thể khai chung vào một tờ khai." },
        { id: "file_giay_tinh_trang_hon_nhan_nn", label: "Giấy tờ do cơ quan có thẩm quyền của nước láng giềng cấp xác nhận hiện tại không có vợ hoặc không có chồng", required: true, note: "01 bản chính, cấp KHÔNG QUÁ 06 THÁNG tính đến ngày nhận hồ sơ." },
        { id: "file_giay_to_lang_gieng", label: "Giấy tờ chứng minh nhân thân và nơi thường trú ở khu vực biên giới của công dân nước láng giềng", required: true, note: "01 bản sao. Đây là căn cứ để áp dụng thủ tục rút gọn dành cho khu vực biên giới — thiếu giấy này thì hồ sơ phải chuyển sang thủ tục đăng ký kết hôn có yếu tố nước ngoài thông thường." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của công dân Việt Nam", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp — hộ chiếu, thẻ căn cước, căn cước công dân hoặc giấy tờ có dán ảnh còn giá trị." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh nơi cư trú của công dân Việt Nam", required: false, note: "Dùng để chứng minh thẩm quyền đăng ký kết hôn. Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
        { id: "file_ban_dich_hop_phap_hoa", label: "Hợp pháp hóa lãnh sự giấy tờ do nước ngoài cấp", required: false, note: "Giấy tờ do cơ quan có thẩm quyền của nước ngoài cấp, công chứng hoặc xác nhận phải được hợp pháp hóa lãnh sự theo quy định, trừ trường hợp được miễn theo điều ước quốc tế mà Việt Nam là thành viên." },
      ],
    },

    "2.000748": {
      procedure: "Thủ tục thay đổi, cải chính, bổ sung thông tin hộ tịch, xác định lại dân tộc có yếu tố nước ngoài",
      code: "2.000748",
      intro:
        "Sửa hoặc bổ sung thông tin trên giấy tờ hộ tịch đã đăng ký. Giải quyết trong 01 ngày, lệ phí do Hội đồng nhân dân tỉnh quyết định. Quan trọng nhất là phải có GIẤY TỜ CHỨNG MINH nội dung đề nghị sửa — không có căn cứ thì cơ quan hộ tịch không giải quyết. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người có thông tin hộ tịch cần thay đổi",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên (theo giấy tờ hộ tịch hiện tại)", type: "text", required: true, placeholder: "Ghi đúng như đang ghi trên giấy tờ hộ tịch" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, hint: "Cung cấp số định danh thì cơ quan hộ tịch tự tra cứu, không phải nộp bản sao giấy tờ tùy thân." },
            { id: "noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Nội dung đề nghị thay đổi",
          fields: [
            { id: "loai_yeu_cau", label: "Loại yêu cầu", type: "select", required: true, placeholder: "Chọn loại yêu cầu", options: ["Thay đổi hộ tịch (họ, chữ đệm, tên; dân tộc)", "Cải chính hộ tịch (sửa thông tin sai sót khi đăng ký)", "Bổ sung thông tin hộ tịch (thêm thông tin còn thiếu)", "Xác định lại dân tộc"] },
            { id: "giay_to_ho_tich_lien_quan", label: "Giấy tờ hộ tịch cần sửa", type: "select", required: true, half: true, placeholder: "Chọn giấy tờ", options: ["Giấy khai sinh", "Giấy chứng nhận kết hôn", "Giấy tờ hộ tịch khác"] },
            { id: "so_giay_to_ho_tich", label: "Số và ngày cấp của giấy tờ hộ tịch", type: "text", required: false, half: true, placeholder: "Số ... , cấp ngày ... " },
            { id: "noi_dang_ky_truoc_day", label: "Nơi đã đăng ký hộ tịch trước đây", type: "text", required: true, half: true, placeholder: "UBND xã/phường ... hoặc Cơ quan đại diện Việt Nam tại ...", hint: "Nếu làm thủ tục ở nơi khác nơi đăng ký trước đây, cơ quan hộ tịch sẽ gửi thông báo về nơi cũ để ghi vào sổ — bạn không phải tự đi." },
            { id: "noi_dung_cu", label: "Nội dung đang ghi (cũ)", type: "text", required: true, half: true, placeholder: "Ghi đúng nguyên văn thông tin hiện tại" },
            { id: "noi_dung_moi", label: "Nội dung đề nghị ghi (mới)", type: "text", required: true, half: true, placeholder: "Ghi rõ nội dung muốn sửa thành" },
            { id: "ly_do_de_nghi", label: "Lý do đề nghị thay đổi, cải chính, bổ sung", type: "textarea", required: true, placeholder: "Trình bày lý do và nêu giấy tờ chứng minh kèm theo" },
            { id: "nguoi_lam_thu_tuc", label: "Người làm thủ tục", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Chính người có thông tin hộ tịch", "Người được ủy quyền", "Cha, mẹ hoặc người giám hộ (nếu người có thông tin chưa thành niên)"], hint: "Người được ủy quyền là ông, bà, cha, mẹ, con, vợ, chồng, anh, chị, em ruột thì văn bản ủy quyền KHÔNG phải chứng thực." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_thay_doi_ho_tich", label: "Tờ khai đăng ký thay đổi, cải chính, bổ sung thông tin hộ tịch, xác định lại dân tộc theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_giay_to_chung_minh", label: "Giấy tờ liên quan đến việc thay đổi, cải chính, bổ sung thông tin hộ tịch, xác định lại dân tộc", required: true, note: "01 bản chính. Đây là giấy tờ QUYẾT ĐỊNH hồ sơ có được giải quyết hay không — phải chứng minh được nội dung đề nghị sửa là có căn cứ." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền", required: false, note: "01 bản chính, có chứng thực. Chỉ nộp khi ủy quyền cho người khác làm thủ tục." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.004859": {
      procedure: "Thủ tục thay đổi, cải chính, bổ sung thông tin hộ tịch, xác định lại dân tộc",
      code: "1.004859",
      intro:
        "Sửa hoặc bổ sung thông tin trên giấy tờ hộ tịch đã đăng ký. Giải quyết trong 01 ngày, lệ phí do Hội đồng nhân dân tỉnh quyết định. Quyết định hồ sơ có được giải quyết hay không là GIẤY TỜ LÀM CĂN CỨ — phải chứng minh được nội dung đề nghị sửa. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người có thông tin hộ tịch cần thay đổi",
          fields: [
            { id: "ho_ten", label: "Họ, chữ đệm và tên (theo giấy tờ hộ tịch hiện tại)", type: "text", required: true, placeholder: "Ghi đúng như đang ghi trên giấy tờ hộ tịch" },
            { id: "ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, hint: "Cung cấp số định danh thì cơ quan hộ tịch tự tra cứu, không phải nộp bản sao giấy tờ tùy thân." },
            { id: "noi_cu_tru", label: "Nơi cư trú", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
          ],
        },
        {
          title: "Nội dung đề nghị thay đổi",
          fields: [
            { id: "loai_yeu_cau", label: "Loại yêu cầu", type: "select", required: true, placeholder: "Chọn loại yêu cầu", options: ["Thay đổi hộ tịch (họ, chữ đệm, tên; dân tộc)", "Cải chính hộ tịch (sửa thông tin sai sót khi đăng ký)", "Bổ sung thông tin hộ tịch (thêm thông tin còn thiếu)", "Xác định lại dân tộc"], hint: "Cải chính là sửa cái ghi SAI khi đăng ký; thay đổi là đổi sang nội dung khác theo nguyện vọng hợp pháp; bổ sung là thêm mục còn để trống. Riêng bổ sung thông tin hộ tịch nộp trước 15 giờ thì được trả kết quả trong ngày." },
            { id: "giay_to_ho_tich_lien_quan", label: "Giấy tờ hộ tịch cần sửa", type: "select", required: true, half: true, placeholder: "Chọn giấy tờ", options: ["Giấy khai sinh", "Giấy chứng nhận kết hôn", "Giấy tờ hộ tịch khác"] },
            { id: "so_giay_to_ho_tich", label: "Số và ngày cấp của giấy tờ hộ tịch", type: "text", required: false, half: true, placeholder: "Số ... , cấp ngày ... " },
            { id: "noi_dang_ky_truoc_day", label: "Nơi đã đăng ký hộ tịch trước đây", type: "text", required: true, half: true, placeholder: "UBND xã/phường ...", hint: "Nếu làm thủ tục ở nơi khác nơi đăng ký trước đây, cơ quan hộ tịch sẽ gửi thông báo về nơi cũ để ghi vào sổ — bạn không phải tự đi." },
            { id: "noi_dung_cu", label: "Nội dung đang ghi (cũ)", type: "text", required: true, half: true, placeholder: "Ghi đúng nguyên văn thông tin hiện tại" },
            { id: "noi_dung_moi", label: "Nội dung đề nghị ghi (mới)", type: "text", required: true, half: true, placeholder: "Ghi rõ nội dung muốn sửa thành" },
            { id: "ly_do_de_nghi", label: "Lý do đề nghị thay đổi, cải chính, bổ sung", type: "textarea", required: true, placeholder: "Trình bày lý do và nêu giấy tờ làm căn cứ kèm theo" },
            { id: "nguoi_lam_thu_tuc", label: "Người làm thủ tục", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Chính người có thông tin hộ tịch", "Người được ủy quyền", "Cha, mẹ hoặc người giám hộ (nếu người có thông tin chưa thành niên)"], hint: "Người được ủy quyền là ông, bà, cha, mẹ, con, vợ, chồng, anh, chị, em ruột thì văn bản ủy quyền KHÔNG phải chứng thực." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_thay_doi_ho_tich", label: "Tờ khai đăng ký thay đổi, cải chính, bổ sung thông tin hộ tịch, xác định lại dân tộc theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_giay_to_chung_minh", label: "Giấy tờ làm căn cứ thay đổi, cải chính, bổ sung thông tin hộ tịch", required: true, note: "01 bản chính. Đây là giấy tờ QUYẾT ĐỊNH hồ sơ có được giải quyết hay không — phải chứng minh được nội dung đề nghị sửa là có căn cứ." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền", required: false, note: "01 bản chính. Chỉ nộp khi ủy quyền cho người khác làm thủ tục." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "2.000756": {
      procedure: "Thủ tục đăng ký chấm dứt giám hộ có yếu tố nước ngoài",
      code: "2.000756",
      intro:
        "Đăng ký chấm dứt việc giám hộ đã đăng ký trước đó, giải quyết trong 02 ngày làm việc. Phải có giấy tờ làm căn cứ chấm dứt theo Bộ luật Dân sự — ví dụ người được giám hộ đã có năng lực hành vi dân sự đầy đủ, đã chết, hoặc được nhận làm con nuôi. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người giám hộ và người được giám hộ",
          fields: [
            { id: "nguoi_giam_ho_ho_ten", label: "Họ và tên người giám hộ", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ tùy thân" },
            { id: "nguoi_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_giam_ho_quoc_tich", label: "Quốc tịch của người giám hộ", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "nguoi_giam_ho_giay_to", label: "Số định danh cá nhân / số hộ chiếu của người giám hộ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "nguoi_giam_ho_cu_tru", label: "Nơi cư trú của người giám hộ", type: "text", required: true, half: true, placeholder: "Địa chỉ tại Việt Nam hoặc ở nước ngoài" },
            { id: "nguoi_duoc_giam_ho_ho_ten", label: "Họ và tên người được giám hộ", type: "text", required: true },
            { id: "nguoi_duoc_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người được giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_duoc_giam_ho_giay_to", label: "Số định danh cá nhân / số hộ chiếu của người được giám hộ", type: "text", required: false, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
          ],
        },
        {
          title: "Việc giám hộ và lý do chấm dứt",
          fields: [
            { id: "noi_dang_ky_giam_ho", label: "Nơi đã đăng ký giám hộ", type: "text", required: true, half: true, placeholder: "UBND xã/phường ... hoặc Cơ quan đại diện Việt Nam tại ..." },
            { id: "so_trich_luc_giam_ho", label: "Số Trích lục đăng ký giám hộ và ngày cấp", type: "text", required: false, half: true, placeholder: "Số ... , cấp ngày ..." },
            { id: "ly_do_cham_dut", label: "Căn cứ chấm dứt giám hộ theo Bộ luật Dân sự", type: "select", required: true, placeholder: "Chọn căn cứ", options: ["Người được giám hộ đã có năng lực hành vi dân sự đầy đủ", "Người được giám hộ chết", "Cha, mẹ của người được giám hộ là người chưa thành niên đã có đủ điều kiện để thực hiện quyền, nghĩa vụ của mình", "Người được giám hộ được nhận làm con nuôi"] },
            { id: "ngay_phat_sinh_can_cu", label: "Ngày phát sinh căn cứ chấm dứt", type: "date", required: false, half: true },
            { id: "nguoi_lam_thu_tuc", label: "Người làm thủ tục", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Người giám hộ", "Người được giám hộ", "Cha, mẹ của người được giám hộ", "Người được ủy quyền"], hint: "Người được ủy quyền là ông, bà, cha, mẹ, con, vợ, chồng, anh, chị, em ruột thì văn bản ủy quyền KHÔNG phải chứng thực." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Trích lục điện tử trong tối đa 01 ngày." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_cham_dut_giam_ho", label: "Tờ khai đăng ký chấm dứt giám hộ theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_giay_to_chung_minh", label: "Giấy tờ làm căn cứ chấm dứt giám hộ theo quy định của Bộ luật Dân sự", required: true, note: "01 bản chính. Đây là giấy tờ QUYẾT ĐỊNH hồ sơ có được giải quyết hay không." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền", required: false, note: "01 bản chính, có chứng thực. Chỉ nộp khi ủy quyền cho người khác làm thủ tục." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
        { id: "file_ban_dich_hop_phap_hoa", label: "Hợp pháp hóa lãnh sự giấy tờ do nước ngoài cấp", required: false, note: "Giấy tờ do cơ quan có thẩm quyền của nước ngoài cấp, công chứng hoặc xác nhận phải được hợp pháp hóa lãnh sự theo quy định, trừ trường hợp được miễn theo điều ước quốc tế mà Việt Nam là thành viên." },
      ],
    },

    "1.004837": {
      procedure: "Thủ tục đăng ký giám hộ",
      code: "1.004837",
      intro:
        "Miễn lệ phí, giải quyết trong 03 ngày làm việc. Có hai loại giám hộ với bộ giấy tờ khác nhau: GIÁM HỘ ĐƯƠNG NHIÊN (theo quan hệ nhân thân do Bộ luật Dân sự quy định) và GIÁM HỘ CỬ (do gia đình, cơ quan cử). Khi đến nhận Trích lục, phải mang bản chính các giấy tờ đã nộp để đối chiếu. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người giám hộ và người được giám hộ",
          fields: [
            { id: "nguoi_giam_ho_ho_ten", label: "Họ, chữ đệm và tên người giám hộ", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "nguoi_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_giam_ho_giay_to", label: "Số định danh cá nhân của người giám hộ", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "nguoi_giam_ho_cu_tru", label: "Nơi cư trú của người giám hộ", type: "text", required: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_duoc_giam_ho_ho_ten", label: "Họ, chữ đệm và tên người được giám hộ", type: "text", required: true },
            { id: "nguoi_duoc_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người được giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_duoc_giam_ho_giay_to", label: "Số định danh cá nhân của người được giám hộ", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "quan_he_voi_nguoi_duoc_giam_ho", label: "Quan hệ giữa người giám hộ và người được giám hộ", type: "text", required: true, half: true, placeholder: "Ông, bà, anh, chị, em ruột, cô, dì, chú, bác..." },
          ],
        },
        {
          title: "Loại giám hộ và hồ sơ",
          fields: [
            { id: "loai_giam_ho", label: "Loại giám hộ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn loại giám hộ", options: ["Giám hộ đương nhiên (theo quan hệ nhân thân quy định tại Bộ luật Dân sự)", "Giám hộ cử (do gia đình, cơ quan, tổ chức cử người giám hộ)"] },
            { id: "ly_do_giam_ho", label: "Lý do cần giám hộ", type: "select", required: true, half: true, placeholder: "Chọn lý do", options: ["Người được giám hộ là người chưa thành niên không còn cha, mẹ", "Người chưa thành niên có cha, mẹ nhưng cha, mẹ đều mất năng lực hành vi dân sự hoặc không đủ điều kiện chăm sóc, giáo dục", "Người mất năng lực hành vi dân sự", "Người có khó khăn trong nhận thức, làm chủ hành vi"] },
            { id: "nhieu_nguoi_du_dieu_kien", label: "Có nhiều người cùng đủ điều kiện làm giám hộ đương nhiên không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đã thỏa thuận cử một người"] },
            { id: "nguoi_lam_thu_tuc", label: "Người làm thủ tục", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Chính người giám hộ", "Người được ủy quyền", "Đại diện gia đình, cơ quan, tổ chức cử giám hộ"], hint: "Người được ủy quyền là ông, bà, cha, mẹ, con, vợ, chồng, anh, chị, em ruột thì văn bản ủy quyền KHÔNG phải chứng thực." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Trích lục điện tử trong tối đa 01 ngày." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_giam_ho", label: "Tờ khai đăng ký giám hộ theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_chung_minh_giam_ho_duong_nhien", label: "Giấy tờ chứng minh điều kiện giám hộ đương nhiên theo quy định của Bộ luật Dân sự", required: false, note: "01 bản chính. CHỈ áp dụng với giám hộ đương nhiên — ví dụ giấy khai sinh, giấy tờ chứng minh quan hệ nhân thân, giấy chứng tử của cha mẹ, quyết định của Tòa án về năng lực hành vi dân sự." },
        { id: "file_thoa_thuan_cu_giam_ho_duong_nhien", label: "Văn bản thỏa thuận về việc cử một người làm giám hộ đương nhiên", required: false, note: "01 bản chính. Chỉ nộp khi có NHIỀU NGƯỜI cùng đủ điều kiện làm giám hộ đương nhiên — những người này phải thỏa thuận chọn ra một người." },
        { id: "file_van_ban_cu_nguoi_giam_ho", label: "Văn bản cử người giám hộ theo quy định của Bộ luật Dân sự", required: false, note: "01 bản chính. CHỈ áp dụng với trường hợp đăng ký giám hộ cử." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền", required: false, note: "01 bản chính. Chỉ nộp khi ủy quyền cho người khác làm thủ tục." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.001669": {
      procedure: "Thủ tục đăng ký giám hộ có yếu tố nước ngoài",
      code: "1.001669",
      intro:
        "Giải quyết trong 05 ngày. Có hai loại với bộ giấy tờ khác nhau: GIÁM HỘ ĐƯƠNG NHIÊN (theo quan hệ nhân thân) và GIÁM HỘ CỬ (do gia đình, cơ quan cử). Giấy tờ do nước ngoài cấp phải được hợp pháp hóa lãnh sự, trừ trường hợp được miễn theo điều ước quốc tế. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người giám hộ và người được giám hộ",
          fields: [
            { id: "nguoi_giam_ho_ho_ten", label: "Họ và tên người giám hộ", type: "text", required: true, placeholder: "Ghi đúng như trên giấy tờ tùy thân" },
            { id: "nguoi_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_giam_ho_quoc_tich", label: "Quốc tịch của người giám hộ", type: "text", required: true, half: true, placeholder: "Việt Nam hoặc tên nước" },
            { id: "nguoi_giam_ho_giay_to", label: "Số định danh cá nhân / số hộ chiếu của người giám hộ", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "nguoi_giam_ho_cu_tru", label: "Nơi cư trú của người giám hộ", type: "text", required: true, half: true, placeholder: "Địa chỉ tại Việt Nam hoặc ở nước ngoài" },
            { id: "nguoi_duoc_giam_ho_ho_ten", label: "Họ và tên người được giám hộ", type: "text", required: true },
            { id: "nguoi_duoc_giam_ho_ngay_sinh", label: "Ngày, tháng, năm sinh của người được giám hộ", type: "date", required: true, half: true },
            { id: "nguoi_duoc_giam_ho_giay_to", label: "Số định danh cá nhân / số hộ chiếu của người được giám hộ", type: "text", required: false, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "quan_he_voi_nguoi_duoc_giam_ho", label: "Quan hệ giữa người giám hộ và người được giám hộ", type: "text", required: true, half: true, placeholder: "Ông, bà, anh, chị, em ruột, cô, dì, chú, bác..." },
          ],
        },
        {
          title: "Loại giám hộ và hồ sơ",
          fields: [
            { id: "loai_giam_ho", label: "Loại giám hộ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn loại giám hộ", options: ["Giám hộ đương nhiên (theo quan hệ nhân thân quy định tại Bộ luật Dân sự)", "Giám hộ cử (do gia đình, cơ quan, tổ chức cử người giám hộ)"] },
            { id: "ly_do_giam_ho", label: "Lý do cần giám hộ", type: "select", required: true, half: true, placeholder: "Chọn lý do", options: ["Người được giám hộ là người chưa thành niên không còn cha, mẹ", "Người chưa thành niên có cha, mẹ nhưng cha, mẹ đều mất năng lực hành vi dân sự hoặc không đủ điều kiện chăm sóc, giáo dục", "Người mất năng lực hành vi dân sự", "Người có khó khăn trong nhận thức, làm chủ hành vi"] },
            { id: "nhieu_nguoi_du_dieu_kien", label: "Có nhiều người cùng đủ điều kiện làm giám hộ đương nhiên không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đã thỏa thuận cử một người"] },
            { id: "nguoi_lam_thu_tuc", label: "Người làm thủ tục", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Chính người giám hộ", "Người được ủy quyền", "Đại diện gia đình, cơ quan, tổ chức cử giám hộ"], hint: "Người được ủy quyền là ông, bà, cha, mẹ, con, vợ, chồng, anh, chị, em ruột thì văn bản ủy quyền KHÔNG phải chứng thực." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Trích lục điện tử trong tối đa 01 ngày." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_giam_ho", label: "Tờ khai đăng ký giám hộ theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_chung_minh_giam_ho_duong_nhien", label: "Giấy tờ chứng minh điều kiện giám hộ đương nhiên theo quy định của Bộ luật Dân sự", required: false, note: "01 bản chính. CHỈ áp dụng với giám hộ đương nhiên — ví dụ giấy khai sinh, giấy tờ chứng minh quan hệ nhân thân, giấy chứng tử của cha mẹ, quyết định của Tòa án về năng lực hành vi dân sự." },
        { id: "file_thoa_thuan_cu_giam_ho_duong_nhien", label: "Văn bản thỏa thuận về việc cử một người làm giám hộ đương nhiên", required: false, note: "01 bản chính. Chỉ nộp khi có NHIỀU NGƯỜI cùng đủ điều kiện làm giám hộ đương nhiên — những người này phải thỏa thuận chọn ra một người." },
        { id: "file_van_ban_cu_nguoi_giam_ho", label: "Văn bản cử người giám hộ theo quy định của Bộ luật Dân sự", required: false, note: "01 bản chính. CHỈ áp dụng với trường hợp đăng ký giám hộ cử." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền", required: false, note: "01 bản chính, có chứng thực. Chỉ nộp khi ủy quyền cho người khác làm thủ tục." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
        { id: "file_ban_dich_hop_phap_hoa", label: "Hợp pháp hóa lãnh sự giấy tờ do nước ngoài cấp", required: false, note: "Giấy tờ do cơ quan có thẩm quyền của nước ngoài cấp, công chứng hoặc xác nhận phải được hợp pháp hóa lãnh sự theo quy định, trừ trường hợp được miễn theo điều ước quốc tế mà Việt Nam là thành viên." },
      ],
    },

    "1.001022": {
      procedure: "Thủ tục đăng ký nhận cha, mẹ, con",
      code: "1.001022",
      intro:
        "Đăng ký riêng việc nhận cha, mẹ, con — muốn làm cùng lúc với đăng ký khai sinh thì dùng thủ tục 1.000689. Giải quyết trong 03 ngày. Điều kiện tiên quyết: việc nhận cha, mẹ, con phải đúng và KHÔNG CÓ TRANH CHẤP. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Các bên trong quan hệ cha, mẹ, con",
          fields: [
            { id: "quan_he_nhan", label: "Quan hệ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn quan hệ", options: ["Cha nhận con", "Mẹ nhận con", "Con nhận cha", "Con nhận mẹ"] },
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người nhận", type: "text", required: true, half: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh của người nhận", type: "date", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân của người nhận", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "nguoi_nhan_noi_cu_tru", label: "Nơi cư trú của người nhận", type: "text", required: true, half: true, placeholder: "Số nhà, đường, xã/phường, tỉnh/thành phố" },
            { id: "nguoi_duoc_nhan_ho_ten", label: "Họ, chữ đệm và tên người được nhận", type: "text", required: true, half: true },
            { id: "nguoi_duoc_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh của người được nhận", type: "date", required: true, half: true },
            { id: "nguoi_duoc_nhan_so_dinh_danh", label: "Số định danh cá nhân của người được nhận", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "nguoi_duoc_nhan_noi_cu_tru", label: "Nơi cư trú của người được nhận", type: "text", required: false, half: true },
          ],
        },
        {
          title: "Chứng cứ và hồ sơ",
          fields: [
            { id: "loai_chung_cu", label: "Chứng cứ chứng minh quan hệ cha, mẹ, con", type: "select", required: true, placeholder: "Chọn loại chứng cứ", options: ["Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con (kết quả giám định ADN)", "Văn bản cam đoan của các bên, có ít nhất hai người làm chứng"], hint: "Chỉ dùng văn bản cam đoan khi không có văn bản của cơ quan y tế, giám định. Cam đoan không đúng sự thật thì cơ quan hộ tịch từ chối giải quyết hoặc hủy bỏ kết quả đã đăng ký." },
            { id: "nguoi_lam_chung", label: "Hai người làm chứng (nếu dùng văn bản cam đoan)", type: "textarea", required: false, placeholder: "Mỗi người một dòng: họ tên — số định danh — nơi cư trú — quan hệ với các bên", hint: "Bắt buộc có ít nhất hai người làm chứng khi không có chứng cứ y tế, giám định." },
            { id: "co_tranh_chap", label: "Việc nhận cha, mẹ, con có tranh chấp không?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không có tranh chấp", "Có tranh chấp"], hint: "Có tranh chấp thì cơ quan hộ tịch KHÔNG giải quyết — việc xác định cha, mẹ, con khi có tranh chấp thuộc thẩm quyền của Tòa án." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Trích lục điện tử trong tối đa 01 ngày." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_nhan_cha_me_con", label: "Tờ khai đăng ký nhận cha, mẹ, con theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_chung_cu_quan_he", label: "Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con", required: false, note: "01 bản chính. Chứng cứ chính chứng minh quan hệ cha, mẹ, con, ví dụ kết quả giám định ADN." },
        { id: "file_cam_doan_quan_he", label: "Văn bản cam đoan của các bên nhận cha, mẹ, con, có ít nhất hai người làm chứng", required: false, note: "01 bản chính. Chỉ nộp khi không có văn bản của cơ quan y tế, cơ quan giám định." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.000080": {
      procedure: "Thủ tục đăng ký nhận cha, mẹ, con có yếu tố nước ngoài tại khu vực biên giới",
      code: "1.000080",
      intro:
        "Áp dụng khi hai bên đều thường trú ở khu vực biên giới. Giải quyết trong 07 ngày — lâu hơn thủ tục trong nước vì phải niêm yết việc nhận cha, mẹ, con tại trụ sở Ủy ban nhân dân cấp xã. Điều kiện: việc nhận cha, mẹ, con phải đúng và không có tranh chấp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Các bên trong quan hệ cha, mẹ, con",
          fields: [
            { id: "quan_he_nhan", label: "Quan hệ đề nghị đăng ký", type: "select", required: true, placeholder: "Chọn quan hệ", options: ["Cha nhận con", "Mẹ nhận con", "Con nhận cha", "Con nhận mẹ"] },
            { id: "ben_nuoc_lang_gieng", label: "Ai là công dân nước láng giềng?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Người nhận là công dân nước láng giềng", "Người được nhận là công dân nước láng giềng"] },
            { id: "nguoi_nhan_ho_ten", label: "Họ và tên người nhận", type: "text", required: true, half: true },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh của người nhận", type: "date", required: true, half: true },
            { id: "nguoi_nhan_giay_to", label: "Số định danh cá nhân / số giấy tờ nhân thân của người nhận", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam" },
            { id: "nguoi_duoc_nhan_ho_ten", label: "Họ và tên người được nhận", type: "text", required: true, half: true },
            { id: "nguoi_duoc_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh của người được nhận", type: "date", required: true, half: true },
            { id: "nguoi_duoc_nhan_giay_to", label: "Số định danh cá nhân / số giấy tờ nhân thân của người được nhận", type: "text", required: false, half: true, placeholder: "Bỏ trống nếu là trẻ nhỏ chưa có giấy tờ" },
            { id: "xa_bien_gioi_viet_nam", label: "Xã/phường biên giới nơi công dân Việt Nam thường trú", type: "text", required: true, half: true, placeholder: "Xã/phường, tỉnh/thành phố", hint: "Đây là căn cứ xác định Ủy ban nhân dân cấp xã có thẩm quyền và là nơi niêm yết việc nhận cha, mẹ, con." },
            { id: "noi_thuong_tru_lang_gieng", label: "Nơi thường trú ở khu vực biên giới của công dân nước láng giềng", type: "text", required: true, half: true, placeholder: "Bản/xã, huyện, tỉnh và tên nước láng giềng" },
          ],
        },
        {
          title: "Chứng cứ và hồ sơ",
          fields: [
            { id: "loai_chung_cu", label: "Chứng cứ chứng minh quan hệ cha, mẹ, con", type: "select", required: true, placeholder: "Chọn loại chứng cứ", options: ["Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con (kết quả giám định ADN)", "Văn bản cam đoan của các bên, có ít nhất hai người làm chứng"], hint: "Chỉ dùng văn bản cam đoan khi không có văn bản của cơ quan y tế, giám định. Cam đoan không đúng sự thật thì kết quả đăng ký bị hủy bỏ." },
            { id: "nguoi_lam_chung", label: "Hai người làm chứng (nếu dùng văn bản cam đoan)", type: "textarea", required: false, placeholder: "Mỗi người một dòng: họ tên — số giấy tờ nhân thân — nơi cư trú — quan hệ với các bên", hint: "Bắt buộc có ít nhất hai người làm chứng khi không có chứng cứ y tế, giám định." },
            { id: "co_tranh_chap", label: "Việc nhận cha, mẹ, con có tranh chấp không?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không có tranh chấp", "Có tranh chấp"], hint: "Có tranh chấp thì cơ quan hộ tịch KHÔNG giải quyết — việc xác định cha, mẹ, con khi có tranh chấp thuộc thẩm quyền của Tòa án." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận Phiếu hẹn và biểu mẫu điện tử", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì phải kiểm tra và xác nhận biểu mẫu Trích lục điện tử trong tối đa 01 ngày." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Trung tâm Phục vụ hành chính công", "Qua dịch vụ bưu chính"] },
            { id: "so_ban_sao", label: "Số bản sao Trích lục đề nghị cấp", type: "number", min: 0, required: false, half: true, placeholder: "Ví dụ: 2", inputmode: "numeric" },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_nhan_cha_me_con", label: "Tờ khai đăng ký nhận cha, mẹ, con theo mẫu", required: false, note: "01 bản chính. Bắt buộc khi nộp trực tiếp hoặc qua bưu chính; nộp trực tuyến thì khai theo mẫu hộ tịch điện tử tương tác trên Cổng dịch vụ công." },
        { id: "file_chung_cu_quan_he", label: "Văn bản của cơ quan y tế, cơ quan giám định hoặc cơ quan khác có thẩm quyền xác nhận quan hệ cha con, mẹ con", required: false, note: "01 bản chính. Chứng cứ chính chứng minh quan hệ cha, mẹ, con, ví dụ kết quả giám định ADN." },
        { id: "file_cam_doan_quan_he", label: "Văn bản cam đoan của các bên nhận cha, mẹ, con, có ít nhất hai người làm chứng", required: false, note: "01 bản chính. Chỉ nộp khi không có văn bản của cơ quan y tế, cơ quan giám định." },
        { id: "file_giay_to_lang_gieng", label: "Giấy tờ chứng minh nhân thân và nơi thường trú ở khu vực biên giới của công dân nước láng giềng", required: true, note: "01 bản sao. Đây là căn cứ để áp dụng thủ tục dành cho khu vực biên giới — thiếu giấy này thì hồ sơ phải chuyển sang thủ tục đăng ký nhận cha, mẹ, con có yếu tố nước ngoài thông thường." },
        { id: "file_giay_to_tuy_than", label: "Giấy tờ tùy thân của công dân Việt Nam", required: false, note: "Chỉ XUẤT TRÌNH khi làm thủ tục trực tiếp, không phải nộp." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi cơ quan đăng ký hộ tịch không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "2.001263": {
      procedure: "Đăng ký việc nuôi con nuôi trong nước",
      code: "2.001263",
      intro:
        "Lệ phí 400.000 đồng/trường hợp — miễn nếu cha dượng, mẹ kế nhận con riêng; cô, cậu, dì, chú, bác ruột nhận cháu; nhận trẻ khuyết tật, nhiễm HIV/AIDS, mắc bệnh hiểm nghèo; người có công với cách mạng. Tổng thời gian khoảng 30 ngày. Không phải nộp Phiếu lý lịch tư pháp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người nhận con nuôi",
          fields: [
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người nhận con nuôi", type: "text", required: true, placeholder: "Ghi có dấu, đúng như trên căn cước" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}", hint: "Cơ quan tra cứu Cơ sở dữ liệu quốc gia về dân cư thay cho hộ chiếu, thẻ căn cước — bạn không phải nộp bản sao." },
            { id: "tinh_trang_hon_nhan", label: "Tình trạng hôn nhân của người nhận con nuôi", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Cặp vợ chồng cùng nhận con nuôi", "Người độc thân nhận con nuôi"] },
            { id: "noi_thuong_tru_nguoi_nhan", label: "Nơi thường trú của người nhận con nuôi", type: "text", required: true, half: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "noi_o_hien_tai", label: "Nơi ở hiện tại (nếu khác nơi thường trú)", type: "text", required: false, half: true, hint: "Nếu khác nơi thường trú, UBND cấp xã nơi thường trú sẽ đề nghị UBND nơi ở hiện tại xác minh hoàn cảnh gia đình, chỗ ở, điều kiện kinh tế — thêm khoảng 05 ngày làm việc." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì thông báo bổ sung hồ sơ được gửi trong 08 giờ làm việc qua tài khoản Cổng Dịch vụ công, VNeID, tin nhắn hoặc email này." },
          ],
        },
        {
          title: "Người được nhận làm con nuôi",
          fields: [
            { id: "con_nuoi_ho_ten", label: "Họ, chữ đệm và tên người được nhận làm con nuôi", type: "text", required: true },
            { id: "con_nuoi_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true, hint: "Phải dưới 16 tuổi; riêng trường hợp cha dượng, mẹ kế, cô, cậu, dì, chú, bác ruột nhận làm con nuôi thì đến dưới 18 tuổi." },
            { id: "con_nuoi_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "hoan_canh_tre_em", label: "Hoàn cảnh của trẻ em", type: "select", required: true, placeholder: "Chọn hoàn cảnh", options: ["Trẻ em bị bỏ rơi", "Trẻ em mồ côi cả cha và mẹ", "Trẻ em không nơi nương tựa", "Trẻ em có cha mẹ đẻ nhưng không có khả năng nuôi dưỡng", "Con riêng của vợ hoặc chồng", "Cháu ruột (do cô, cậu, dì, chú, bác ruột nhận nuôi)", "Trẻ em đang sống ở cơ sở nuôi dưỡng"], hint: "Quyết định giấy tờ chứng minh hoàn cảnh phải nộp ở phần hồ sơ bên dưới." },
            { id: "quan_he_voi_nguoi_nhan", label: "Quan hệ giữa người nhận và người được nhận", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Không có quan hệ họ hàng", "Cha dượng nhận con riêng của vợ", "Mẹ kế nhận con riêng của chồng", "Cô, cậu, dì, chú, bác ruột nhận cháu"], hint: "Ba trường hợp sau được MIỄN lệ phí, miễn giấy khám sức khỏe và miễn văn bản xác nhận hoàn cảnh gia đình; cũng không áp dụng điều kiện hơn con nuôi 20 tuổi trở lên." },
            { id: "dien_mien_le_phi", label: "Thuộc diện được miễn lệ phí?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Không được miễn — nộp 400.000 đồng", "Cha dượng, mẹ kế nhận con riêng", "Cô, cậu, dì, chú, bác ruột nhận cháu", "Nhận trẻ khuyết tật, nhiễm HIV/AIDS hoặc mắc bệnh hiểm nghèo", "Người có công với cách mạng nhận con nuôi"] },
            { id: "da_dang_ky_nhu_cau", label: "Đã đăng ký nhu cầu nhận con nuôi với Sở Tư pháp chưa?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Đã có sẵn trẻ em để nhận làm con nuôi", "Chưa tìm được trẻ em — đã đăng ký nhu cầu với Sở Tư pháp", "Chưa tìm được trẻ em và chưa đăng ký nhu cầu"], hint: "Người có nguyện vọng nhưng chưa tìm được trẻ em thì đăng ký nhu cầu với Sở Tư pháp nơi thường trú để được giới thiệu." },
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi nộp hồ sơ", type: "text", required: true, half: true, placeholder: "Xã/phường ..., tỉnh/thành phố ...", hint: "Nộp không đúng nơi có thẩm quyền thì UBND nơi tiếp nhận vẫn có trách nhiệm hỗ trợ chuyển hồ sơ trực tuyến đến đúng nơi." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến (Cổng Dịch vụ công quốc gia hoặc VNeID)", "Trực tiếp tại Ủy ban nhân dân cấp xã", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_xin_nhan_con_nuoi", label: "Đơn xin nhận con nuôi", required: true, template: "mau-don/_shared/Don-xin-nhan-con-nuoi.doc", note: "01 bản chính, theo mẫu ban hành kèm Thông tư 10/2020/TT-BTP (sửa đổi bởi Thông tư 07/2023/TT-BTP)." },
        { id: "file_giay_kham_suc_khoe_nguoi_nhan", label: "Giấy khám sức khỏe của người nhận con nuôi", required: false, note: "01 bản chính, cấp chưa quá 06 tháng. MIỄN với cha dượng, mẹ kế nhận con riêng và cô, dì, chú, bác ruột nhận cháu." },
        { id: "file_xac_nhan_hoan_canh", label: "Văn bản xác nhận hoàn cảnh gia đình, tình trạng chỗ ở, điều kiện kinh tế", required: false, template: "mau-don/_shared/Van-ban-xac-nhan-hoan-canh-gia-dinh-tinh-trang-cho-o-dieu.doc", note: "01 bản chính, do UBND cấp xã nơi người nhận con nuôi thường trú cấp, có giá trị nếu cấp chưa quá 06 tháng. MIỄN với cha dượng, mẹ kế nhận con riêng và cô, cậu, dì, chú, bác ruột nhận cháu." },
        { id: "file_don_dang_ky_nhu_cau", label: "Đơn đăng ký nhu cầu nhận trẻ em làm con nuôi", required: false, note: "01 bản chính. Chỉ áp dụng với người có nguyện vọng và đủ điều kiện nhưng CHƯA tìm được trẻ em để nhận làm con nuôi — nộp cho Sở Tư pháp nơi thường trú." },
        { id: "file_giay_khai_sinh_con_nuoi", label: "Giấy khai sinh của người được nhận làm con nuôi", required: true, note: "01 bản chính." },
        { id: "file_giay_kham_suc_khoe_con_nuoi", label: "Giấy khám sức khỏe của người được nhận làm con nuôi", required: true, note: "01 bản chính, do bệnh viện đa khoa, phòng khám đa khoa hoặc trung tâm y tế khu vực cấp." },
        { id: "file_anh_con_nuoi", label: "02 ảnh toàn thân, nhìn thẳng của người được nhận làm con nuôi", required: true, note: "Chụp không quá 06 tháng. Lưu ý là ảnh TOÀN THÂN, không phải ảnh thẻ như các thủ tục khác." },
        { id: "file_chung_minh_hoan_canh_tre_em", label: "Giấy tờ chứng minh hoàn cảnh của trẻ em", required: false, note: "01 bản chính, tùy hoàn cảnh: biên bản trẻ bị bỏ rơi, giấy chứng tử của cha mẹ, hoặc quyết định của Tòa án." },
        { id: "file_quyet_dinh_tiep_nhan", label: "Quyết định tiếp nhận đối với trẻ em ở cơ sở nuôi dưỡng", required: false, note: "01 bản chính. Chỉ áp dụng với trẻ em đang sống ở cơ sở nuôi dưỡng." },
      ],
    },

    "2.001255": {
      procedure: "Đăng ký lại việc nuôi con nuôi trong nước",
      code: "2.001255",
      intro:
        "Dùng khi Sổ đăng ký nuôi con nuôi và bản chính Giấy chứng nhận bị mất hoặc hư hỏng. Điều kiện: cha, mẹ nuôi và con nuôi đều còn sống. Miễn phí, giải quyết trong 05 ngày làm việc. Tờ khai phải có cam đoan và chữ ký của ít nhất hai người làm chứng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Cha, mẹ nuôi và con nuôi",
          fields: [
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên cha, mẹ nuôi", type: "text", required: true, placeholder: "Ghi cả hai người nếu là cặp vợ chồng" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh của cha, mẹ nuôi", type: "date", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân của cha, mẹ nuôi", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "noi_thuong_tru_nguoi_nhan", label: "Nơi thường trú của cha, mẹ nuôi", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "con_nuoi_ho_ten", label: "Họ, chữ đệm và tên con nuôi", type: "text", required: true },
            { id: "con_nuoi_ngay_sinh", label: "Ngày, tháng, năm sinh của con nuôi", type: "date", required: true, half: true },
            { id: "con_nuoi_so_dinh_danh", label: "Số định danh cá nhân của con nuôi", type: "text", required: false, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12 },
            { id: "ca_hai_con_song", label: "Cha, mẹ nuôi và con nuôi đều còn sống?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Đều còn sống", "Có người đã mất"], hint: "Đây là ĐIỀU KIỆN BẮT BUỘC — nếu một trong hai bên đã mất thì không được đăng ký lại việc nuôi con nuôi." },
          ],
        },
        {
          title: "Việc nuôi con nuôi trước đây và lý do đăng ký lại",
          fields: [
            { id: "noi_dang_ky_truoc_day", label: "Nơi đã đăng ký việc nuôi con nuôi trước đây", type: "text", required: true, half: true, placeholder: "UBND xã/phường ..., tỉnh/thành phố ..." },
            { id: "nam_dang_ky_truoc_day", label: "Năm đăng ký việc nuôi con nuôi trước đây", type: "text", required: false, half: true, placeholder: "Ví dụ: 2005" },
            { id: "ly_do_dang_ky_lai", label: "Lý do đăng ký lại", type: "select", required: true, half: true, placeholder: "Chọn lý do", options: ["Sổ đăng ký nuôi con nuôi và bản chính giấy tờ bị mất", "Sổ đăng ký nuôi con nuôi và bản chính giấy tờ bị hư hỏng không sử dụng được"], hint: "Chỉ hai trường hợp này mới được đăng ký lại." },
            { id: "ubnd_cap_xa", label: "Ủy ban nhân dân cấp xã nơi nộp hồ sơ", type: "text", required: true, half: true, placeholder: "Xã/phường ..., tỉnh/thành phố ...", hint: "Nộp không đúng nơi có thẩm quyền thì UBND nơi tiếp nhận vẫn có trách nhiệm hỗ trợ chuyển hồ sơ trực tuyến đến đúng nơi." },
            { id: "nguoi_lam_chung", label: "Hai người làm chứng ký vào Tờ khai", type: "textarea", required: true, placeholder: "Mỗi người một dòng: họ tên — số định danh — nơi cư trú — quan hệ với các bên", hint: "BẮT BUỘC ít nhất hai người làm chứng ký vào Tờ khai — thiếu là hồ sơ không hợp lệ." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email nhận bản điện tử Giấy chứng nhận", type: "email", required: false, half: true, placeholder: "Nếu có" },
            { id: "hinh_thuc_nhan_ket_qua", label: "Hình thức nhận bản chính Giấy chứng nhận", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Ủy ban nhân dân cấp xã", "Qua hệ thống bưu chính"] },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến trên môi trường điện tử", "Trực tiếp tại Ủy ban nhân dân cấp xã", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_to_khai_dang_ky_lai", label: "Tờ khai đăng ký lại việc nuôi con nuôi", required: true, note: "01 bản chính, theo mẫu ban hành kèm Thông tư 10/2020/TT-BTP (sửa đổi bởi Thông tư 07/2023/TT-BTP). Đây là giấy tờ duy nhất của hồ sơ." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú của cha mẹ nuôi và con nuôi", required: false, note: "Chỉ nộp khi cơ quan không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

    "1.004878": {
      procedure: "Giải quyết việc nuôi con nuôi có yếu tố nước ngoài đối với trường hợp cha dượng, mẹ kế nhận con riêng của vợ hoặc chồng; cô, cậu, dì, chú, bác ruột nhận cháu làm con nuôi",
      code: "1.004878",
      intro:
        "Do người nhận con nuôi đang thường trú ở nước ngoài nộp cho Cục Hành chính tư pháp, trực tiếp hoặc qua bưu chính. Lệ phí 4.500.000 đồng/trường hợp, nộp sau khi Cục cấp mã số hồ sơ. Hầu hết giấy tờ phải nộp 02 BẢN CHÍNH và chỉ có giá trị nếu cấp chưa quá 12 tháng. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người nhận con nuôi (đang thường trú ở nước ngoài)",
          fields: [
            { id: "nguoi_nhan_ho_ten", label: "Họ và tên người nhận con nuôi", type: "text", required: true, placeholder: "Ghi đúng như trên hộ chiếu" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nguoi_nhan_quoc_tich", label: "Quốc tịch", type: "text", required: true, half: true, placeholder: "Tên nước" },
            { id: "nguoi_nhan_so_ho_chieu", label: "Số hộ chiếu hoặc giấy tờ có giá trị thay thế", type: "text", required: true, half: true },
            { id: "nuoc_thuong_tru", label: "Nước nơi người nhận con nuôi thường trú", type: "text", required: true, half: true, placeholder: "Tên nước", hint: "Quyết định quy trình: nước là thành viên Công ước La Hay thì Cục phải trao đổi với Cơ quan Trung ương về nuôi con nuôi của nước đó trước khi trình UBND cấp tỉnh." },
            { id: "thanh_vien_cong_uoc_lahay", label: "Nước thường trú có phải thành viên Công ước La Hay về nuôi con nuôi?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Là thành viên Công ước La Hay", "Không phải thành viên Công ước La Hay", "Không rõ"] },
            { id: "tinh_trang_hon_nhan", label: "Tình trạng hôn nhân của người nhận con nuôi", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Cặp vợ chồng cùng nhận con nuôi", "Người độc thân nhận con nuôi"] },
            { id: "email", label: "Email liên hệ", type: "email", required: true, half: true },
            { id: "nguoi_duoc_uy_quyen_nop", label: "Người được ủy quyền nộp hồ sơ tại Việt Nam (nếu có)", type: "text", required: false, placeholder: "Họ tên và địa chỉ người đang cư trú tại Việt Nam", hint: "Nếu ủy quyền thì phải có văn bản ủy quyền; văn bản do cơ quan nước ngoài lập phải được dịch ra tiếng Việt và hợp pháp hóa lãnh sự." },
          ],
        },
        {
          title: "Trẻ em được nhận làm con nuôi và quan hệ",
          fields: [
            { id: "quan_he_voi_nguoi_nhan", label: "Quan hệ giữa người nhận và trẻ em", type: "select", required: true, placeholder: "Chọn quan hệ", options: ["Cha dượng nhận con riêng của vợ", "Mẹ kế nhận con riêng của chồng", "Cô, cậu, dì, chú, bác ruột nhận cháu"], hint: "Chỉ ba quan hệ này thuộc thủ tục xin đích danh — phải nộp giấy tờ chứng minh quan hệ. Trường hợp khác dùng thủ tục nuôi con nuôi nước ngoài thông thường." },
            { id: "con_nuoi_ho_ten", label: "Họ, chữ đệm và tên trẻ em được nhận làm con nuôi", type: "text", required: true },
            { id: "con_nuoi_ngay_sinh", label: "Ngày, tháng, năm sinh của trẻ em", type: "date", required: true, half: true, hint: "Phải dưới 18 tuổi." },
            { id: "con_nuoi_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "con_nuoi_noi_thuong_tru", label: "Nơi thường trú của trẻ em tại Việt Nam", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố" },
            { id: "hoan_canh_tre_em", label: "Hoàn cảnh của trẻ em", type: "select", required: false, half: true, placeholder: "Chọn nếu thuộc trường hợp", options: ["Còn cha, mẹ đẻ", "Mồ côi cả cha và mẹ", "Cha đẻ, mẹ đẻ mất tích theo quyết định của Tòa án", "Cha đẻ, mẹ đẻ mất năng lực hành vi dân sự theo quyết định của Tòa án"] },
            { id: "la_anh_chi_em_con_nuoi_truoc", label: "Trẻ em có phải anh, chị, em ruột của con nuôi trước đó không?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Không", "Có — đã từng nhận con nuôi tại Việt Nam"] },
            { id: "y_kien_tre_em_tu_9_tuoi", label: "Trẻ em từ đủ 09 tuổi trở lên đã được hỏi ý kiến chưa?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Trẻ em dưới 09 tuổi — không áp dụng", "Đã hỏi ý kiến và trẻ em đồng ý", "Chưa hỏi ý kiến"], hint: "Trẻ em từ đủ 09 tuổi trở lên phải đồng ý; ý kiến này nằm trong hồ sơ Cục gửi cho cơ quan nước ngoài." },
            { id: "so_tu_phap", label: "Sở Tư pháp nơi trẻ em thường trú", type: "text", required: false, half: true, placeholder: "Sở Tư pháp tỉnh/thành phố ..." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tiếp tại Cục Hành chính tư pháp", "Qua hệ thống bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_xin_nhan_con_nuoi_nn", label: "Đơn xin nhận trẻ em Việt Nam làm con nuôi nước ngoài (dùng cho trường hợp nhận con riêng, cháu ruột — song ngữ Việt-Anh)", required: true, template: "mau-don/1.004878/file_don_xin_nhan_con_nuoi_nn__Don-xin-nhan-tre-em-viet-nam-lam-con-nuoi-nuoc.doc", note: "01 bản chính, theo mẫu ban hành kèm Thông tư 10/2020/TT-BTP (sửa đổi bởi Thông tư 07/2023/TT-BTP)." },
        { id: "file_chung_minh_quan_he_dich_danh", label: "Tài liệu chứng minh thuộc trường hợp được xin đích danh", required: true, note: "02 bản chính. Cha dượng, mẹ kế: giấy chứng nhận kết hôn. Cô, cậu, dì, chú, bác ruột: giấy tờ chứng minh quan hệ ruột thịt." },
        { id: "file_ho_chieu_nguoi_nhan", label: "Hộ chiếu hoặc giấy tờ có giá trị thay thế của người nhận con nuôi", required: true, note: "02 bản sao." },
        { id: "file_van_ban_cho_phep_nhan_con_nuoi", label: "Văn bản cho phép được nhận con nuôi ở Việt Nam", required: true, note: "02 bản chính, do cơ quan có thẩm quyền của nước nơi người nhận con nuôi thường trú cấp." },
        { id: "file_xac_nhan_thu_nhap_tai_san", label: "Văn bản xác nhận về thu nhập và tài sản", required: true, note: "02 bản chính, có giá trị nếu được lập, cấp, xác nhận chưa quá 12 tháng tính đến ngày nộp hồ sơ." },
        { id: "file_ly_lich_tu_phap", label: "Phiếu lý lịch tư pháp của người nhận con nuôi", required: true, note: "02 bản chính, có giá trị nếu được lập, cấp, xác nhận chưa quá 12 tháng." },
        { id: "file_dieu_tra_tam_ly_gia_dinh", label: "Bản điều tra về tâm lý, gia đình", required: true, note: "02 bản chính, có giá trị nếu được lập, cấp, xác nhận chưa quá 12 tháng." },
        { id: "file_xac_nhan_suc_khoe_nguoi_nhan", label: "Văn bản xác nhận về tình trạng sức khỏe của người nhận con nuôi", required: true, note: "02 bản chính, có giá trị nếu được lập, cấp, xác nhận chưa quá 12 tháng." },
        { id: "file_xac_nhan_hon_nhan", label: "Văn bản xác nhận tình trạng hôn nhân", required: true, note: "02 bản chính. Cặp vợ chồng: giấy chứng nhận kết hôn. Người độc thân: giấy xác nhận tình trạng hôn nhân." },
        { id: "file_giay_khai_sinh_con_nuoi", label: "Giấy khai sinh của trẻ em được nhận làm con nuôi", required: true, note: "01 bản chính." },
        { id: "file_giay_kham_suc_khoe_con_nuoi", label: "Giấy khám sức khỏe của trẻ em", required: true, note: "01 bản chính, do bệnh viện đa khoa, phòng khám đa khoa hoặc trung tâm y tế khu vực cấp, có giá trị nếu cấp chưa quá 12 tháng." },
        { id: "file_anh_con_nuoi", label: "02 ảnh toàn thân, nhìn thẳng của trẻ em", required: true, note: "Chụp không quá 06 tháng. Lưu ý là ảnh TOÀN THÂN, không phải ảnh thẻ." },
        { id: "file_dac_diem_so_thich_tre_em", label: "Văn bản về đặc điểm, sở thích, thói quen đáng lưu ý của trẻ em", required: false, template: "mau-don/1.004878/file_dac_diem_so_thich_tre_em__Van-ban-ve-dac-diem-so-thich-thoi-quen-dang-luu-y.doc", note: "01 bản chính, theo mẫu, có giá trị nếu lập chưa quá 12 tháng. CHỈ áp dụng với trường hợp cô, cậu, dì, chú, bác ruột nhận cháu làm con nuôi." },
        { id: "file_chung_minh_hoan_canh_tre_em", label: "Giấy chứng tử của cha đẻ, mẹ đẻ hoặc quyết định của Tòa án", required: false, note: "01 bản chính. Chỉ nộp với trẻ em mồ côi (giấy chứng tử hoặc quyết định tuyên bố đã chết), hoặc cha đẻ, mẹ đẻ mất tích, mất năng lực hành vi dân sự (quyết định của Tòa án)." },
        { id: "file_quyet_dinh_con_nuoi_truoc", label: "Quyết định cho nhận con nuôi trước đó và giấy tờ chứng minh quan hệ anh, chị, em ruột", required: false, note: "01 bản sao. Chỉ áp dụng khi nhận đích danh trẻ em là anh, chị, em ruột của người con nuôi đã nhận trước đó." },
        { id: "file_uy_quyen", label: "Văn bản ủy quyền cho người đang cư trú tại Việt Nam nộp hồ sơ", required: false, note: "Chỉ nộp khi ủy quyền." },
      ],
    },

    "1.003213": {
      procedure: "Thủ tục Đăng ký việc nuôi con nuôi tại Cơ quan đại diện Việt Nam ở nước ngoài",
      code: "1.003213",
      intro:
        "Dành cho công dân Việt Nam đang ở nước ngoài, nộp tại Cơ quan đại diện Việt Nam nơi tạm trú. Lệ phí 150 USD, giải quyết trong 30 ngày. Khi đăng ký, cha mẹ nuôi, cha mẹ đẻ hoặc người giám hộ và trẻ em đều phải CÓ MẶT. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người nhận con nuôi",
          fields: [
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người nhận con nuôi", type: "text", required: true, placeholder: "Ghi cả hai người nếu là cặp vợ chồng" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân / số hộ chiếu", type: "text", required: true, half: true, placeholder: "12 chữ số nếu là công dân Việt Nam", hint: "Cơ quan đại diện tra cứu Cơ sở dữ liệu quốc gia về dân cư thay cho bản sao hộ chiếu, căn cước — tra được thì bạn không phải nộp bản giấy." },
            { id: "tinh_trang_hon_nhan", label: "Tình trạng hôn nhân của người nhận con nuôi", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Cặp vợ chồng cùng nhận con nuôi", "Người độc thân nhận con nuôi"] },
            { id: "noi_tam_tru_nuoc_ngoai", label: "Nơi tạm trú ở nước ngoài của người nhận con nuôi", type: "text", required: true, placeholder: "Địa chỉ và tên nước" },
            { id: "cu_tru_tren_6_thang", label: "Đã cư trú ở nước ngoài từ 06 tháng trở lên?", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Có — từ 06 tháng trở lên", "Không"], hint: "Nếu có, Phiếu lý lịch tư pháp, giấy khám sức khỏe và văn bản xác nhận hoàn cảnh gia đình CÓ THỂ do cơ quan có thẩm quyền của nước sở tại cấp — không cần về Việt Nam xin." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "text", required: true, half: true, placeholder: "Kèm mã quốc gia, ví dụ +81..." },
            { id: "email", label: "Email", type: "email", required: true, half: true, hint: "Nộp trực tuyến thì thông báo bổ sung hồ sơ được gửi trong 08 giờ làm việc qua tài khoản Cổng Dịch vụ công, VNeID, tin nhắn hoặc email này." },
          ],
        },
        {
          title: "Trẻ em được nhận làm con nuôi và nơi nộp hồ sơ",
          fields: [
            { id: "con_nuoi_ho_ten", label: "Họ, chữ đệm và tên trẻ em được nhận làm con nuôi", type: "text", required: true },
            { id: "con_nuoi_ngay_sinh", label: "Ngày, tháng, năm sinh của trẻ em", type: "date", required: true, half: true, hint: "Phải dưới 16 tuổi; riêng trường hợp cha dượng, mẹ kế, cô, cậu, dì, chú, bác ruột nhận làm con nuôi thì từ đủ 16 đến dưới 18 tuổi vẫn được." },
            { id: "con_nuoi_gioi_tinh", label: "Giới tính", type: "select", required: true, half: true, placeholder: "Chọn giới tính", options: ["Nam", "Nữ"] },
            { id: "con_nuoi_noi_tam_tru", label: "Nơi tạm trú ở nước ngoài của trẻ em", type: "text", required: true, half: true, placeholder: "Địa chỉ và tên nước" },
            { id: "con_nuoi_cu_tru_tren_6_thang", label: "Trẻ em đã cư trú ở nước ngoài từ 06 tháng trở lên?", type: "select", required: false, half: true, placeholder: "Chọn", options: ["Có — từ 06 tháng trở lên", "Không"], hint: "Nếu có, giấy khám sức khỏe của trẻ em có thể do cơ quan có thẩm quyền của nước nơi trẻ cư trú cấp." },
            { id: "quan_he_voi_nguoi_nhan", label: "Quan hệ giữa người nhận và trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Không có quan hệ họ hàng", "Cha dượng nhận con riêng của vợ", "Mẹ kế nhận con riêng của chồng", "Cô, cậu, dì, chú, bác ruột nhận cháu"], hint: "Ba trường hợp sau được MIỄN giấy khám sức khỏe của người nhận và văn bản xác nhận hoàn cảnh gia đình; cũng không áp dụng điều kiện hơn con nuôi 20 tuổi trở lên." },
            { id: "hoan_canh_tre_em", label: "Hoàn cảnh của trẻ em", type: "select", required: false, half: true, placeholder: "Chọn nếu thuộc trường hợp", options: ["Còn cha, mẹ đẻ", "Mồ côi cả cha và mẹ", "Cha đẻ, mẹ đẻ mất tích theo quyết định của Tòa án", "Cha đẻ, mẹ đẻ mất năng lực hành vi dân sự theo quyết định của Tòa án"] },
            { id: "co_quan_dai_dien", label: "Cơ quan đại diện Việt Nam nơi nộp hồ sơ", type: "text", required: true, placeholder: "Ví dụ: Đại sứ quán Việt Nam tại Nhật Bản" },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến trên môi trường điện tử", "Trực tiếp tại Cơ quan đại diện", "Qua hệ thống bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_xin_nhan_con_nuoi", label: "Đơn xin nhận con nuôi", required: true, template: "mau-don/_shared/Don-xin-nhan-con-nuoi.doc", note: "01 bản chính, theo mẫu ban hành kèm Thông tư 10/2020/TT-BTP (sửa đổi bởi Thông tư 07/2023/TT-BTP)." },
        { id: "file_xac_nhan_hoan_canh", label: "Văn bản xác nhận hoàn cảnh gia đình, tình trạng chỗ ở, điều kiện kinh tế", required: false, template: "mau-don/_shared/Van-ban-xac-nhan-hoan-canh-gia-dinh-tinh-trang-cho-o-dieu.doc", note: "01 bản chính. MIỄN với cha dượng nhận con riêng của vợ, mẹ kế nhận con riêng của chồng, cô, cậu, dì, chú, bác ruột nhận cháu." },
        { id: "file_giay_kham_suc_khoe_nguoi_nhan", label: "Giấy khám sức khỏe của người nhận con nuôi", required: false, note: "01 bản chính, có giá trị nếu cấp chưa quá 06 tháng. MIỄN với cha dượng, mẹ kế nhận con riêng và cô, cậu, dì, chú, bác ruột nhận cháu." },
        { id: "file_ho_chieu_nguoi_nhan", label: "Hộ chiếu, thẻ căn cước hoặc giấy tờ có giá trị thay thế của người nhận con nuôi", required: false, note: "01 bản sao. Không phải nộp nếu Cơ quan đại diện tra cứu được từ Cơ sở dữ liệu quốc gia về dân cư." },
        { id: "file_xac_nhan_hon_nhan", label: "Văn bản xác nhận tình trạng hôn nhân", required: false, note: "01 bản chính. Cặp vợ chồng nộp giấy chứng nhận kết hôn; người độc thân thì cơ quan tự tra cứu." },
        { id: "file_giay_khai_sinh_con_nuoi", label: "Giấy khai sinh của trẻ em được nhận làm con nuôi", required: true, note: "01 bản chính." },
        { id: "file_giay_kham_suc_khoe_con_nuoi", label: "Giấy khám sức khỏe của trẻ em", required: true, note: "01 bản chính." },
        { id: "file_anh_con_nuoi", label: "02 ảnh toàn thân, nhìn thẳng của trẻ em", required: true, note: "Chụp không quá 06 tháng. Lưu ý là ảnh TOÀN THÂN, không phải ảnh thẻ." },
        { id: "file_chung_minh_hoan_canh_tre_em", label: "Giấy chứng tử của cha đẻ, mẹ đẻ hoặc quyết định của Tòa án", required: false, note: "01 bản chính. Chỉ nộp với trẻ em mồ côi (giấy chứng tử hoặc quyết định tuyên bố đã chết), hoặc cha đẻ, mẹ đẻ mất tích, mất năng lực hành vi dân sự (quyết định của Tòa án)." },
      ],
    },

    "1.003198": {
      procedure: "Cấp giấy xác nhận công dân Việt Nam ở trong nước đủ điều kiện nhận trẻ em nước ngoài làm con nuôi",
      code: "1.003198",
      intro:
        "Chiều ngược lại với các thủ tục nuôi con nuôi khác: người Việt trong nước nhận trẻ em NƯỚC NGOÀI làm con nuôi. Nộp cho Sở Tư pháp nơi cư trú, miễn phí, giải quyết trong 15 ngày (cần xác minh thì không quá 30 ngày). Không phải nộp Phiếu lý lịch tư pháp. Điền xong bạn có thể nhờ Govi soát trước khi nộp.",
      sections: [
        {
          title: "Người xin nhận con nuôi",
          fields: [
            { id: "nguoi_nhan_ho_ten", label: "Họ, chữ đệm và tên người xin nhận con nuôi", type: "text", required: true, placeholder: "Ghi cả hai người nếu là cặp vợ chồng" },
            { id: "nguoi_nhan_ngay_sinh", label: "Ngày, tháng, năm sinh", type: "date", required: true, half: true },
            { id: "nguoi_nhan_so_dinh_danh", label: "Số định danh cá nhân", type: "text", required: true, half: true, placeholder: "12 chữ số", inputmode: "numeric", maxlength: 12, pattern: "\\d{12}" },
            { id: "tinh_trang_hon_nhan", label: "Tình trạng hôn nhân", type: "select", required: true, half: true, placeholder: "Chọn", options: ["Cặp vợ chồng cùng nhận con nuôi", "Người độc thân nhận con nuôi"] },
            { id: "noi_thuong_tru_nguoi_nhan", label: "Nơi thường trú", type: "text", required: true, placeholder: "Số nhà/thôn bản, xã/phường, tỉnh/thành phố", hint: "Nộp hồ sơ tại Sở Tư pháp nơi cư trú; UBND cấp xã nơi thường trú là nơi cấp văn bản xác nhận hoàn cảnh gia đình." },
            { id: "so_dien_thoai", label: "Số điện thoại liên hệ", type: "tel", required: true, half: true, placeholder: "0xxxxxxxxx", inputmode: "tel", maxlength: 11 },
            { id: "email", label: "Email", type: "email", required: false, half: true, placeholder: "Nếu có", hint: "Nộp trực tuyến thì thông báo bổ sung hồ sơ được gửi trong 08 giờ làm việc qua tài khoản Cổng Dịch vụ công, VNeID, tin nhắn hoặc email này." },
            { id: "so_tu_phap", label: "Sở Tư pháp nơi nộp hồ sơ", type: "text", required: true, half: true, placeholder: "Sở Tư pháp tỉnh/thành phố ..." },
          ],
        },
        {
          title: "Trẻ em nước ngoài dự kiến nhận làm con nuôi",
          fields: [
            { id: "nuoc_cua_tre_em", label: "Nước nơi trẻ em đang cư trú", type: "text", required: true, half: true, placeholder: "Tên nước" },
            { id: "con_nuoi_ho_ten", label: "Họ và tên trẻ em (nếu đã xác định)", type: "text", required: false, half: true },
            { id: "con_nuoi_ngay_sinh", label: "Ngày, tháng, năm sinh của trẻ em (nếu đã xác định)", type: "date", required: false, half: true },
            { id: "quan_he_voi_nguoi_nhan", label: "Quan hệ giữa người nhận và trẻ em", type: "select", required: true, half: true, placeholder: "Chọn quan hệ", options: ["Không có quan hệ họ hàng", "Cha dượng nhận con riêng của vợ", "Mẹ kế nhận con riêng của chồng", "Cô, cậu, dì, chú, bác ruột nhận cháu"], hint: "Ba trường hợp sau được MIỄN văn bản xác nhận hoàn cảnh gia đình, và không áp dụng điều kiện hơn con nuôi 20 tuổi trở lên cùng điều kiện về sức khỏe, kinh tế, chỗ ở." },
            { id: "ngay_cap_giay_kham_suc_khoe", label: "Ngày cấp Giấy khám sức khỏe", type: "date", required: false, half: true, hint: "Chỉ có giá trị nếu cấp chưa quá 06 tháng tính đến ngày nộp hồ sơ." },
            { id: "ngay_cap_xac_nhan_hoan_canh", label: "Ngày cấp Văn bản xác nhận hoàn cảnh gia đình", type: "date", required: false, half: true, hint: "Chỉ có giá trị nếu cấp chưa quá 06 tháng tính đến ngày nộp hồ sơ." },
            { id: "hinh_thuc_nop", label: "Hình thức nộp hồ sơ", type: "select", required: true, half: true, placeholder: "Chọn hình thức", options: ["Trực tuyến trên Cổng Dịch vụ công quốc gia", "Trực tiếp tại Sở Tư pháp", "Qua dịch vụ bưu chính"] },
          ],
        },
      ],
      uploads: [
        { id: "file_don_xin_nhan_con_nuoi", label: "Đơn xin nhận con nuôi", required: true, template: "mau-don/_shared/Don-xin-nhan-con-nuoi.doc", note: "01 bản chính, theo mẫu ban hành kèm Thông tư 10/2020/TT-BTP (sửa đổi bởi Thông tư 07/2023/TT-BTP)." },
        { id: "file_giay_kham_suc_khoe_nguoi_nhan", label: "Giấy khám sức khỏe của người xin nhận con nuôi", required: true, note: "01 bản chính hoặc bản điện tử, do bệnh viện đa khoa, phòng khám đa khoa hoặc trung tâm y tế khu vực cấp, có giá trị nếu cấp chưa quá 06 tháng." },
        { id: "file_xac_nhan_hoan_canh", label: "Văn bản xác nhận hoàn cảnh gia đình, tình trạng chỗ ở, điều kiện kinh tế", required: false, template: "mau-don/_shared/Van-ban-xac-nhan-hoan-canh-gia-dinh-tinh-trang-cho-o-dieu.doc", note: "01 bản chính, cấp chưa quá 06 tháng. MIỄN với cha dượng, mẹ kế nhận con riêng và cô, dì, chú, bác ruột nhận cháu." },
        { id: "file_xac_nhan_hon_nhan", label: "Văn bản xác nhận tình trạng hôn nhân", required: false, note: "Cặp vợ chồng: giấy chứng nhận kết hôn (bản chính, bản sao chứng thực hoặc bản điện tử)." },
        { id: "file_ho_chieu_nguoi_nhan", label: "Hộ chiếu, thẻ căn cước, giấy chứng nhận căn cước hoặc giấy tờ có giá trị thay thế", required: false, note: "01 bản sao hoặc bản sao điện tử. Không phải nộp nếu Sở Tư pháp tra cứu được thông tin nhân thân từ Cơ sở dữ liệu quốc gia về dân cư." },
        { id: "file_cu_tru", label: "Giấy tờ chứng minh thông tin về cư trú", required: false, note: "Chỉ nộp khi không khai thác được thông tin cư trú theo khoản 2 Điều 14 Nghị định 104/2022/NĐ-CP." },
      ],
    },

  };
})();
