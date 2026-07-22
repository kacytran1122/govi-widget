# Vì sao Govi chèn form vào Cổng Dịch vụ công

Đây là câu hỏi đầu tiên bất kỳ ai cũng hỏi khi nhìn Govi: *tại sao không làm một
web app riêng, hay một chatbot, mà lại đi chèn giao diện vào trang của người khác?*

Câu trả lời không phải kỹ thuật. Nó nằm ở chỗ **Cổng Dịch vụ công quốc gia đang ở
giữa một quá trình chuyển đổi**, và Govi được thiết kế cho trạng thái cuối của quá
trình đó chứ không phải trạng thái hiện tại.

---

## 1. Hiện trạng: cổng quốc gia là một *hub*, không phải nơi nộp

Mở bất kỳ trang chi tiết thủ tục nào trên `dichvucong.gov.vn` hay
`vpcp.dichvucong.gov.vn`, bạn sẽ thấy: **trang đó là trang thông tin**. Nó liệt kê
trình tự, thành phần hồ sơ, lệ phí, căn cứ pháp lý — nhưng **không có ô nào để điền**.

Bấm nút "Nộp trực tuyến", người dân bị chuyển sang một hệ thống khác:

| Nhóm thủ tục | Bị đá sang |
|---|---|
| Cư trú, căn cước | `dichvucong.dancuquocgia.gov.vn` (Bộ Công an) |
| Hộ kinh doanh | `hokinhdoanh.dkkd.gov.vn` (Bộ Tài chính / Kế hoạch & Đầu tư) |
| Nhiều lĩnh vực khác | cổng chuyên ngành của từng bộ, mỗi nơi một giao diện |

Ở đó người dân phải đăng nhập lại (VNeID), làm quen một giao diện khác, và điền một
biểu mẫu được thiết kế theo logic của cơ quan chứ không theo logic của người đi làm
thủ tục.

**Đây chính là chỗ hồ sơ hỏng.** Người dân rời khỏi trang có đầy đủ thông tin hướng
dẫn, rồi sang một trang chỉ có ô trống. Mọi thứ họ vừa đọc phải nhớ trong đầu.

## 2. Chủ trương: gom về một nơi — điền một chỗ, nộp một chỗ

Định hướng của Nhà nước là **hợp nhất về Cổng Dịch vụ công quốc gia**: người dân
vào một nơi, điền một lần, nộp tại chỗ, không phải biết hồ sơ của mình sẽ chạy qua
những hệ thống nào ở phía sau. Đề án 06 và tiến trình kết nối các cơ sở dữ liệu
quốc gia đi đúng hướng đó — 25 dịch vụ công thiết yếu là bước đầu tiên.

> ⚠️ **Cần bổ sung:** trích dẫn cụ thể văn bản/quyết định làm căn cứ cho định hướng
> hợp nhất này. Đội chưa tra cứu đầy đủ nên chưa dẫn số hiệu — không dẫn còn hơn dẫn sai.

Khi việc hợp nhất hoàn tất, trang chi tiết thủ tục trên cổng quốc gia sẽ **có form
để điền và nút để nộp ngay tại đó**.

## 3. Govi được thiết kế cho ngày đó — và chạy được từ hôm nay

Đây là lý do của toàn bộ lựa chọn kiến trúc.

Govi chèn form **vào đúng chỗ mà form thật sẽ xuất hiện**: ngay dưới tên thủ tục,
trên chính trang chi tiết, dùng chính giao diện của cổng. Nói cách khác, Govi đang
diễn trước tương lai của cổng, trên chính cổng thật, với dữ liệu thủ tục thật.

```
HÔM NAY                          KHI CỔNG HOÀN THIỆN
─────────────────────            ─────────────────────────────
Trang thủ tục (chỉ đọc)          Trang thủ tục CÓ form nộp
   ↓ bấm "Nộp trực tuyến"           ↓
Cổng chuyên ngành của bộ          Điền & nộp ngay tại chỗ
   ↓                                 ↓
Điền lại từ đầu                   Govi đồng hành ngay trên form đó
```

