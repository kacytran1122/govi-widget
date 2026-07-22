# Govi — one-pager

**Trợ lý AI đồng hành cùng người dân trong mọi thủ tục hành chính. Nộp đúng ngay lần đầu.**

---

## Vấn đề

Ba nút thắt lặp lại ở mọi thủ tục hành chính:

1. **Không biết phải chuẩn bị gì.** Giấy tờ nào, biểu mẫu nào, nộp ở đâu.
2. **Không biết mình điền đúng hay sai.** Lỗi chỉ lộ ra khi cán bộ xem hồ sơ —
   người dân về sửa, rồi lại xếp hàng. Vòng lặp này tốn của một người vài chuyến đi
   cho một thủ tục lẽ ra làm một lần là xong.
3. **Cán bộ một cửa quá tải** vì hàng nghìn câu hỏi lặp đi lặp lại.

Từ 01/7/2025, mô hình chính quyền 2 cấp và việc sáp nhập tỉnh/xã làm **nơi nộp và
thẩm quyền của hàng nghìn thủ tục thay đổi**, trong khi thông tin cũ vẫn tràn lan
trên mạng. Người dân càng dễ làm sai hơn trước.

Điểm chung của cả ba: lỗi được phát hiện **quá muộn**, ở phía cơ quan, sau khi
người dân đã tốn công đi lại.

## Giải pháp

Govi **chèn thẳng vào Cổng Dịch vụ công thật**. Người dân mở trang thủ tục quen
thuộc; Govi hiện form kê khai ngay tại chỗ, soát lỗi trước khi nộp, đọc ảnh giấy tờ
và đối chiếu chéo giữa các giấy tờ trong cùng bộ hồ sơ.

Không clone cổng. Không cài app. Không rời trang.

**Vì sao chèn vào cổng thật:** hôm nay cổng quốc gia là một *hub* — bấm "Nộp trực
tuyến" là bị đá sang cổng chuyên ngành của từng bộ, điền lại từ đầu. Chủ trương của
Nhà nước là gom hết về một nơi: điền một chỗ, nộp một chỗ. Govi chèn form vào **đúng
chỗ mà form thật sẽ xuất hiện** khi việc hợp nhất hoàn tất — chạy được ngay hôm nay
dưới dạng extension, và trở thành widget nhúng sẵn khi cổng sẵn sàng, không phải
viết lại. Chi tiết: [WHY-EMBED.md](WHY-EMBED.md).

Bốn năng lực đã chạy thật:

| | Làm gì |
|---|---|
| **Kê khai có dẫn đường** | Form khớp giao diện cổng cho **135 thủ tục**, ~2.660 ô, kèm mẫu đơn tải sẵn |
| **Soát trước khi nộp** | Hai tầng: luật tất định chạy tại máy (miễn phí, chắc chắn) + AI soát ngữ nghĩa và đọc giấy tờ. Mỗi lỗi kèm cách sửa |
| **Tra cứu có căn cứ** | Hỏi bằng lời thường, kể cả không dấu → đúng thủ tục kèm **trích dẫn điều luật**; 25 thẻ thủ tục thuộc Đề án 06, 6 thẻ đã thẩm định đủ để trích dẫn |
| **Giúp ngược lại bộ máy** | Telemetry ẩn danh → cán bộ thấy ô nào người dân hay sai nhất → sửa biểu mẫu, và sinh gợi ý cứu người dân kế tiếp |

**Điểm khác biệt cốt lõi:** cùng một bộ máy soát lỗi phục vụ hai phía. Người dân
tự kiểm trước khi nộp; cán bộ nhận hồ sơ đã có bản rà soát sơ bộ. Sản phẩm không
chỉ giúp người dân nộp đúng, mà giúp Nhà nước **nhìn thấy vì sao người dân nộp sai**.

## Người dùng mục tiêu

| Nhóm | Họ được gì |
|---|---|
| **Người dân làm thủ tục** (chính) | Biết mình sai khi còn ngồi ở nhà, không phải sau nhiều ngày chờ |
| **Người ngại công nghệ, người cao tuổi** | Mỗi lần một câu hỏi, lời lẽ gần gũi; cảnh báo có gắn vào ô nhập để trình đọc màn hình đọc được |
| **Cán bộ một cửa** | Hồ sơ đến kèm bản AI soát sẵn, bớt thời gian soi lỗi thủ công |
| **Cơ quan quản lý thủ tục** | Bảng điều khiển chỉ ra ô nào gây vướng nhất → căn cứ để đơn giản hoá biểu mẫu |

## Vì sao đáng tin

