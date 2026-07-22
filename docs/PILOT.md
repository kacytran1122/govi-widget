# Lộ trình tích hợp vào hệ thống dịch vụ công

> **Đội không định thương mại hoá Govi.** Không có mô hình doanh thu, không có bảng giá,
> không có kế hoạch bán hàng. Govi hướng tới trở thành **một phần của hạ tầng dịch vụ
> công quốc gia** — thứ chạy dưới cổng, không thu tiền của người dân, không đứng giữa
> người dân và nhà nước.
>
> Vì vậy tài liệu này không nói về thị trường. Nó nói về **con đường triển khai thật**:
> đi được tới đâu bằng kỹ thuật, chỗ nào bắt buộc phải có cơ quan gật đầu, và đội chưa
> biết gì.

---

## 1. Nguyên tắc kiến trúc đứng trước mọi lộ trình

### 1.1. Govi giao CÂU HỎI, không nhận CÂU TRẢ LỜI

Đây là lập luận quan trọng nhất của cả tài liệu, và nó là **quyết định kiến trúc, không
phải lời hứa trong chính sách bảo mật**.

Bài toán: muốn "luật đi tìm người" — một chính sách mới ra thì tự tìm đúng người thụ
hưởng, kể cả người không bao giờ tự mở cổng dịch vụ công. Việc đó về bản chất cần quét
toàn dân. Mà **Govi không nên có quyền đó**, và cũng sẽ không bao giờ được cấp quyền đó —
đúng như vậy.

Cách giải trong [`policy-radar-spec.md` §2.1 và §5.2](policy-radar-spec.md):

```
{"all":[{"eq":["business.type","Hộ kinh doanh"]},
        {"gte":["business.years_active",2]}]}
   ↓  trình biên dịch predicate
WHERE business_type = :p1 AND business_years_active >= :p2
```

Govi sinh ra **truy vấn tham số hoá + thẻ chính sách đã được cán bộ duyệt**, rồi giao cho
**cơ quan đang giữ dữ liệu tự chạy trên hệ của mình, tự gửi thông báo**. Govi nhận lại
đúng **một con số**: bao nhiêu người khớp — đủ để kiểm ngưỡng an toàn và đo độ phủ, không
đủ để biết đó là ai.

Hệ quả:

- **Govi không bao giờ cần một bản sao dữ liệu dân cư.** Không có kho nào để rò rỉ,
  không có kho nào để lạm dụng, không có kho nào cần kiểm toán.
- Vụ chất vấn quyền riêng tư khó nhất — *"tại sao một bên thứ ba lại có dữ liệu công dân?"* —
  có câu trả lời một câu: **nó không có.**
- Đây là điều kiện gần như bắt buộc để được duyệt tích hợp thật. Kiến trúc nào cần copy
  dữ liệu ra ngoài thì đàm phán sẽ dừng ở cuộc họp đầu tiên, và dừng là đúng.

Ràng buộc kỹ thuật đi kèm, đã ghi trong spec: tham số hoá tuyệt đối (không nối chuỗi vào
SQL kể cả khi giá trị đến từ enum đã kiểm), tên cột **tra bảng ánh xạ** chứ không lấy từ
input, `NULL` giữ nguyên ngữ nghĩa ba giá trị nên hàng `unknown` không rơi vào tập khớp.

Cùng tinh thần đó ở chiều "kéo": khi công dân tự đăng nhập và tự xem hồ sơ của **chính
mình**, không cần quyền truy cập hàng loạt nào cả. Cơ chế này **chạy được ngay hôm nay**.

### 1.2. Lõi là backend + form data-driven; extension chỉ là một lớp vỏ

Cả ba đường tích hợp ở §2 dùng **chung một lõi**:

- **Định nghĩa form là dữ liệu**, không phải code — `forms.js` là một object JSON,
  135 thủ tục và ~2.660 ô khai báo, thêm thủ tục = thêm một khoá, không đụng render.
- **Soát lỗi hai tầng** — tầng thuần chạy ở máy người dân (`validate.js`), tầng AI chạy
  ở backend. Cả hai trả cùng hình dạng `Issue`, nên phía hiển thị vẽ kết quả của tầng nào
  cũng như nhau.
- **Backend là HTTP thuần** — `/api/v1/ai/validate`, `/api/v1/ai/smart-search`,
  `/api/v1/telemetry`… không có gì gắn với Chrome.

Cái riêng của extension chỉ là: manifest MV3, `chrome.runtime.sendMessage`, và đoạn nhận
diện DOM cổng. Đó là **vài trăm dòng trên tổng ~9.500 dòng** của phần client.

Nói cách khác: **đi từ đường (a) sang (b) là gỡ lớp vỏ MV3, không phải viết lại sản phẩm.**
Đây không phải lời tự khen — nó là hệ quả của quyết định "buildless, JS thuần, chia sẻ
namespace `window.GOVI`" ghi trong `CLAUDE.md` ngay từ đầu.

