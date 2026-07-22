# Govi Telemetry — Spec đẩy dữ liệu tương tác về backend

> Bước 1 của tính năng **"Form Health Analytics"**: extension ghi lại *cách* người dân
> tương tác với form (không phải *nội dung* họ điền) và đẩy về backend, làm nguồn cho
> dashboard cải cách thủ tục sau này.
>
> Phạm vi file này: **chỉ đường đi của dữ liệu** (extension → backend → bảng). Dashboard
> và tầng gợi ý là bước sau, nhưng schema ở đây đã được thiết kế để đỡ trọn các metric đó
> (xem Phụ lục A) — sẽ không phải migrate lại.

## 0. Nguyên tắc bất di bất dịch

1. **KHÔNG BAO GIỜ gửi giá trị người dân điền.** Không `value`, không nội dung ô, không
   text tự do. Chỉ gửi *metadata*: field nào, sự kiện gì, bao lâu, lỗi loại gì (mã lỗi,
   không phải cái họ gõ). Đây là điểm bán trước ban giám khảo — *analytics không đụng PII*.
2. **Không bao giờ chặn UX.** Mọi lời gọi telemetry là fire-and-forget, bọc trong `try/catch`,
   backend chết thì im lặng bỏ qua. Người dân không được chậm một nhịp vì tính năng này.
3. **`session_id` ẩn danh, theo *phiên form* chứ không theo *người*.** Sinh mới mỗi lần
   form được mount. Không map tới danh tính, không cookie bền, không fingerprint.
4. **Chỉ đo được cái đã tách thành tín hiệu.** "Field gây rối" là suy luận ở tầng dashboard
   từ các tín hiệu thô dưới đây — extension không tự phán xét.

---

## 1. Event model

### 1.1. Envelope chung

Mọi event dùng chung khung này. Trường type-specific để `null`/vắng nếu không áp dụng.

```jsonc
{
  "event_id":     "uuid",     // client sinh — khoá dedup, chống double-count khi retry
  "session_id":   "uuid",     // ẩn danh, 1 phiên form = 1 id
  "procedure_id": "1.004194", // mã thủ tục (từ ma_thu_tuc)
  "type":         "field_error",
  "field_id":     "so_dinh_danh", // null với event mức-form
  "ts":           1721280000000,  // epoch ms phía client (giờ máy dân — chỉ tham khảo)

  // ——— type-specific (optional) ———
  "error_code":   "cccd_length",
  "severity":     "error",        // error | warning | info
  "duration_ms":  8200,
  "edit_count":   4,
  "meta":         { "issue_count": 3, "ready": false } // object nhỏ, KHÔNG chứa value
}
```

Ràng buộc kích thước (backend enforce, xem §3.4): `error_code` ≤ 40 ký tự, mọi string
value trong `meta` ≤ 120 ký tự, `meta` ≤ 10 khoá. Cắt/loại field lạ.

### 1.2. Danh mục `type` (v1)

| `type`          | mức    | field_id | trường kèm                                     | bắn khi |
|-----------------|--------|----------|------------------------------------------------|---------|
| `form_open`     | form   | null     | —                                              | form Govi mount xong. **Denominator số phiên.** |
| `field_dwell`   | field  | có       | `duration_ms`, `meta.first_input_ms`, `edit_count`, `meta.empty_on_blur` | mỗi lần rời (`blur`) một field |
| `hint_open`     | field  | có       | —                                              | người dân mở gợi ý (dấu `?`) của field |
| `validate_run`  | form   | null     | `meta.issue_count`, `meta.ready`               | mỗi lần bấm "Soát với Govi" / gọi `/validate` |
| `field_error`   | field  | có       | `error_code`, `severity`                       | **mỗi `Issue`** trả về từ validate (1 issue = 1 event) |
| `field_abandon` | field  | có       | `meta.reached_ready`                           | field đang focus lúc rời trang mà chưa `form_handoff` |
| `form_handoff`  | form   | null     | —                                              | bấm nút nộp/handoff sang cổng chuyên ngành sau khi `ready`. **Terminal thành công.** |

> **Tối thiểu để có dashboard v0:** chỉ cần `form_open` + `field_error` + `field_abandon`.
> Bốn loại còn lại làm heatmap giàu hơn, nhưng đều rẻ nên gom luôn trong v1.