- **Không bao giờ "đoán" luật.** Hướng dẫn lấy từ dữ liệu thủ tục chính thức, luôn
  kèm trích dẫn và đường dẫn nguồn để người dân tự kiểm chứng. Quy định đổi thì chỉ
  dữ liệu được cập nhật — câu trả lời không phụ thuộc "trí nhớ" của AI.
- **Từ chối trung thực.** Ngoài phạm vi đã thẩm định thì nói thẳng là chưa hỗ trợ,
  **không đoán một thủ tục gần đúng**. Một hướng dẫn sai tốn của người dân cả chuyến đi.
- **AI đề xuất, Nhà nước tuyên bố.** Mọi nội dung AI sinh ra đều ở trạng thái nháp,
  phải có cán bộ duyệt mới tới tay người dân.
- **AI không được sinh số.** Mọi con số hiện cho người dân do SQL tính, LLM chỉ viết chữ.
- **Phân biệt rõ mức chắc chắn.** Cảnh báo do luật kiểm được và cảnh báo do AI đọc ảnh
  được vẽ khác nhau — người dân không phải tự đoán cái nào tin được.
- **Không thu thập dữ liệu người dân điền.** Telemetry chỉ ghi *ô nào*, *lỗi loại gì* —
  không bao giờ ghi giá trị.

Giới hạn đã biết và rủi ro còn mở: [AI-SAFETY.md](AI-SAFETY.md).

## Hiện trạng — đã chạy thật, không phải prototype

| | |
|---|---|
| Production | 4 domain đang chạy: backend, portal cán bộ, Keycloak, SigNoz |
| Hạ tầng | GCP, Docker Swarm, Terraform + Ansible, TLS, ~$109/tháng |
| CI/CD | Push `main` là deploy, qua Workload Identity Federation — không có service-account key |
| Xác thực | Keycloak thật, token siết tối thiểu, backend tự kiểm chữ ký RS256 |
| Quan trắc | SigNoz — trace/log/metric của mọi request |
| Kiểm thử | 397 test backend + 49 assertion extension, tất cả xanh |
| Mô hình AI | Toàn bộ chạy trên **FPT AI Marketplace** — hạ tầng Việt Nam, không phải model nước ngoài |

## Lộ trình triển khai

| Giai đoạn | Đường tích hợp | Cần gì |
|---|---|---|
| **Hiện tại** | Extension trình duyệt | Không cần cổng đồng ý gì — chạy được ngay, dùng để chứng minh |
| **3–6 tháng** | Cổng nhúng một thẻ `<script>` | Người dân **không cài gì**. Chính là sản phẩm hiện tại bỏ lớp vỏ extension |
| **6–12 tháng** | Tích hợp sâu | Thừa hưởng đăng nhập VNeID, nộp thẳng vào hệ chuyên ngành, **nối dữ liệu công dân**. Cần thoả thuận cấp bộ |

Kiến trúc hiện tại đi được cả ba đường **mà không phải viết lại** — lõi là backend
cộng form data-driven, extension chỉ là một lớp vỏ trình bày.

**Đích xa: tích hợp với Trung tâm Dữ liệu Quốc gia.** Đó là lúc Govi đổi bậc từ
*công cụ tra cứu tốt* sang *trợ lý biết việc* — người dân không cần biết tên thủ tục
để bắt đầu, không phải gõ lại thứ Nhà nước đã biết, và được nhắc **trước khi quá hạn**
thay vì sau khi lỡ. `profile_service.py` trong repo là **bản mô phỏng có chủ đích của
tương lai đó**: hợp đồng `searchProfile` đã chạy thật và có test khoá shape, nên khi
có dữ liệu thật thì chỉ thay thân một hàm. Thứ còn thiếu là **quyền truy cập, không
phải mã nguồn** — và đó là điều kiện thể chế, đội không tự quyết được.

Cá nhân hoá này không đánh đổi bằng quyền riêng tư: Govi đọc hồ sơ của **chính người
đang đăng nhập và đã đồng ý**, dùng trong phiên rồi bỏ, không tạo kho chân dung công
dân, và thuộc tính nhạy cảm vẫn khoá cứng. Vì sao điều đó nhất quán với nguyên tắc
"Govi giao câu hỏi, không nhận câu trả lời": [AI-SAFETY.md](AI-SAFETY.md) §6.2b.

Govi không định thương mại hoá. Mục tiêu là trở thành một phần của hạ tầng dịch vụ
công. Chi tiết, điều kiện tiên quyết và tiêu chí go/no-go: [PILOT.md](PILOT.md).

---

**Chạy thử:** [README](../README.md#chạy-thử) · **Demo từng bước:** [DEMO.md](DEMO.md) ·
**Kiến trúc:** [ARCHITECTURE.md](ARCHITECTURE.md)