---

## 2. Ba đường tích hợp, từ nhẹ tới sâu

Ba đường dưới đây **không phải ba phương án để chọn một**. Chúng là ba trạng thái nối
tiếp nhau của cùng một sản phẩm: cổng quốc gia đang đi từ *nơi tra cứu* thành *nơi làm
thủ tục*, Govi được xây cho đích đến đó, và extension là cách chạy được ngay từ bây giờ
mà không cần xin phép ai.

> **Lập luận "vì sao" ở [WHY-EMBED.md](WHY-EMBED.md)** — hiện trạng hub, chủ trương hợp
> nhất, vì sao chèn form chứ không nộp thay, vì sao không chọn web app / app / chatbot /
> clone cổng. Tài liệu bạn đang đọc **không lập luận lại**; nó chỉ trả lời: cần điều kiện
> gì, mất bao lâu, đo bằng gì để biết nên đi tiếp hay dừng, và tốn bao nhiêu.

### (a) Extension trình duyệt — **chạy được NGAY hôm nay**

Đúng thứ đang có trong repo này.

**Được gì**

- Không cần cổng dịch vụ công đồng ý bất cứ điều gì. Không cần một cuộc họp nào.
  Extension chạy trên máy người dân, chèn vào trang họ đang mở.
- Người dân **không rời trang, không cài app**, vẫn ở trên cổng thật quen thuộc.
- Đã chạy trên **hai giao diện cổng khác nhau** (cổng cũ `vpcp.dichvucong.gov.vn` và cổng
  mới `dichvucong.gov.vn`) mà không cần cấu hình tay — bằng chứng là kiến trúc nhận diện
  DOM chịu được sự khác biệt, không phải khớp cứng một trang.

**Mất gì — nói thẳng**

- **Người dân phải tự cài.** Đây là rào cản thật và không nên giảm nhẹ: nhóm cần Govi
  nhất — người ít quen công nghệ — chính là nhóm khó cài extension nhất.
- Phụ thuộc DOM của cổng. Cổng đổi giao diện thì Govi phải cập nhật. Chuyện này **sẽ**
  xảy ra.
- Chỉ chạy trên trình duyệt desktop nhân Chromium.

**Kết luận:** đường (a) hợp cho **giai đoạn chứng minh** — chứng minh guided intake +
pre-submission check thật sự làm giảm lỗi hồ sơ, trên dữ liệu thật, mà không cần xin phép ai.
Nó không phải hình hài cuối cùng của Govi, và không nên giả vờ là như vậy. Nó là **bản diễn
trước** của đường (b).

### (b) Widget nhúng trong cổng — **trạng thái đích**

Đây không phải một phương án thay thế cho (a). **Đây là chỗ Govi vốn thuộc về**, và (a)
đang diễn trước nó trên chính cổng thật.

Khi trang chi tiết thủ tục có form ngay tại chỗ, Govi là trợ lý nằm sẵn trên form đó —
người dân không cài gì, không biết có "một extension" nào cả. Một thẻ `<script>`:

```html
<script src="https://.../govi.js" defer></script>
```

Về mặt kỹ thuật đây chính là extension hiện tại **bỏ lớp vỏ MV3 đi**: bỏ manifest, đổi
`chrome.runtime.sendMessage` thành `fetch` thẳng, bỏ đoạn nhận diện cổng (không cần nữa —
cổng tự biết đang ở trang nào và tự đặt điểm neo).

Nói cách khác: **mỗi dòng viết cho đường (a) đều là dòng viết cho đường (b).** Đó là lý do
đội chấp nhận rào cản "người dân phải tự cài" ở giai đoạn đầu — nó là cái giá của việc
chứng minh trước khi được cho phép, không phải một ngã rẽ sai.

**Cần gì từ phía cổng** — ngắn, và cố ý ngắn:

1. Chèn một thẻ `<script>` (hoặc bundle vào build của cổng).
2. Một điểm neo trong DOM để Govi mount form vào — một `<div id="govi-mount">` là đủ.
3. Truyền `ma_thu_tuc` của trang hiện tại (attribute hoặc biến global). Bỏ được toàn bộ
   đoạn XPath bới bảng mà cổng mới đang cần.
4. CSP cho phép gọi domain backend Govi.
5. Thoả thuận vận hành: ai chịu trách nhiệm khi backend Govi chậm hoặc lỗi. Câu trả lời
   kỹ thuật đã có sẵn — hệ thống **giảm cấp chứ không chặn**: mất backend thì tầng soát
   thuần vẫn chạy đủ ở trình duyệt và người dân vẫn nộp được.

**Được gì**

