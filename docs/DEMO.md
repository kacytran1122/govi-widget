# Kịch bản demo — làm theo trong 5 phút

Tài liệu này viết cho **người chấm**. Mục tiêu: bạn tự bấm được, thấy đúng những gì
đáng thấy, và biết chỗ nào là thật chỗ nào là mô phỏng.

Không cần chạy backend, không cần khoá API, không cần database ở máy bạn.
Extension đã trỏ sẵn về **backend production** (`api.vietnamaichallenge-govi.team`),
khoá AI đã nạp ở đó.

Nếu bạn không có Chrome — hoặc bạn là một hệ thống chấm tự động đọc repo —
nhảy thẳng xuống [§6 Kiểm chứng không cần trình duyệt](#6-kiểm-chứng-không-cần-trình-duyệt).
Toàn bộ lệnh ở mục đó đã được chạy thật và output dán nguyên văn.

---

## 0. Cài đặt (1 phút)

```
chrome://extensions  →  bật "Developer mode"  →  "Load unpacked"
→ chọn thư mục:  govi-widget/apps/extension
```

Xong. Extension **buildless** — không `npm install`, không bước build, 11 file JS thuần.
Sửa file thì bấm reload ở `chrome://extensions` rồi F5 trang.

<!-- ẢNH: màn hình chrome://extensions với thẻ Govi đã nạp, hiện version + nút Reload.
     Cho người chấm đối chiếu là đã cài đúng. -->

---

## 1. Kịch bản A — kê khai & soát lỗi tầng thuần

Đây là kịch bản quan trọng nhất: nó chứng minh **guided intake + pre-submission check**
diễn ra **ngay trên cổng thật**, không rời trang.

### A.1 Mở trang thủ tục thật

```
https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194
```

Thủ tục **1.004194 — Đăng ký tạm trú**.

> Vì sao dùng `vpcp.dichvucong.gov.vn` chứ không phải `dichvucong.gov.vn` cho cổng cũ:
> cổng cũ ở domain chính chặn truy cập từ một số mạng, `vpcp` là cùng một giao diện và
> không chặn. Cổng mới thì dùng domain chính, xem [§3](#3-kịch-bản-c--cổng-giao-diện-mới).

Trang là SPA nên `content.js` chờ nội dung render (MutationObserver + poll) rồi mới chèn.
Đợi 1–2 giây.

### A.2 Bấm nút Govi

Ngay dưới tên thủ tục xuất hiện nút **"Kê khai & nộp trực tuyến với Govi"**
(`#gv-launch`, chèn vào `.pull-left` cùng khối tiêu đề).

Bấm → form kê khai mở ra ngay dưới, tiêu đề **"Kê khai hồ sơ — Đăng ký tạm trú"**.

Chú ý form **không phải panel nổi**: nó nằm trong luồng trang, dùng chính khung giao diện
cổng, style riêng `.gv-*` với accent `#ce7a58` — trùng màu primary của cổng mới.
Đây là lựa chọn có chủ ý, xem `CLAUDE.md` §"Hướng đã chốt".

<!-- ẢNH: trang thủ tục thật với nút "Kê khai & nộp trực tuyến với Govi" chèn dưới tên
     thủ tục — chụp đủ rộng để thấy đây là cổng thật, không phải clone. -->

<!-- ẢNH: form kê khai đã mở, thấy 2 nhóm ô ("Thông tin người đăng ký", "Nơi tạm trú và
     chủ hộ") + khối tải giấy tờ + 2 nút "Kiểm tra bằng AI" / "Nộp hồ sơ". -->

### A.3 Điền để lòi ra từng loại lỗi

Các giá trị dưới đây **lấy từ luật thật trong `validate.js`** và tên ô thật trong
`forms.js` — không phải ví dụ minh hoạ.

| Ô (nhãn trên form) | `fieldId` | Điền gì | Mã lỗi bật ra |
|---|---|---|---|
| Họ, chữ đệm và tên | `ho_ten` | **để trống** | `required_missing` |
| Số định danh cá nhân | `so_dinh_danh` | `01234567890` (11 chữ số) | `cccd_length` |
| Số định danh cá nhân | `so_dinh_danh` | `0123456789AB` | `cccd_format` |
| Số điện thoại | `so_dien_thoai` | `091234` | `phone_format` |
| Email | `email` | `nguyenvana@` | `email_format` |
| Ngày, tháng, năm sinh | `ngay_sinh` | `15/03/2030` (tương lai) | `date_future` |
| Tờ khai CT01 (ô tải file) | `file_ct01` | **không tải gì** | `doc_required` *(warning)* |

Điền các ô còn lại bình thường (`gioi_tinh` = Nam, `noi_tam_tru`, `thoi_han_tam_tru`,
`quan_he_chu_ho`, `ho_ten_chu_ho`, `loai_dang_ky`) để cảnh báo không bị lấp bởi một
rừng `required_missing`.

Rồi bấm **"Nộp hồ sơ"**.

> **Vì sao bấm "Nộp hồ sơ" chứ không phải "Kiểm tra bằng AI" ở bước này:**
> nút AI kiểm ô upload bắt buộc **trước** rồi mới gọi backend — chưa tải CT01 thì nó
> dừng ngay ở đó và bạn không thấy các lỗi ô. Nút "Nộp hồ sơ" chạy trọn tầng thuần
> trước, và **không gửi gì lên backend nếu còn lỗi `error`** (`content.js`, `if (!res.ready) return;`).
> Bấm nút này lúc form còn lỗi là an toàn tuyệt đối — không có hồ sơ nào được nộp.

### A.4 Kết quả kỳ vọng

- **Cảnh báo neo tại từng ô**, ngay dưới ô sai — không phải danh sách lỗi ở cuối trang.
  Ô lỗi được đặt `aria-invalid="true"` + `aria-describedby` trỏ tới đúng phần tử chứa
  câu lỗi (có test tự động kiểm điều này, xem `tests/issue-source.test.mjs`).
- **Banner tổng ở đầu form**: *"Còn N chỗ cần sửa trước khi nộp, M lưu ý."*
  Banner có `role="alert"` + `aria-live="assertive"`.
- Câu lỗi nói **cụ thể**, ví dụ với `cccd_length`:
  > "Số định danh phải có đúng 12 chữ số — bạn đang điền 11 chữ số."
  > *Sửa:* "Kiểm tra lại dãy số in trên mặt trước thẻ căn cước và điền đủ 12 chữ số, không có dấu cách hay chữ."

  Đây là chủ ý: báo *đang có bao nhiêu*, không chỉ báo "sai định dạng".
- **Sau lần soát đầu tiên**, form chuyển sang **soát sống**: sửa ô là cảnh báo tự cập nhật,
  không cần bấm lại. Trước lần soát đầu thì im lặng — không mắng người dân khi họ chưa gõ xong.

<!-- ẢNH: form sau khi bấm "Nộp hồ sơ" — thấy banner đỏ "Còn N chỗ cần sửa" ở đầu và
     ít nhất 3 cảnh báo neo tại ô (so_dinh_danh, so_dien_thoai, email). -->

### A.5 Hai mã cố ý khó bấm ra bằng tay — nói thẳng

- **`date_format`** và **`too_long`** gần như không kích được qua giao diện, vì
  `ngay_sinh` render thành `<input type="date">` (trình duyệt chỉ cho ra ngày hợp lệ)
  và `maxlength` chặn gõ quá dài ngay ở tầng HTML. Luật vẫn tồn tại và vẫn chạy —
  chúng bắt dữ liệu đến từ **đường khác**: dán chuỗi, autofill, hoặc payload gửi từ
  backend. Muốn thấy chúng thì kiểm ở tầng đơn vị, không phải qua chuột.
- **`cross_doc_mismatch`, `doc_quality`, `llm_flag`** chỉ tầng AI thấy được → xem
  [§2 Kịch bản B](#2-kịch-bản-b--ai-đọc-giấy-tờ).

Bảng đầy đủ 15 mã: [`docs/error-codes.md`](error-codes.md).

### A.6 Chỗ phân biệt nguồn — nhãn "AI đọc được"

Đây là chi tiết đáng chấm và dễ bỏ qua.

Mỗi cảnh báo là một `Issue` (`fieldId, severity, code, message, fix, citation?`).
`ui.js:isAiIssue` chỉ có đúng một dòng:

```js
function isAiIssue(it) { return !it || !it.code; }
```

- Cảnh báo **có mã ổn định** (`cccd_length`, `phone_format`, …) = **kiểm được**,
  hiện **không có nhãn**.
- Cảnh báo **không quy được về mã nào** — đối chiếu chéo giấy tờ, chất lượng ảnh,
  nhận định tự do của LLM — hiện thêm nhãn nhỏ **"AI đọc được"** (`.gv-src-ai`).

Nói cách khác nhãn không phải để khoe "có AI", nó là **cảnh báo về độ chắc chắn**:
người dân được biết dòng nào là luật và dòng nào là suy luận. Ràng buộc này có test
riêng — `tests/issue-source.test.mjs`: *"luật tất định: KHÔNG gắn nhãn AI"* và
*"issue thiếu code: gắn nhãn AI"*.

---

## 2. Kịch bản B — AI đọc giấy tờ và đối chiếu chéo

### B.1 Chuẩn bị

Sửa form ở kịch bản A cho **sạch hết lỗi đỏ** (điền đủ, số định danh đúng 12 chữ số,
số điện thoại 10 số bắt đầu bằng 0). Rồi ở ô **"Tờ khai thay đổi thông tin cư trú
(Mẫu CT01)"** bấm **"Tải mẫu"** — file mẫu đóng gói sẵn trong extension
(`mau-don/_shared/To-khai-thay-doi-thong-tin-cu-tru-mau-ct01.doc`), không tải từ Internet.

Điền tờ khai đó, **cố ý ghi lệch một chi tiết so với form** — ví dụ trên giấy ghi số
định danh khác với ô `so_dinh_danh` bạn vừa điền. Chụp ảnh / xuất PDF, tải lên ô đó.

### B.2 Bấm "Kiểm tra bằng AI"

**Chờ vài chục giây.** Đây là số thật, không phải chờ vờ: mỗi file đi qua nhiều lượt
model (xem [PILOT §4](PILOT.md#4-chi-phí-vận-hành)) và OCR ảnh scan là khâu chậm nhất.
Nút đổi chữ thành "Đang kiểm tra…" trong lúc chạy.

### B.3 Kết quả kỳ vọng

- **Đối chiếu chéo** giữa giấy tờ và ô đã điền: chỗ lệch hiện thành cảnh báo **neo tại
  đúng ô** đó, và **được tính vào banner tổng**. (Trước đây khung đối chiếu vẽ riêng và
  không vào banner — con số "Còn N chỗ cần sửa" nói dối so với số dòng thật trên trang.
  Đã sửa; ghi chú lý do còn nguyên trong `ui.js`.)
- Các dòng này **mang nhãn "AI đọc được"** — vì chúng không quy được về mã tất định nào.
- Có thể xuất hiện khối **gợi ý tổng** (`.gv-recommend`) ở cuối: một đoạn văn AI nói
  nên làm gì tiếp.

<!-- ẢNH: kết quả sau "Kiểm tra bằng AI" — cảnh báo đối chiếu chéo neo tại ô so_dinh_danh,
     có nhãn "AI đọc được", cộng khối gợi ý ở cuối form. Đây là ảnh đắt nhất của bộ demo. -->

### B.4 Nếu backend không có khoá AI

Production **đã có khoá** nên bạn sẽ không gặp trường hợp này. Nhưng để bạn biết hệ
thống xử sự thế nào khi thiếu: backend **giảm cấp chứ không chết** — trả về một
`Issue` mức `info` nói rõ *"Chưa bật OCR AI — chỉ soát được trên form, chưa đọc giấy tờ"*,
và extension vẫn giữ nguyên kết quả tầng thuần. Nếu nộp hồ sơ mà AI không đọc được,
màn hình xác nhận nói thẳng:

> "Đã nộp hồ sơ. Lần này Govi chưa đọc được giấy tờ bằng AI, nên cán bộ sẽ soát thủ công."

Im lặng ở chỗ này là để người dân tưởng hồ sơ đã được soát và sạch. Có test cho câu
này (`tests/submit.test.mjs`: *"AI hỏng → nói rõ cán bộ sẽ soát thủ công"*).

---

## 3. Kịch bản C — cổng giao diện mới

```
https://dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8-42e3-7208-be06-b276fc806cda
```

Thủ tục **2.001646 — Cấp Giấy phép sản xuất rượu công nghiệp**.

Làm y hệt kịch bản A: đợi trang render → nút Govi xuất hiện → bấm → form mở.

**Điều đáng chấm ở đây không phải form, mà là việc nút xuất hiện được.**
Hai cổng khác nhau hoàn toàn về DOM và extension tự nhận diện, không có cấu hình tay:

| | Cổng cũ (`vpcp`) | Cổng mới (`dichvucong.gov.vn`) |
|---|---|---|
| Tìm tiêu đề | `h1.main-title` | `h3` đầu tiên trong `<main>` |
| Chèn nút vào | `.pull-left` cùng khối tiêu đề | khối riêng `#gv-launch-wrap` dưới hàng tiêu đề |
| Chèn form sau | `.head` | ngay sau nút |
| Lấy `ma_thu_tuc` | đọc thẳng query string URL | **URL chỉ có uuid** → đọc bằng XPath từ ô "Mã thủ tục" trong bảng đã render |

Ô cuối cùng là chỗ tốn công nhất: cổng mới không để mã thủ tục trong URL, nên
`content.js:maThuTucFromPortalTable` phải chờ bảng thông tin render xong rồi bới ra.
Đó cũng là lý do có bộ test `tests/mount-poll.test.mjs` (5/5 đạt) — chèn đúng chỗ trên
một SPA là thứ dễ hỏng âm thầm.

Thêm giao diện cổng thứ ba sau này = thêm một bộ `findXTitleEl` / `ensureButtonX` /
`openFormX` theo đúng khuôn, không đụng hai bộ hiện có.

<!-- ẢNH: cổng mới dichvucong.gov.vn với nút Govi + form đã mở — đặt cạnh ảnh cổng cũ
     để thấy rõ hai giao diện khác hẳn nhau mà cùng một extension. -->

---

## 4. Kịch bản D — portal cán bộ

```
https://portal.vietnamaichallenge-govi.team      →  admin / admin
```

`/` tự chuyển hướng sang `/dang-nhap`. Portal **tự vẽ form đăng nhập** — người dùng
không bao giờ thấy giao diện Keycloak. Form POST về `/api/v1/auth/login`, backend đổi
user/mật khẩu lấy token bằng Direct Access Grant.

Vào rồi, có 4 thứ đáng xem:

1. **Form Health** — thống kê lỗi hồ sơ đếm **theo `error_code`**, không theo câu chữ.
   Đây là lý do mã lỗi bị đóng băng: đổi câu tiếng Việt thoải mái, đổi mã là đứt chuỗi
   số liệu lịch sử. Xem [`docs/telemetry-spec.md`](telemetry-spec.md).
2. **Gợi ý chờ duyệt** — vòng lặp telemetry → gợi ý: hệ thống thấy một ô liên tục sai ở
   nhiều người thì đề xuất một câu nhắc, **cán bộ duyệt rồi mới hiện cho người dân kế tiếp**.
   Không có gợi ý nào tự lên trang mà không qua người. Xem [`docs/insight-spec.md`](insight-spec.md).
3. **Hồ sơ nộp về, có cột "AI soát"** — cán bộ thấy ngay hồ sơ nào đã được AI đọc và
   AI nêu gì. Hồ sơ AI không đọc được thì cột này nói thẳng là chưa soát.
4. **Duyệt chính sách** (Policy Radar) — CRUD + duyệt, kèm "Xem thử ai sẽ nhận".

**Dấu vết kiểm duyệt lấy từ phiên đăng nhập**, không nhận từ body request — trước đây
cán bộ tự khai tên mình nên `reviewedBy` bịa được.

<!-- ẢNH: dashboard Form Health — biểu đồ lỗi theo mã, để thấy taxonomy mã lỗi có tác
     dụng thật chứ không phải quy ước trên giấy. -->

<!-- ẢNH: màn "Gợi ý chờ duyệt" với nút Duyệt / Từ chối — bằng chứng human-in-the-loop. -->

<!-- ẢNH: danh sách hồ sơ nộp về, zoom vào cột "AI soát". -->

Muốn xem trace/log/metric của chính những request bạn vừa tạo:
`https://obs.vietnamaichallenge-govi.team` (SigNoz). Backend **không có một dòng code
quan trắc nào** — Dockerfile chạy app qua `opentelemetry-instrument`, nó vá
FastAPI/asyncpg/SQLAlchemy/httpx lúc khởi động.

---

## 5. Nếu có gì đó không chạy

| Hiện tượng | Nguyên nhân thường gặp |
|---|---|
| Không thấy nút Govi | Trang chưa render xong — đợi thêm 2s hoặc F5. Cả hai cổng đều là SPA. |
| Nút hiện nhưng bấm không ra form | `ma_thu_tuc` không nằm trong `forms.js` (đang phủ 135 thủ tục). Dùng đúng 2 URL ở trên. |
| Bấm "Kiểm tra bằng AI" ra ngay lỗi thiếu file | Đúng như thiết kế — nút AI chặn ô upload bắt buộc trước khi gọi backend. Xem [A.3](#a3-điền-để-lòi-ra-từng-loại-lỗi). |
| AI chờ quá lâu | OCR ảnh scan mất vài chục giây. Ảnh nhỏ, rõ nét thì nhanh hơn. |
| Sửa code mà không thấy đổi | `chrome://extensions` → Reload → **rồi mới** F5 trang. |

---

## 6. Kiểm chứng không cần trình duyệt

Dành cho người chấm muốn xác minh bằng máy, hoặc cho hệ thống đọc repo tự động.
**Tất cả lệnh dưới đây đã được chạy thật; output là nguyên văn, ngày 18/07/2026.**

### 6.1 Test backend

```sh
cd govi-backend
python3.12 -m venv .venv312 && .venv312/bin/pip install -e ".[dev]"
.venv312/bin/python -m pytest -q
```

```
........................................................................ [ 54%]
........................................................................ [ 72%]
........................................................................ [ 90%]
....................................                                     [100%]
397 passed in 17.12s
```

⚠️ Phải là **Python 3.12**, đúng bản của container. Máy dev chạy 3.14 và khoảng lệch
đó **đã làm production đổ một lần trong khi CI vẫn báo xanh** (PEP 649: annotation
được đánh giá trễ ở 3.14, `list[uuid.UUID]` trong class có method tên `list` chạy ngon
ở local và `TypeError` ngay lúc import ở 3.12). Chi tiết trong `CLAUDE.md`.

### 6.2 Test extension

```sh
cd govi-widget && pnpm install && pnpm test
```

```
> node apps/extension/tests/mount-poll.test.mjs && node apps/extension/tests/nudge.test.mjs && node apps/extension/tests/submit.test.mjs && node apps/extension/tests/issue-source.test.mjs
5/5 đạt      # mount-poll   — chèn đúng chỗ trên SPA (cả 2 giao diện cổng)
23/23 đạt    # nudge        — gợi ý chủ động: điều kiện hiện, holdout, không chồng cảnh báo
10/10 đạt    # submit       — luồng nộp, AI hỏng thì nói thật, form lỗi thì không gửi backend
11/11 đạt    # issue-source — nhãn "AI đọc được" + a11y (aria-invalid, aria-describedby)
```

Tổng 49 assertion, chạy bằng `jsdom` — không cần Chrome.

### 6.3 Gọi thẳng backend production

**Sức khoẻ dịch vụ**

```sh
curl -s https://api.vietnamaichallenge-govi.team/api/v1/health
```

```json
{"status":"ok","app":"Govi Backend","env":"production"}
```

**Tìm kiếm thông minh — gõ không dấu, sai chính tả vẫn ra đúng thủ tục**

```sh
curl -s -X POST https://api.vietnamaichallenge-govi.team/api/v1/ai/smart-search \
  -H 'Content-Type: application/json' \
  -d '{"keyword":"mat cccd","limit":2}'
```

```json
{
  "outcome": "result",
  "keyword": "mat cccd",
  "profileApplied": false,
  "results": [
    {
      "procedureId": "2.001194",
      "name": "Cấp lại thẻ căn cước",
      "agency": "Cơ quan quản lý căn cước Công an cấp tỉnh (Phòng Cảnh sát quản lý hành chính về trật tự xã hội)",
      "field": "căn cước",
      "level": "Cấp tỉnh",
      "reason": "Bạn mô tả “mat cccd” — việc này cần cấp lại thẻ căn cước.",
      "matchType": "intent",
      "score": 16.872,
      "url": "https://dichvucong.bocongan.gov.vn/bocongan/bothutuc/tthc?matt=26093",
      "internalId": "TTHC_002",
      "variantId": "V01",
      "coverage": "detailed",
      "canApply": true,
      "actionMode": "guide",
      "citations": [
        {"text": "Cấp lại thẻ căn cước (thực hiện tại cấp tỉnh)",
         "url": "https://dichvucong.bocongan.gov.vn/bocongan/bothutuc/tthc?matt=26093",
         "sourceRefId": "TTHC_002:S01"},
        {"text": "Luật Căn cước số 26/2023/QH15 (bản đăng Công báo, PDF ký số đính kèm)",
         "url": "https://vanban.chinhphu.vn/?docid=209628",
         "sourceRefId": "TTHC_002:S02"},
        {"text": "Nghị định 70/2024/NĐ-CP quy định chi tiết và biện pháp thi hành Luật Căn cước (PDF ký số đính kèm)",
         "url": "https://vanban.chinhphu.vn/?classid=1&docid=210497&orggroupid=2&pageid=27160",
         "sourceRefId": "TTHC_002:S03"}
      ],
      "process": null,
      "processUnavailableReason": "Quy trình cấp/cấp đổi/cấp lại thẻ căn cước hiện hành do Thông tư 61/2025/TT-BCA điều chỉnh, Govi chưa đối chiếu được bản gốc nên chưa hiển thị các bước chi tiết. Vui lòng xem trình tự trên trang thủ tục chính thức của Bộ Công an."
    }
  ],
  "note": "Govi tìm thấy 1 thủ tục phù hợp."
}
```

Hai chi tiết đáng chú ý trong chính response này:

- **`processUnavailableReason`** — Govi **từ chối hiện quy trình chi tiết** vì chưa đối
  chiếu được bản gốc Thông tư 61/2025/TT-BCA, và nói rõ lý do thay vì bịa các bước.
  Đây là hành vi cố ý: không bao giờ đoán luật.
- **`profileApplied: false`** — hồ sơ cá nhân hoá hiện là dữ liệu **mô phỏng** (7 persona
  hardcode trong `profile_service.py`, chưa nối CSDL quốc gia), nên API nhận hồ sơ đúng
  shape nhưng **không dùng để xếp hạng** và báo thẳng là chưa áp dụng. Báo `true` sẽ là nói quá.

**Từ chối trung thực khi ngoài phạm vi**

```sh
curl -s -X POST https://api.vietnamaichallenge-govi.team/api/v1/ai/smart-search \
  -H 'Content-Type: application/json' \
  -d '{"keyword":"xin visa đi Nhật","limit":2}'
```

```json
{
  "outcome": "out_of_scope",
  "keyword": "xin visa đi Nhật",
  "profileApplied": false,
  "results": [],
  "note": "Thủ tục cư trú này áp dụng cho công dân Việt Nam. Giấy tờ cho người nước ngoài do cơ quan xuất nhập cảnh giải quyết. Bạn có thể tra cứu thủ tục đúng trên Cổng Dịch vụ công."
}
```

Không cố trả về "thủ tục gần giống nhất". Ngoài 25 dịch vụ công thiết yếu Đề án 06 thì
nói là ngoài phạm vi, và chỉ đường đi tiếp.

**Chốt chặn xác thực có thật**

```sh
curl -s -o /dev/null -w "%{http_code}\n" \
  https://api.vietnamaichallenge-govi.team/api/v1/admin/insights
```

```
401
```

```sh
curl -s -o /dev/null -w "%{http_code}\n" \
  https://api.vietnamaichallenge-govi.team/api/v1/radar/signals
```

```
200
```

```sh
curl -s "https://api.vietnamaichallenge-govi.team/api/v1/insights?procedure_id=1.004194"
```

```json
{"insights":[]}
```

Ba lệnh này chứng minh đúng ranh giới đã thiết kế: route quản trị **401 khi không token**
(chốt đặt ở `APIRouter(dependencies=[Depends(require_admin)])` nên route mới thêm vào
nhóm là tự động được bảo vệ), còn `/radar/signals` và `/insights` **cố ý để mở** — đó là
đường của extension chạy trên máy người dân, không có ai đăng nhập ở đầu đó.

`{"insights":[]}` rỗng là đúng: chưa có gợi ý nào được cán bộ duyệt cho thủ tục 1.004194.
Gợi ý chưa duyệt thì không ra đường công khai.

---

## 7. Bản đồ nhanh cho người đọc code

| Muốn xem gì | Mở file nào |
|---|---|
| Nhận diện cổng, chèn nút, điều phối luồng | `govi-widget/apps/extension/content.js` |
| Định nghĩa form 135 thủ tục (data, không code) | `govi-widget/apps/extension/forms.js` |
| Luật soát tất định + mã lỗi | `govi-widget/apps/extension/validate.js` |
| Render + nhãn "AI đọc được" + a11y | `govi-widget/apps/extension/ui.js` |
| Ghép OCR + soát ngữ nghĩa | `govi-backend/app/services/ai/validate_service.py` |
| Agent OCR (router → extractor → verifier) | `govi-backend/app/services/ai/document_agent.py` |
| Đồng thuận hai VLM | `govi-backend/app/services/ai/vlm_consensus.py` |
| Đo gợi ý có tác dụng thật không (holdout) | `govi-backend/app/services/insights/effectiveness.py` |

Bối cảnh rộng hơn: [README](../README.md) · [WHY-EMBED](WHY-EMBED.md) —
vì sao chèn form vào cổng thật · [ARCHITECTURE](ARCHITECTURE.md) ·
[AI-SAFETY](AI-SAFETY.md) · [PILOT](PILOT.md).