### 1.3. `error_code` — taxonomy ổn định

`field_error` cần **mã lỗi ổn định** để đếm & so sánh theo thời gian — không được phụ thuộc
vào câu `message` (câu chữ có thể đổi). Vì luật soát là tất định (`apps/extension/validate.js`),
mỗi luật gắn một `code`:

Taxonomy **đóng** — nguồn sự thật là `docs/error-codes.md`, bảng dưới đây chép lại cho
tiện đọc. Thêm mã mới phải cập nhật đồng thời 4 nơi (xem cuối mục), nếu không dashboard
hiện mã trần hoặc model tự chế mã.

| `error_code`         | nghĩa | sinh ở tầng |
|----------------------|-------|-------------|
| `required_missing`   | field bắt buộc bị bỏ trống | thuần |
| `cccd_length`        | số định danh không đủ 12 chữ số | thuần |
| `cccd_format`        | số định danh chứa ký tự không phải số | thuần |
| `date_format`        | ngày sai định dạng | thuần |
| `date_future`        | ngày trong tương lai (vd ngày sinh) | thuần |
| `phone_format`       | SĐT sai định dạng/độ dài | thuần |
| `email_format`       | email sai định dạng | thuần |
| `number_format`      | ô số nhưng điền không phải số | thuần |
| `number_negative`    | ô số nhận giá trị âm | thuần |
| `pattern_mismatch`   | không khớp `pattern` khai trong `forms.js` | thuần |
| `too_long`           | vượt `maxlength` | thuần |
| `doc_required`       | giấy tờ bắt buộc chưa tải lên | thuần |
| `cross_doc_mismatch` | giấy tờ mâu thuẫn với phần đã khai | AI (OCR, `scope=cross_check`) |
| `doc_quality`        | lỗi nội tại của giấy tờ (mờ, thiếu chữ ký, sai mẫu) | AI (OCR, `scope=internal`) |
| `llm_flag`           | AI nêu nhưng không map được về mã nào ở trên | AI |

> `phone_prefix` và `select_invalid` **đã bỏ khỏi taxonomy**: không luật nào ở tầng thuần
> sinh ra chúng (SĐT chỉ soát một luật gộp; `select` render bằng `<select>` nên không thể
> chọn ngoài options). Giữ mã không ai bắn chỉ làm người đọc dashboard tưởng có mà chưa thấy.

**Đã cài (2026-07-18):**
- `docs/error-codes.md` — bảng mã đầy đủ, nguồn sự thật của taxonomy.
- `Issue` (`govi-backend/app/schemas/common.py`) — có `code`.
- `apps/extension/validate.js` — mọi `push()` gán mã; `push(fieldId, severity, code, message, fix)`.
- `validate_service.py` — `_ISSUE_CODES` là **enum đóng** trong tool schema, ép model chọn
  trong danh sách thay vì tự nghĩ mã.
- `ocr_validate_service.py` — suy mã từ `scope` model đã trả (`_SCOPE_TO_CODE`), không thêm
  trường mới vào prompt đang chạy tốt.

**Thêm mã mới = sửa 4 nơi:** `docs/error-codes.md` → `validate.js` → `_ISSUE_CODES` →
`govi-portal/features/form-health/labels.ts` (cả `ERROR_LABELS` lẫn `ERROR_SHORT_LABELS`).

Extension đọc `issue.code` để lấp `error_code`; nếu thiếu → `"llm_flag"`.

---

## 2. Phía extension

### 2.1. Vòng đời & gom batch

- **Session:** sinh `session_id = crypto.randomUUID()` khi mount form; giữ trong bộ nhớ tab.
  Reload trang = phiên mới (chấp nhận được cho analytics).
- **Buffer:** đẩy event vào một mảng in-memory. **Flush** khi: (a) `focusout` một field
  (debounce ~1s), (b) `validate_run`/`form_handoff` xảy ra, (c) `visibilitychange → hidden`
  hoặc `pagehide` (bắt lúc rời trang — quan trọng cho `field_abandon`).