- Tất cả người dùng cổng có ngay, không cài đặt, kể cả trên di động.
- Không còn phụ thuộc DOM cổng — cổng chủ động đặt điểm neo.
- Đo lường sạch hơn nhiều: mẫu là toàn bộ người dùng cổng chứ không phải nhóm chịu khó
  cài extension (nhóm này thiên lệch mạnh về phía người rành công nghệ).

**Cần gì về thể chế:** một thoả thuận với **đơn vị vận hành cổng**. Không cần cấp bộ,
không đụng dữ liệu công dân — Govi vẫn chỉ đọc thứ người dân tự gõ vào form.

### (c) Tích hợp sâu — thừa hưởng đăng nhập, nộp thẳng, và **hiểu sẵn bối cảnh**

Hình hài Govi nên có, và cũng là đường xa nhất. Đây là chỗ sản phẩm đổi bậc chứ không
chỉ đổi vỏ.

- **Thừa hưởng phiên đăng nhập VNeID** thay vì bắt đăng nhập lại.
- **Đọc dữ liệu công dân khi được phép** để điền sẵn form — bớt cho người dân việc gõ lại
  thứ nhà nước đã có. Ở đây phải giữ nguyên nguyên tắc §1.1: kéo hồ sơ của **chính người
  đang đăng nhập**, không quét.
- **Nộp thẳng vào hệ thống chuyên ngành** (Bộ Công an, hộ kinh doanh…) thay vì dừng ở
  "soạn & soát" rồi đá người dân sang cổng khác.
- **Đẩy chính sách tới người không tự tới** — qua cơ chế biên dịch truy vấn ở §1.1.

**Cần thoả thuận cấp bộ.** Không có đường vòng nào và cũng không nên có. Ba thứ cần:
quyền kết nối định danh, thoả thuận chia sẻ dữ liệu theo phạm vi hẹp, và một cam kết
vận hành từ hệ thống chuyên ngành.

**Điều quan trọng: chỗ nối đã được viết sẵn để thay.** `fetch_profile(citizen_id)` hiện
trả dữ liệu mô phỏng (7 persona hardcode trong `profile_service.py`, có khai báo thẳng
trong code là mô phỏng). **Thay thân hàm là xong** — shape không đổi, phần còn lại không
phải sửa một dòng. Đội cố tình dựng ranh giới ở đúng chỗ đó.

#### Vì sao đây mới là chỗ Govi đổi bậc

Govi **hướng tới được tích hợp với Trung tâm Dữ liệu Quốc gia**. `profile_service.py`
không phải một chỗ làm dở — nó là **bản mô phỏng của tương lai đó**, dựng ra để chứng
minh bằng mã một điều không chứng minh được bằng lời: giao diện đã sẵn sàng nhận dữ
liệu thật. Hợp đồng `searchProfile` đang chạy, cắm thẳng vào `/ai/smart-search` được,
có test khoá shape.

Khác biệt giữa "có" và "không có" dữ liệu thật không phải vài phần trăm tiện lợi:

| | Hôm nay (chưa nối) | Khi đã nối |
|---|---|---|
| Bắt đầu từ đâu | người dân phải **biết tên thủ tục** để tra | Govi đưa việc cần làm lên trước, **không cần hỏi** |
| Điền form | gõ lại thứ Nhà nước đã biết | điền sẵn phần đã có, người dân chỉ xác nhận |
| Đúng người hay không | hướng dẫn chung cho mọi trường hợp | hướng dẫn cho **đúng hoàn cảnh của họ** |
| Thời điểm | khi người dân nhớ ra | **trước khi quá hạn** — căn cước sắp hết hạn, con đến tuổi lớp 1 |

Đó là bước từ *một công cụ tra cứu tốt* sang *một trợ lý biết việc*. Cả năm trụ trong
`solution.md` — đặc biệt trụ 4 ("xuất hiện đúng lúc, trước cả khi họ hỏi") và trụ 5
("luật đi tìm người") — chỉ đạt hết công suất khi có luồng dữ liệu này.

**Nhưng đây là điều kiện thể chế, không phải kỹ thuật.** Đội không tự quyết được và
cũng không nên tự quyết. Phần Govi làm được — dựng sẵn ranh giới, chạy thật hợp đồng,
viết sẵn ràng buộc riêng tư — thì đã làm xong.

**Ba ràng buộc tự đặt, phải giữ khi tính năng chạy thật:** mặc định TẮT và người dân
tắt được bất cứ lúc nào; đọc theo phiên và **không tạo kho chân dung công dân**; thuộc
tính nhạy cảm (dân tộc, tôn giáo, nhóm máu, tình trạng sức khoẻ) **vẫn khoá cứng** —
có quyền đọc không có nghĩa là được đọc. Lập luận đầy đủ vì sao việc này không phá
nguyên tắc §1.1: `docs/AI-SAFETY.md` §6.2b.

### Tóm tắt