Cột phải là đích đến. Govi hôm nay **là cột phải, được mô phỏng bằng extension**.

**Vì sao điều này quan trọng với người chấm:** Govi không phải một sản phẩm chờ cổng
thay đổi rồi mới dùng được. Nó chạy được ngay hôm nay ở dạng extension, và khi cổng
hoàn thiện thì **chính đoạn mã đó trở thành widget nhúng** — bỏ lớp vỏ MV3, thêm một
thẻ `<script>`. Không viết lại. Lõi là backend cộng form data-driven; extension chỉ
là một lớp vỏ trình bày. Xem [ARCHITECTURE.md](ARCHITECTURE.md) §4 và
[PILOT.md](PILOT.md).

## 4. Vì sao là *soạn & soát*, không phải *nộp thay*

Chừng nào việc nộp thật còn nằm ở hệ chuyên ngành và còn cần VNeID + chữ ký số, thì
form Govi chèn vào là chỗ **soạn và soát trước khi nộp** — guided intake và
pre-submission check.

Đây không phải giới hạn, mà là ranh giới đúng:

- **Nộp là hành vi pháp lý.** Nó phải đi qua hệ thống có thẩm quyền, có danh tính
  đã xác thực, có chữ ký số. Govi không chen vào chỗ đó và không nên chen vào.
- **Soạn và soát là chỗ hồ sơ hỏng.** Và đó là chỗ chưa ai đứng. Người dân hiện
  không có ai kiểm giúp trước khi nộp — họ chỉ biết mình sai sau khi cán bộ trả hồ sơ.

Nói cách khác, Govi đứng vào đúng khoảng trống giữa "đọc hướng dẫn" và "nộp thật" —
khoảng trống mà cả cổng quốc gia lẫn cổng chuyên ngành đều không phục vụ.

## 5. Hệ quả: không cần cổng đồng ý gì để chứng minh

Một sản phẩm đề xuất tích hợp vào hạ tầng nhà nước luôn vướng vòng luẩn quẩn: muốn
chứng minh giá trị thì phải được tích hợp, mà muốn được tích hợp thì phải chứng
minh giá trị trước.

Extension phá vòng đó. Govi chạy trên trang thật, với thủ tục thật, cho người dân
thật — **mà không cần xin phép ai, không cần cổng sửa một dòng nào**. Cơ quan quản
lý có thể tự mở trang thủ tục của chính mình và xem Govi hoạt động, trước khi quyết
định có nhúng thật hay không.

Và vì Govi đọc chính nội dung thủ tục hiển thị trên trang (mã thủ tục, tên, bảng
thông tin), nó tự động đúng với dữ liệu cổng đang công bố — không giữ một bản sao
riêng có thể lệch.

## 6. Vì sao không chọn các phương án khác

| Phương án | Vì sao không |
|---|---|
| **Web app riêng** | Thêm một nơi nữa người dân phải biết và phải nhớ. Đúng thứ đề bài muốn tránh — và mâu thuẫn với chủ trương gom về một cổng |
| **App di động** | Phải cài, phải cập nhật. Người ngại công nghệ — nhóm cần Govi nhất — là nhóm ít cài app nhất |
| **Chatbot thuần** | Trả lời được câu hỏi nhưng không đứng cạnh người dân lúc họ đang điền. Lỗi xảy ra trong ô nhập, không xảy ra trong cuộc trò chuyện |
| **Clone lại cổng** | Người dân phải tin một bản sao. Dữ liệu sẽ lệch với cổng thật. Và không giải quyết gì cho tương lai hợp nhất |

Chèn vào cổng thật là phương án duy nhất **vừa chạy được hôm nay, vừa đúng hình
dạng của ngày mai**.

---

## Tóm tắt một câu

Cổng Dịch vụ công đang đi từ *nơi tra cứu* thành *nơi làm thủ tục*. Govi được xây
cho đích đến đó, và dùng extension để chứng minh nó hoạt động ngay từ bây giờ —
khi cổng hoàn thiện, cùng đoạn mã ấy trở thành trợ lý AI nằm sẵn trên mỗi biểu mẫu.