- **Gửi — QUA background service worker, KHÔNG sendBeacon trực tiếp.** Trang cổng có CSP
  (`connect-src`) chặn kết nối lạ từ content script; đường đi chuẩn MV3 của repo này là
  `content → chrome.runtime.sendMessage({type:"GOVI_TELEMETRY", events}) → background.js fetch`
  (background không bị CSP trang ràng buộc, chỉ cần `host_permissions`). SW sống độc lập với
  trang nên vẫn gửi được cả khi trang đang đóng — thay thế tốt cho sendBeacon.
- **Lỗi/không có context:** bọc `try/catch`, nuốt `chrome.runtime.lastError`; bỏ, không retry
  vô hạn, không chặn gì.
- **`field_abandon`:** khi `pagehide`, nếu phiên chưa `form_handoff` → phát 1 `field_abandon`
  cho field chạm cuối cùng. (Chỉ `pagehide`, không phát khi `visibilitychange` để tránh báo
  nhầm lúc người dân chỉ chuyển tab.)
- **`hint_open` — HOÃN:** hint hiện là text tĩnh (`.gv-hint`), không có nút mở để bắt sự kiện.
  Sẽ thêm khi hint thành tương tác (nút `?`). 6 loại còn lại đủ dựng dashboard v1.

### 2.2. Cấu hình & tắt mở

- `GOVI.config = { telemetry: true, endpoint: "https://<backend>/api/v1/telemetry/events" }`
  (đặt trong một file config nhỏ hoặc đầu `content.js`). `telemetry:false` → no-op hoàn toàn.
- `endpoint` phải nằm trong `host_permissions` của `manifest.json` (thêm domain backend).
- Toàn bộ code telemetry gom vào **một module riêng** (vd `telemetry.js`, nạp trước `content.js`),
  phơi `GOVI.telemetry.track(evt)` + `GOVI.telemetry.flush()`. `content.js` chỉ gọi, không tự lo HTTP.

### 2.3. Điểm móc (đọc `data-govi-field`)

Vì mọi input đã có `data-govi-field`, listener gắn ở tầng container theo delegation:
`focusin`/`focusout` → dwell + first-input + edit-count; click nút hint → `hint_open`; kết quả
`/validate` → duyệt `issues[]` phát `field_error` + 1 `validate_run`.

---

## 3. Phía backend (FastAPI + Postgres)

Theo đúng khuôn template `Submission` (model → repository → service → router).

### 3.1. Bảng `field_events`

```python
class FieldEvent(SQLModel, table=True):
    __tablename__ = "field_events"

    id: uuid.UUID          # PK nội bộ
    event_id: uuid.UUID    # từ client, UNIQUE — dedup
    session_id: uuid.UUID  # index
    procedure_id: str      # index
    field_id: str | None
    type: str              # index — enum ở tầng app, không ràng buộc DB
    error_code: str | None
    severity: str | None
    duration_ms: int | None
    edit_count: int | None
    meta: dict             # JSON, mặc định {}
    client_ts: int | None  # epoch ms phía client (tham khảo)
    created_at: datetime   # server time — mốc thời gian đáng tin để group theo ngày
```

**Index:** `event_id` (unique), `(procedure_id, field_id)`, `(procedure_id, type)`, `created_at`.
Insert đụng `event_id` trùng → bỏ qua (`ON CONFLICT DO NOTHING`), đảm bảo idempotent.

> Lưu **raw events**, aggregate lúc query. Volume demo thấp, Postgres `GROUP BY` thừa sức;
> đổi lấy sự linh hoạt khi dashboard cần cắt lát mới mà không phải đổi cách ghi.

### 3.2. Endpoint ingest

```
POST /api/v1/telemetry/events
Content-Type: application/json

{ "events": [ Event, ... ] }        // batch, tối đa 50 event/lần

→ 202 Accepted
{ "accepted": 12 }                   // số event ghi thật (sau dedup + validate)
```

- **Bất đồng bộ, không auth** (telemetry công khai). Không trả lỗi 4xx cho event lẻ hỏng —
  bỏ event hỏng, vẫn nhận phần còn lại (analytics chịu được mất mát, không chịu được chặn UX).
- **CORS:** cho origin cổng (`*.dichvucong.gov.vn`, `vpcp.dichvucong.gov.vn`). `sendBeacon`
  gửi `application/json` là "non-simple" request → backend phải trả preflight `OPTIONS` đúng.