| | (a) Extension *(bản diễn trước)* | (b) Widget nhúng *(đích)* | (c) Tích hợp sâu |
|---|---|---|---|
| Bắt đầu được khi nào | **hôm nay** | sau 1 thoả thuận kỹ thuật | sau thoả thuận cấp bộ |
| Người dân phải làm gì | cài extension | **không gì cả** | **không gì cả** |
| Cổng phải làm gì | không gì cả | 1 thẻ script + 1 điểm neo | tích hợp định danh + API nộp |
| Chạm dữ liệu công dân | không | không | có, theo phạm vi thoả thuận |
| Phải viết lại bao nhiêu | — | bỏ lớp vỏ MV3 | thay thân `fetch_profile` + adapter nộp |

---

## 3. Điều kiện tiên quyết: đâu là kỹ thuật, đâu là thể chế

Phân biệt này quan trọng vì nó quyết định **cái gì đội tự đẩy được** và cái gì chỉ có
thể chờ. Trộn hai loại vào một danh sách là cách chắc chắn để tự lừa mình về tiến độ.

### Thuộc kỹ thuật — đội tự làm được, không cần xin phép ai

| Việc | Đường cần | Trạng thái |
|---|---|---|
| Nhận diện thêm giao diện cổng | (a) | khuôn có sẵn, thêm 1 bộ hàm |
| Gỡ vỏ MV3 → bundle web | (b) | chưa làm; ước lượng nhỏ vì lõi không phụ thuộc Chrome |
| Mở rộng độ phủ form | (a)(b)(c) | 135 thủ tục; thêm = thêm dữ liệu |
| Trình biên dịch predicate → SQL | (c) | thiết kế xong (§5.2), chưa cài |
| Adapter nộp hồ sơ vào hệ chuyên ngành | (c) | chưa có; cần tài liệu API của từng hệ |
| Đo hiệu quả bằng holdout | tất cả | **đã cài** (`effectiveness.py`) |
| Chịu tải, sẵn sàng cao | (b)(c) | hiện 1 VM; cần thiết kế lại khi lên quy mô cổng |

### Thuộc thể chế — cần cơ quan gật đầu, đội không tự quyết được

| Việc | Đường cần | Ai quyết |
|---|---|---|
| Cho nhúng script vào trang cổng | (b) | đơn vị vận hành cổng |
| **Thẩm định dữ liệu pháp lý** trong Govi | tất cả | cơ quan có thẩm quyền |
| Kết nối định danh VNeID | (c) | cơ quan quản lý định danh |
| Đọc hồ sơ công dân theo phạm vi | (c) | chủ quản CSDL, theo Nghị định 13/2023/NĐ-CP |
| Cơ quan chạy truy vấn Govi sinh ra | (c) | chủ quản CSDL |
| Nộp thẳng vào hệ chuyên ngành | (c) | từng bộ chủ quản |
| Trách nhiệm pháp lý khi AI soát sai | (b)(c) | cần văn bản, chưa có |

**Việc thể chế nặng nhất không phải kết nối dữ liệu — mà là thẩm định dữ liệu pháp lý.**
Nó chặn cả ba đường, kể cả đường (a) đang chạy. Xem §5.3.

---

## 4. Lộ trình theo giai đoạn

Mốc thời gian là **tương đối** tính từ lúc bắt đầu triển khai thật. Mỗi giai đoạn có
tiêu chí go/no-go **đo được bằng chỉ số đã có sẵn trong hệ thống** — không phải cảm nhận.

### Tháng 1–3 — chứng minh trên đường (a)

**Làm gì:** phát hành extension, chạy với nhóm người dùng thật có kiểm soát (một vài
phường/xã tình nguyện, hoặc nhóm mở đăng ký). Mở rộng độ phủ form theo đúng thủ tục nhóm
đó thật sự dùng, không mở rộng theo cảm tính.

**Quy mô mục tiêu:** ~500–2.000 phiên kê khai. Đủ để chỉ số Form Health hết nhiễu ở
những ô hay sai; **không** đủ để kết luận về những ô hiếm sai.

**Go/no-go — đo bằng cái gì:**

| Tiêu chí | Nguồn số |
|---|---|
| Tỉ lệ phiên có ít nhất một lỗi **tại thời điểm bấm nộp** giảm rõ so với đầu kỳ | Form Health, đếm theo `error_code` |
| Tỉ lệ bỏ dở form (`abandon_rate`) **không tăng** | `effectiveness.py` |
| Gợi ý chủ động có tác dụng thật: nhánh **thấy callout** tốt hơn nhánh **holdout** | `effectiveness.py`, so hai nhánh |
| Không có gợi ý sai nào lọt ra công khai | sổ duyệt ở portal |

Chỉ số thứ ba đáng nói kỹ, vì nó là chỗ dễ tự lừa nhất. **Không so "phiên có nudge" với
"phiên không có nudge"** — nudge chỉ hiện cho người đang bí, nên nhóm "không có nudge"
vốn đã dễ hơn từ đầu, và phép so sẽ kết luận nudge làm mọi thứ tệ đi kể cả khi nó đang
cứu người. Nhóm đối chứng đúng là những phiên **đã qua hết chốt chặn** (tức đã đủ điều
kiện hiện callout) nhưng **bị nín ngẫu nhiên**. Extension bắn `nudge_shown` kèm
`meta.holdout` cho cả hai nhánh chính là để có phép so này. Lý do đầy đủ ở
`effectiveness.py` và [`insight-spec.md`](insight-spec.md) §5.

**No-go nghĩa là gì:** nếu tỉ lệ lỗi không giảm, đừng đi tiếp sang (b) — vấn đề nằm ở
chất lượng luật soát hoặc câu chữ hướng dẫn, và nhân rộng một thứ chưa hiệu quả chỉ làm
nó hỏng ở quy mô lớn hơn.

### Tháng 3–6 — chuyển sang đường (b)

**Làm gì:** gỡ vỏ MV3, đóng gói bundle web, làm việc với đơn vị vận hành cổng để nhúng
thử **trên một nhóm thủ tục hẹp** — ưu tiên nhóm có lượng hồ sơ lớn và tỉ lệ trả lại cao
(chính hai chỉ số này quyết định chọn thủ tục nào, không phải độ dễ làm).

Song song: bắt đầu quy trình **thẩm định dữ liệu pháp lý** với cơ quan có thẩm quyền.
Việc này chạy chậm nhất nên phải khởi động sớm nhất.

**Quy mô mục tiêu:** toàn bộ lưu lượng của nhóm thủ tục được chọn.

**Go/no-go:**

| Tiêu chí | Nguồn số |
|---|---|
| **Tỉ lệ hồ sơ bị trả lại giảm** so với cùng kỳ trước khi nhúng | số của chính cơ quan tiếp nhận |
| Không làm chậm trang cổng quá ngưỡng thoả thuận | quan trắc SigNoz + đo phía cổng |
| Backend không kéo cổng sập khi lỗi | diễn tập: tắt backend, kiểm form vẫn dùng được |
| Cán bộ xác nhận cột "AI soát" giúp được việc duyệt | phỏng vấn có cấu trúc, không phải cảm nhận |

Chỉ số đầu là chỉ số **thật sự quan trọng** của cả dự án. Ba giai đoạn trước đó chỉ là
đường dẫn tới việc đo được nó. Lưu ý: nó **phải lấy từ số của cơ quan tiếp nhận**, không
phải từ telemetry của Govi — Govi chỉ biết hồ sơ lúc bấm nộp, không biết chuyện gì xảy ra
sau đó.

### Tháng 6–12 — mở đường (c)

**Làm gì:** đàm phán kết nối định danh và phạm vi dữ liệu; cài trình biên dịch predicate;
chạy thử chiến dịch đẩy **một chính sách duy nhất, phạm vi hẹp, có cán bộ duyệt từng bước**.

**Quy mô mục tiêu:** quy mô một tỉnh cho tính năng kéo; một chiến dịch đẩy đơn lẻ có kiểm soát.

**Go/no-go:**

| Tiêu chí | Nguồn số |
|---|---|
| Điền sẵn từ hồ sơ **đúng**, đo bằng tỉ lệ người dân phải sửa lại ô đã điền sẵn | telemetry ô |
| Chiến dịch đẩy: tỉ lệ người nhận **thật sự đủ điều kiện** | cơ quan đối chiếu, không phải Govi |
| Không có khiếu nại về nhắc sai / nhắc thừa vượt ngưỡng | kênh phản hồi |
| Sổ kiểm toán predicate đầy đủ, không có nhóm khoá nào bị lọt | rà soát độc lập |

Chỉ số thứ hai chỉ cơ quan giữ dữ liệu đo được — đúng theo thiết kế §1.1, Govi không có
danh sách người nhận để mà tự chấm. Đây là cái giá phải trả cho kiến trúc bảo vệ riêng
tư, và là cái giá đúng.

---

## 5. Chi phí vận hành

### 5.1. Hạ tầng — **số thật, đang trả**

Từ [`govi-infra/README.md`](../govi-infra/README.md):

| Khoản | / tháng |
|---|---|
| VM `e2-custom-4-8192` (Singapore) | ~$99 |
| Đĩa `pd-balanced` 50GB | ~$5 |
| IP tĩnh | ~$3 |
| Artifact Registry, build | ~$2 |
| **Tổng** | **~$109** |

Một VM chạy tất cả: backend, portal, Keycloak, SigNoz, nginx/TLS — trên Docker Swarm.
Cloud Build có 2.500 phút miễn phí mỗi tháng, mức dùng của đội không chạm trần.