### 3.3. Validate & làm sạch (Pydantic/SQLModel schema)

- `type` phải thuộc enum đã biết; khác → bỏ event.
- `severity` ∈ {error,warning,info} hoặc null.
- Ép kiểu số; âm/quá lớn → clamp hoặc bỏ.
- `procedure_id`, `field_id`, `error_code`: strip, cắt độ dài (§1.1). Loại mọi khoá lạ trong `meta`.
- **Không** tin `client_ts` cho phân tích theo thời gian → luôn dùng `created_at` (server).

### 3.4. Chống lạm dụng (endpoint public)

Đây là điểm phải thành thật ghi ra: ingest không auth ⇒ có thể bị bơm event giả làm nhiễu dashboard.
Mức demo áp các chốt nhẹ, không cố chống bot triệt để:

- Cap body size (vd 32KB) và ≤ 50 event/request (từ chối cả batch nếu vượt).
- Rate-limit thô theo IP (vd token bucket in-memory / Redis nếu có).
- Dedup theo `event_id` (đã có) chặn double-count vô tình.
- **Không lưu IP** vào bảng (chỉ dùng thoáng qua để rate-limit). Nếu cần lưu, hash + truncate.
- *Ghi chú tương lai:* extension có thể đính một token ký nhẹ để phân biệt traffic thật —
  ngoài phạm vi bước này.

---

## 4. Định nghĩa Done cho bước này

- [ ] `IssueSchema` có `code`; `rules.ts` gán code theo §1.3; LLM issue → `llm_flag`.
- [ ] `telemetry.js` trong extension: buffer + `sendBeacon` + config tắt/mở; nạp trong manifest
      trước `content.js`; thêm `host_permissions` domain backend.
- [ ] `content.js` phát đủ 7 loại event ở §1.2 qua `GOVI.telemetry.track`.
- [ ] Backend: model `FieldEvent` + migration Alembic + repository + service + router
      `POST /api/v1/telemetry/events`, dedup + validate + CORS + cap.
- [ ] **Kiểm chứng end-to-end:** mở form trên trang thật → điền sai vài ô → soát → rời trang;
      query `field_events` thấy đúng chuỗi `form_open → field_dwell → field_error → field_abandon`,
      **và không có bất kỳ giá trị người dân nào lọt vào bảng** (kiểm bằng mắt + grep meta).
- [ ] Không có regression UX: tắt backend, form vẫn chạy mượt như thường.

---

## Phụ lục A — Metric dashboard sẽ suy ra (để soi lại schema đã đủ chưa)

| Metric (bước sau) | Suy từ |
|---|---|
| Số phiên / thủ tục | count distinct `session_id` where `type=form_open` |
| Tỷ lệ lỗi field | `field_error` của field ÷ số phiên có chạm field (`field_dwell` tồn tại) |
| Lỗi phổ biến nhất của field | `field_error` group by `field_id, error_code` |
| Điểm bỏ cuộc | `field_abandon` group by `field_id` |
| Tỷ lệ hoàn tất | phiên có `form_handoff` ÷ phiên có `form_open` |
| Thời gian ngập ngừng | avg `duration_ms` / `first_input_ms` của `field_dwell` |
| Field cần viết lại label | `hint_open` cao + `first_input_ms` cao |
| **Friction Score / thủ tục** | hàm tổng hợp completion + avg errors + abandonment |

→ Mọi metric trên đều rút được từ 7 event-type + `created_at`. Schema **đủ**; không nợ migration.

## Phụ lục B — Quyết định đã chốt

1. **Consent/thông báo:** ✅ Bật telemetry **mặc định, không thông báo**. Đã ẩn danh + không
   PII nên rủi ro thấp; demo giữ đơn giản.
2. **Endpoint:** ✅ Dev dùng `http://localhost:8000/api/v1/telemetry/events`. Để trong
   `GOVI.config.endpoint` để đổi một chỗ; `host_permissions` khai `http://localhost:8000/*`
   (đổi sang domain thật khi deploy).
3. **`field_dwell`:** ✅ **Mỗi lần `blur` một event** — giữ đúng tín hiệu do dự (nhảy qua lại
   nhiều = phân vân). Chấp nhận sinh nhiều event.