Con số này **không co giãn theo lượng người dùng ở quy mô hiện tại** và cũng **không đại
diện cho quy mô cổng**. Ở lưu lượng thật của cổng dịch vụ công thì kiến trúc một-VM phải
thiết kế lại (tách tầng, nhiều node, sẵn sàng cao) — đội chưa làm việc đó và không giả vờ
đã làm.

### 5.2. Suy luận LLM — **ƯỚC TÍNH, không phải số đo**

⚠️ **Đội chưa đo chi phí thật.** Chưa có bảng thống kê token, chưa đối chiếu hoá đơn.
Phần này là **đếm số lượt gọi model từ code** cộng với giả định nêu rõ. Thà nói vậy còn
hơn đưa một con số nghe chắc nịch mà không có gì đỡ.

**Đếm được chắc chắn từ code — mỗi lần bấm "Kiểm tra bằng AI":**

| Khâu | File | Số lượt gọi |
|---|---|---|
| Soát ngữ nghĩa toàn hồ sơ | `validate_service.py:_semantic_validate` | **1 lượt text** / hồ sơ |
| OCR giấy tờ **có template** (ví dụ CT01) | `document_templates.py` | **2 lượt VLM** / file (2 model để đồng thuận) |
| OCR giấy tờ **không template**: phân tích | `ocr_validate_service.py:_analyze_one_file` | 1 lượt VLM / file |
| OCR không template: router lập kế hoạch | `document_agent.py:_call_router` | 1 lượt text / file |
| OCR không template: extractor đọc theo kế hoạch | `document_agent.py:_call_extractor_vlm` | 1 lượt VLM / file |
| Dự phòng khi agent không trích được gì | `role_cross_check.py` | 0–1 lượt text / file |

**Cộng lại:**

- Hồ sơ tạm trú điển hình — 1 file CT01 (có template): **2 VLM + 1 text = 3 lượt model.**
- Hồ sơ không template, 1 file: **2 VLM + 1 text (router) + 1 text (ngữ nghĩa) = 4 lượt**,
  lên **5** nếu chạy dự phòng.
- Hồ sơ 3 giấy tờ không template: **~10–13 lượt.** Đây là ca đắt nhất.

**Giả định phải nêu rõ, chưa cái nào được kiểm chứng:**

1. Người dân bấm "Kiểm tra bằng AI" **trung bình hơn một lần** mỗi hồ sơ (sửa xong bấm
   lại). Đội **chưa đo** con số này — nếu là 2 lần thì mọi ước tính nhân đôi. Telemetry
   hiện có đủ dữ liệu để đo, chỉ là chưa dựng báo cáo.
2. Chi phí một lượt **VLM đọc ảnh scan** cao hơn một lượt text đáng kể (ảnh chiếm nhiều
   token đầu vào), nhưng **chưa quy ra tiền theo bảng giá FPT AI Marketplace**.
3. Chưa có cache. Cùng một file tải lại là gọi lại từ đầu.
4. Chưa có cắt tầng theo loại giấy tờ — hiện mọi file đi qua cùng một đường ống.

**Ba đường giảm chi phí đã nhìn thấy, chưa làm:**

- **Template hoá thêm giấy tờ.** Đường có template tốn 2 lượt VLM; đường không template
  tốn 3–4 lượt và một lượt trong đó là text router. Viết thêm template cho các giấy tờ
  phổ biến vừa rẻ hơn vừa **ổn định hơn** — ghi chú trong `_ocr_via_template` nói đúng
  điều đó: *"một lần VLM structured — ổn định hơn 3 lần gọi riêng"*.
- **Bỏ đồng thuận hai VLM khi đo được là không cần.** Hai model đang chạy để so khớp, tức
  gấp đôi chi phí OCR cho template. Nếu đo thấy model phụ hiếm khi sửa được model chính
  thì đây là chỗ cắt một nửa. **Phải đo trước khi cắt** — đúng cách đội đã làm với dense
  retrieval (giữ code, ghi số đo, không bật vì Recall@1 tụt 0.933 → 0.844).
- **Tầng thuần chặn trước.** Hồ sơ còn lỗi `error` ở tầng thuần thì **không gửi lên
  backend** (`content.js`, `if (!res.ready) return;`). Đây đã là cơ chế tiết kiệm đang
  chạy: lỗi rẻ tiền không bao giờ tốn một lượt model nào.

### 5.3. Việc chưa tính vào chi phí

Vận hành, trực sự cố, cập nhật khi cổng đổi giao diện, và **công thẩm định pháp lý** —
khoản cuối nhiều khả năng là khoản đắt nhất về công người, và nó không phải chi phí kỹ
thuật.

---

## 6. Rủi ro & việc chưa giải quyết

Mục này viết theo đúng nguyên tắc đã ghi trong `policy-radar-spec.md`: **nói ra giới hạn
trước khi bị hỏi.** Chủ động thừa nhận làm phần còn lại đáng tin hơn; bị bắt thóp thì mất
sạch uy tín — thứ đắt nhất của một sản phẩm nhà nước.

### 6.1. Bảo vệ dữ liệu cá nhân — Nghị định 13/2023/NĐ-CP

**Đội chưa chắc về hiện trạng pháp luật ở đây và đã ghi thẳng điều đó trong spec:**

> *"Hiện trạng pháp luật bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP và văn bản sau
> đó) — cơ sở pháp lý cho xử lý dữ liệu kiểu này. **Tôi không chắc về hiện trạng; phải tra.**"*
> — `policy-radar-spec.md` §11

Đây là câu tự viết cho mình, không phải cho ban giám khảo, và nó đứng nguyên.

**Cái đã làm được để giảm rủi ro, bất kể kết luận pháp lý ra sao:**

- Kiến trúc §1.1 khiến Govi **không giữ dữ liệu dân cư** ở đường đẩy.
- Telemetry Form Health thu **metadata tương tác, không thu nội dung ô** — xem
  [`telemetry-spec.md`](telemetry-spec.md). Biết "ô số định danh bị sửa 4 lần", không biết
  người đó điền số nào.
- Token xác thực siết tối thiểu: chỉ `sub`, `preferred_username`, `realm_access.roles`.
  Không email, không họ tên.

**Cái chưa làm:** rà soát pháp lý độc lập cho luồng OCR — ở đó Govi **thật sự** cầm ảnh
giấy tờ chứa dữ liệu cá nhân, dù là do người dân tự tải lên. Cơ sở pháp lý, thời gian
lưu, quyền xoá, ai là bên kiểm soát dữ liệu — **chưa có câu trả lời chính thức.** Đây là
việc phải xong **trước** đường (b), không phải trước đường (c).

Còn một mục đã tự ghi và chưa giải quyết: `profile.js` đang dùng `localStorage`, mà trang
cổng đọc được vùng đó. Đáng rà lại độc lập.

### 6.2. Trách nhiệm pháp lý khi AI soát sai

Hai chiều sai, hai hậu quả khác nhau:

- **Sai kiểu bỏ sót** (hồ sơ có lỗi mà Govi bảo sạch) → người dân nộp, bị trả lại, mất
  thời gian và **mất niềm tin vào cả cổng**, không riêng Govi.
- **Sai kiểu báo nhầm** (hồ sơ đúng mà Govi bảo sai) → người dân sửa thành sai, hoặc bỏ
  cuộc. Chiều này **nguy hiểm hơn** vì nó chủ động đẩy người ta đi sai.

**Cái đã cài để giảm:**

- Nhãn **"AI đọc được"** phân biệt dòng nào là luật, dòng nào là suy luận — người dân
  được biết mức độ chắc chắn khác nhau, có test bảo vệ ràng buộc này.
- **Enum đóng 15 mã lỗi** ép LLM chọn trong danh sách, khai ở tool schema chứ không phải
  lời dặn trong prompt — model **không có cách** trả về mã ngoài danh sách.
- `doc_required` cố ý là **warning chứ không phải error**: người dân có thể đã cầm giấy tờ
  trên tay mà chưa scan, chặn nộp vì thiếu file tải lên là chặn nhầm.
- **Govi không nộp thay và không quyết thay.** Nó là chỗ soạn & soát; quyết định thuộc
  cán bộ và hệ thống chuyên ngành.
- AI hỏng thì **nói thật**: *"Lần này Govi chưa đọc được giấy tờ bằng AI, nên cán bộ sẽ
  soát thủ công."*

**Cái chưa có:** một văn bản xác định trách nhiệm khi Govi soát sai và người dân chịu
thiệt. Không giải quyết được bằng code. Phải có trước đường (b), vì từ (b) trở đi người
dân sẽ hiểu Govi là một phần của cổng — và họ hiểu đúng.

### 6.3. Dữ liệu pháp lý chưa được cơ quan có thẩm quyền thẩm định

Rủi ro **lớn nhất và ít hào nhoáng nhất**.

Nội dung thủ tục, điều kiện, giấy tờ, lệ phí trong `forms.js` do đội tổng hợp từ văn bản
công khai. **Chưa cơ quan nào ký xác nhận.** Với một sản phẩm nói cho người dân biết phải
nộp gì, đây là rủi ro nghiêm trọng — không phải thiếu sót nhỏ.

Đội đã dựng ba hàng rào, và cả ba đều là hàng rào **tạm**:

1. **Không trích dẫn luật cho thứ chưa thẩm định.** Đây là lý do độ phủ lệch nhau:
   **135 thủ tục kê khai** nhưng chỉ **25 thủ tục tra cứu có trích dẫn**. Engine tra cứu
   đã hoàn chỉnh và data-driven — mở rộng là nạp thêm dữ liệu đã thẩm định, **không đụng
   một dòng code**. Giới hạn ở đây là nguyên tắc, không phải kỹ thuật.
2. **Từ chối trung thực khi không chắc.** Xem response thật ở [DEMO §6.3](DEMO.md#63-gọi-thẳng-backend-production):
   Govi trả `processUnavailableReason` nói rõ chưa đối chiếu được bản gốc Thông tư
   61/2025/TT-BCA nên **không hiển thị các bước**, thay vì bịa quy trình.
3. **Không bao giờ đoán luật** — nguyên tắc đã ghi trong spec, kèm danh sách cụ thể những
   thứ phải tra lại trước khi cài (cấu trúc số định danh có mã hoá năm sinh không, tuổi
   nghỉ hưu theo lộ trình Bộ luật Lao động 2019, mức phạt khi để giấy tờ quá hạn).

Hàng rào thật chỉ có một: **cơ quan có thẩm quyền thẩm định và chịu trách nhiệm về nội
dung.** Việc này phải bắt đầu từ giai đoạn tháng 3–6, vì nó chạy chậm nhất trong tất cả.

### 6.4. Số đo hiện tại do chính đội soạn

Recall@5 1.000, variant accuracy 0.909, từ chối gần kề 1.000 trên 100 ca — nhưng **alias
và câu hỏi cùng một nguồn**, nên lạc quan hơn thực tế người lạ gõ. **Chưa có bộ eval do
người ngoài đội soạn.** Xem [AI-SAFETY](AI-SAFETY.md).

---

## 7. Vì sao đội tin việc này khả thi

Không phải vì lạc quan. Vì **những thứ thường làm chết một dự án ở bước "đưa vào thật"
thì Govi đã đi qua rồi** — không phải trên slide, mà trên production đang chạy.

**Đã chạy thật, kiểm chứng được bằng `curl` trong [DEMO §6.3](DEMO.md#63-gọi-thẳng-backend-production):**

| Thứ thường chặn đường lên thật | Trạng thái | Bằng chứng trong repo |
|---|---|---|
| Xác thực thật, không phải mock | ✅ | Keycloak ROPC, RS256 ghim thuật toán, JWKS cache, đối chiếu `iss`/`aud`/`azp`/`typ` |
| Chốt chặn ở backend, không dựa vào ẩn nút | ✅ | `APIRouter(dependencies=[Depends(require_admin)])` → 401 thật |
| Quan trắc | ✅ | SigNoz + OpenTelemetry, backend **không có dòng code quan trắc nào** |
| CI/CD không có khoá dài hạn | ✅ | Workload Identity Federation, **không có service-account key** |
| Bí mật không nằm trong repo lẫn image | ✅ | Secret Manager, `.dockerignore` loại `.env` |
| Rollback tự động khi deploy hỏng | ✅ | Swarm `failure_action: rollback` |
| Test | ✅ | **397 test backend + 49 assertion extension**, tất cả xanh |
| Nhận diện được nhiều giao diện cổng | ✅ | 2 cổng khác hẳn nhau, không cấu hình tay |
| Giảm cấp thay vì chết khi thiếu AI | ✅ | mất khoá → về tầng thuần; mất dense → về BM25 |

Hai điểm đáng nói thêm, vì chúng nói về **cách đội làm việc** chứ không phải về tính năng:

**Đội đã bị production đổ một lần và rút ra quy trình.** Máy dev chạy Python 3.14, container
chạy 3.12; PEP 649 làm annotation được đánh giá trễ, nên một dòng chạy ngon ở local và
`TypeError` ngay lúc import ở 3.12. Swarm rollback, **CI vẫn báo xanh, không ai biết**.
Bài học đã viết vào `CLAUDE.md` kèm lệnh cụ thể phải chạy trước khi push. Đây là thứ chỉ
có khi đã vận hành thật.

**Đội đã tắt một tính năng của chính mình vì số đo nói vậy.** Dense retrieval cài xong đầy
đủ nhưng không nối vào production: trên 68 ca in-scope, để cross-encoder xếp lại làm
Recall@1 tụt 0.933 → 0.844. Code giữ nguyên kèm số đo, để bật khi corpus lớn hơn. Một đội
sẵn sàng không dùng thứ mình vừa xây, vì đo được là nó tệ hơn, là đội đưa được sản phẩm
vào chỗ thật.

**Còn thiếu gì để lên đường (b):** không phải một tính năng nào cả. Là một thoả thuận
kỹ thuật với đơn vị vận hành cổng, và một vòng rà soát pháp lý cho luồng OCR.

---

**Đọc tiếp:** [WHY-EMBED](WHY-EMBED.md) — vì sao chèn form vào cổng thật ·
[DEMO](DEMO.md) — làm thử trong 5 phút ·
[policy-radar-spec §2.1, §5.2](policy-radar-spec.md) — kiến trúc "giao câu hỏi" ·
[insight-spec §5](insight-spec.md) — đo hiệu quả bằng holdout ·
[govi-infra/README](../govi-infra/README.md) — hạ tầng và chi phí.
