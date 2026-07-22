# Govi Insights — "Cứu người dân ngay trong phiên"

> Tính năng **A** của module Form Health: telemetry hiện chảy một chiều (người dân →
> bảng → biểu đồ → hết). Spec này đóng vòng lặp — dữ liệu quay ngược lại **giúp chính
> người dân tiếp theo**, ngay lúc họ đang ngập ngừng trên một ô.
>
> Nền tảng: `docs/telemetry-spec.md` (bảng `field_events` đã chạy thật). Tính năng này
> **không đổi gì** ở đường ghi telemetry, chỉ thêm một đường đọc mới.
>
> **Hai đồng hồ tách rời, đây là ý tưởng cốt lõi của cả spec:**
> - *Lúc rảnh* (job nền): AI đọc telemetry đám đông → sinh gợi ý → cán bộ duyệt.
> - *Lúc chạy* (phiên người dân): extension đọc gợi ý **đã cache**, **không gọi AI**.
>
> Hai đồng hồ này không bao giờ chạm nhau trong thời gian thực. Đó vừa là lý do tính
> năng khả thi ở quy mô lớn, vừa là lý do nó không vi phạm nguyên tắc riêng tư (§0.2).

---

## 0. Nguyên tắc bất di bất dịch

1. **KHÔNG gọi LLM trong phiên người dân.** Mọi nội dung hiện ra đã được sinh sẵn, duyệt
   sẵn, cache sẵn. Lúc chạy chỉ là đọc biến trong RAM. Vi phạm điều này là hỏng cả ba thứ:
   độ trễ, chi phí, và điều 2.
2. **Vẫn KHÔNG BAO GIỜ gửi giá trị người dân điền.** Kế thừa nguyên vẹn `telemetry-spec` §0.1.
   Hệ quả trực tiếp: **không có cá nhân hoá theo nội dung**. Cá nhân hoá chỉ ở mức *ô nào,
   ngưỡng bao nhiêu, cụm lỗi nào* — đều là thống kê ẩn danh của đám đông.
3. **AI không được sinh số.** Mọi con số hiện cho người dân (%, giây, số lần) do **SQL tính**,
   LLM chỉ viết chữ. Xem §1.3. Đây là chốt chặn chống bịa thống kê — thứ nguy hiểm nhất khi
   đưa AI vào một sản phẩm của nhà nước.
4. **Không có gì tự lên sóng.** Insight do AI sinh ra ở trạng thái `draft`. Chỉ `approved`
   mới tới tay người dân. Cùng bất biến với `Policy` trong `policy-radar-spec` §0.1.
5. **Không đủ dữ liệu thì im lặng.** Dưới ngưỡng §2.2 thì không sinh gì cả. Một dashboard
   tự tin sai một lần là mất uy tín vĩnh viễn — thà trống còn hơn bịa.
6. **Không bao giờ chặn UX.** Nạp insight lỗi, backend chết, không có mạng → form chạy y như
   cũ. Fire-and-forget, bọc `try/catch`, im lặng bỏ qua.
7. **Tối đa 1 gợi ý mỗi phiên.** Can thiệp khi người ta đang suy nghĩ là con dao hai lưỡi.
   Thà bỏ sót còn hơn làm người dân thấy bị theo dõi.

---

## 0.5. Điều kiện tiên quyết — ✅ ĐÃ XONG

Tính năng này đọc `error_code` làm tín hiệu chính, và ống dẫn đó từng hỏng: mọi
`error_code` trong DB đều rơi về `llm_flag`. **Đã sửa xong cả ba chỗ:**

| Nơi | Tình trạng |
|---|---|
| `docs/error-codes.md` | ✅ bảng mã đầy đủ — nguồn sự thật của taxonomy |
| `apps/extension/validate.js:88-89` | ✅ `push(fieldId, severity, code, message, fix)` — mã lỗi bắt buộc với mọi luật |
| `govi-backend/app/services/ai/validate_service.py:68` | ✅ tool schema `report_issues` đã khai `code` |
| `govi-backend/app/schemas/common.py:38` | ✅ `Issue.code: str \| None` |
| `apps/extension/telemetry.js:162` | `it.code \|\| "llm_flag"` — giờ chỉ issue từ LLM mới rơi vào nhánh sau, đúng thiết kế |

Còn lại đúng một việc **kiểm chứng bằng dữ liệu thật**, không phải việc viết code:
- [ ] Query `field_events` xác nhận `error_code` đã đa dạng ngoài production.

Xây tính năng này lên một cột dữ liệu đã sập nghĩa là AI sẽ sinh insight từ hư không.

---

## 1. Mô hình dữ liệu

### 1.1. Hình dạng một `Insight`

Một bản ghi = **một gợi ý cho một ô của một thủ tục**. Khoá tự nhiên: `(procedure_id, field_id)`.

```jsonc
{
  "id": "uuid",
  "procedureId": "1.004194",
  "fieldId": "quan_he_chu_ho",
  "status": "approved",              // draft | approved | rejected | retired

  // ——— Phần hiện cho người dân ———
  "statPrefix": "41% người dân sửa lại ô này ít nhất 2 lần",  // SQL sinh (§1.3)
  "body": "Ghi đúng quan hệ thực tế với người đứng tên hộ khẩu nơi bạn ở — không phải người cho thuê.",
  "examples": ["Người thuê nhà", "Con", "Cháu"],
  "warning": "Nếu bạn ghi \"Người thuê nhà\", hồ sơ CẦN thêm \"Giấy tờ chứng minh chỗ ở hợp pháp\".",
  "relatedFieldId": "file_cho_o",    // ô liên quan — extension tô sáng khi người dân đọc xong
  "citation": { "text": "Luật Cư trú 2020, Điều 27", "url": "https://..." },

  // ——— Điều khiển hành vi ———
  "triggerIdleMs": 11000,            // ngập ngừng bao lâu thì hiện (§3.2)

  // ——— Phần CHỈ cán bộ thấy, KHÔNG gửi extension ———
  "evidence": {
    "sessionsAnalyzed": 214,
    "p90DwellMs": 18400,
    "avgEditCount": 2.7,
    "repeatEditRate": 0.41,
    "errorRate": 0.08,
    "abandonRate": 0.12,
    "topErrorCode": "required_missing",
    "windowDays": 90
  },
  "model": "Qwen2.5-VL-7B-Instruct",
  "generatedAt": "2026-07-18T03:00:00Z",
  "reviewedBy": "nguyen.van.a",
  "reviewedAt": "2026-07-18T09:12:00Z"
}
```

### 1.2. Vòng đời

```
      (job phân tích sinh ra)
              ↓
           draft ──── cán bộ từ chối ───→ rejected
              │                              │
      cán bộ duyệt                    job chạy lại: KHÔNG sinh lại
              ↓                        (tránh dí cùng một gợi ý mãi)
          approved ──── evidence đổi nhiều / cán bộ gỡ ───→ retired
              │
     extension đọc thấy
```

- **Chỉ `approved` được trả qua endpoint công khai.** Thực thi bằng filter trong repository,
  không dựa vào tầng gọi nhớ lọc — cùng cách `PolicyRepository` làm.
- `rejected` **được nhớ vĩnh viễn**: job phân tích bỏ qua cặp `(procedure_id, field_id)` đã bị
  từ chối, trừ khi cán bộ chủ động mở lại. Không có điều này thì mỗi đêm cán bộ lại thấy đúng
  gợi ý mình vừa gạt đi.
- `retired`: gợi ý cũ khi evidence đổi đáng kể (§5) hoặc bị gỡ tay. Giữ lại để đối chiếu
  before/after, không xoá.

**Mỗi cặp `(procedure_id, field_id)` chỉ có tối đa MỘT bản ghi `approved`** tại một thời điểm —
ràng buộc bằng partial unique index (§2.1).

### 1.3. BẤT BIẾN: số do SQL, chữ do LLM

Đây là nguyên tắc quan trọng nhất về mặt kỹ thuật của spec này.

| Trường | Ai sinh | Vì sao |
|---|---|---|
| `statPrefix` | **SQL + template Python** | LLM bịa số rất giỏi và rất tự tin. Không bao giờ để nó chạm vào thống kê. |
| `triggerIdleMs` | **SQL** (từ p90 dwell) | như trên |
| `evidence.*` | **SQL** | như trên |
| `body`, `examples`, `warning`, `relatedFieldId`, `citation` | **LLM** | đây là việc LLM làm tốt: diễn đạt, suy ràng buộc chéo từ `forms.js`, tra căn cứ |

Prompt (Phụ lục B) **không đưa số nào vào phần yêu cầu viết chữ** — LLM nhận mô tả định tính
("ô này người dân hay sửa đi sửa lại"), không nhận "41%". Nó không có cơ hội trích dẫn sai
một con số vì nó không thấy con số nào.

`statPrefix` sinh bằng template thuần:

```python
# app/services/insights/stat_text.py — HÀM THUẦN, không gọi AI.
def stat_prefix(ev: Evidence) -> str:
    if ev.repeat_edit_rate >= 0.30:
        return f"{ev.repeat_edit_rate:.0%} người dân sửa lại ô này ít nhất 2 lần"
    if ev.error_rate >= 0.25:
        return f"{ev.error_rate:.0%} hồ sơ bị báo lỗi ở ô này"
    if ev.abandon_rate >= 0.10:
        return f"{ev.abandon_rate:.0%} người dân dừng lại ở đúng ô này"
    return f"Ô này người dân thường mất {ev.p90_dwell_ms / 1000:.0f} giây để điền xong"
```

---

## 2. Backend (`govi-backend`)

> **Toàn bộ nghiệp vụ nằm ở đây.** Portal chỉ là FE gọi API — xem §4 và ghi chú kiến trúc ở đó.

Bám khuôn module nhiều tầng của `radar`: thư mục `app/services/insights/` với `__init__.py`
chỉ chứa docstring bản đồ kiến trúc, các file logic là **hàm thuần nhận `today` tiêm vào**,
class service điều phối ở file cuối.

### 2.1. Bảng `field_insights`

```python
# app/models/field_insight.py
class FieldInsight(SQLModel, table=True):
    __tablename__ = "field_insights"
    __table_args__ = (
        # Mỗi ô chỉ có tối đa MỘT gợi ý đang phát sóng. Partial index — bản draft/
        # rejected/retired cũ vẫn nằm cạnh nhau được để đối chiếu lịch sử.
        Index(
            "uq_field_insights_live",
            "procedure_id", "field_id",
            unique=True,
            postgresql_where=text("status = 'approved'"),
        ),
        Index("ix_field_insights_procedure_status", "procedure_id", "status"),
        Index("ix_field_insights_status_created", "status", "created_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    procedure_id: str = Field(index=True)
    field_id: str
    status: str = Field(default="draft")

    stat_prefix: str
    body: str
    examples: list = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    warning: str | None = Field(default=None)
    related_field_id: str | None = Field(default=None)
    citation: dict | None = Field(default=None, sa_column=Column(JSON))

    trigger_idle_ms: int

    evidence: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    model: str = Field(default="")
    generated_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True))
    )
    reviewed_by: str | None = Field(default=None)
    reviewed_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True))
    )
    review_note: str | None = Field(default=None)

    created_at: datetime | None = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True), server_default=func.now(), nullable=False),
    )
    updated_at: datetime | None = Field(
        default=None,
        sa_column=Column(
            DateTime(timezone=True),
            server_default=func.now(), onupdate=func.now(), nullable=False,
        ),
    )
```

Đăng ký vào `app/models/__init__.py`. Migration `alembic/versions/0003_create_field_insights.py`
với `down_revision = "0002_create_policies"` (đã có `0002` của Policy Radar chen vào trước).

> ⚠️ **`uq_field_insights_live` CỐ Ý chỉ nằm trong Alembic, KHÔNG khai trong model.**
>
> SQLAlchemy tạo index trên mọi dialect, còn `postgresql_where` thì chỉ Postgres hiểu. Test
> chạy SQLite qua `create_all` sẽ nhận một unique index **toàn phần** trên
> `(procedure_id, field_id)` — chặn luôn việc giữ lịch sử draft/rejected/retired của cùng
> một ô, thứ mà thiết kế này cần. Hậu quả tệ hơn cả test đỏ: **schema lúc test khác schema
> lúc chạy thật**.
>
> Alembic chỉ chạy trên Postgres nên đặt ràng buộc ở đó là đúng chỗ. Bất biến "một bản phát
> sóng" do `InsightService.approve` thực thi (retire bản cũ trước, cùng transaction); DB chỉ
> là lớp chắn cuối. Test `test_duyet_ban_moi_thi_retire_ban_cu` là thứ duy nhất bắt được nếu
> tầng service sai — chính nó đã phát hiện ra vấn đề này.

### 2.2. Chọn ứng viên — ngưỡng và tín hiệu

Chạy trên `field_events`, cửa sổ mặc định **90 ngày**, group theo `(procedure_id, field_id)`.

```sql
-- app/services/insights/candidates.py — truy vấn duy nhất chạm field_events.
SELECT
  procedure_id,
  field_id,
  count(DISTINCT session_id) FILTER (WHERE type = 'field_dwell')          AS sessions_touched,
  percentile_cont(0.9) WITHIN GROUP (ORDER BY duration_ms)
      FILTER (WHERE type = 'field_dwell')                                 AS p90_dwell_ms,
  avg(edit_count) FILTER (WHERE type = 'field_dwell')                     AS avg_edit_count,
  avg((edit_count >= 2)::int) FILTER (WHERE type = 'field_dwell')         AS repeat_edit_rate,
  count(*) FILTER (WHERE type = 'field_error')                            AS errors,
  count(*) FILTER (WHERE type = 'field_abandon')                          AS abandons,
  mode() WITHIN GROUP (ORDER BY error_code)
      FILTER (WHERE type = 'field_error')                                 AS top_error_code
FROM field_events
WHERE created_at >= :since AND field_id IS NOT NULL
GROUP BY procedure_id, field_id
HAVING count(DISTINCT session_id) FILTER (WHERE type = 'field_dwell') >= :min_sessions
```

**Ngưỡng (khai trong `config.py`, đổi được theo môi trường):**

| Setting | Mặc định | Ý nghĩa |
|---|---|---|
| `insight_lookback_days` | `90` | cửa sổ phân tích |
| `insight_min_sessions` | `30` | **dưới ngưỡng này không sinh gì** (§0.5) |
| `insight_max_per_run` | `20` | trần số lần gọi LLM một lượt — chặn hoá đơn bất ngờ |
| `insight_holdout_rate` | `0.10` | tỉ lệ nín gợi ý để đo hiệu quả (§5) |

**Điều kiện "ô này cần cứu"** — thoả **bất kỳ** điều nào (hàm thuần, test được):

```python
def needs_help(ev: Evidence) -> bool:
    return (
        ev.repeat_edit_rate >= 0.30      # sửa đi sửa lại = phân vân
        or ev.error_rate    >= 0.25      # sai nhiều = luật hoặc nhãn có vấn đề
        or ev.abandon_rate  >= 0.10      # bỏ cuộc tại đúng ô này
        or ev.p90_dwell_ms  >= 15_000    # nhìn lâu mà không gõ
    )
```

**Loại khỏi danh sách ứng viên:**
- cặp `(procedure_id, field_id)` đã có insight `rejected` (§1.2)
- đã có insight `approved` mà `evidence` chưa đổi đáng kể (mọi chỉ số lệch < 20% tương đối)
- `field_id` không tồn tại trong `forms.js` của thủ tục đó (ô đã bị gỡ)

**`triggerIdleMs`** — dẫn xuất, không do LLM:

```python
# 0.6 × p90 vì đây là ngưỡng NGẬP NGỪNG (im lặng trong lúc đang focus), không phải
# tổng thời gian ở ô. Chặn hai đầu: dưới 6s là giật mình, trên 25s là quá muộn.
trigger_idle_ms = clamp(round(p90_dwell_ms * 0.6), 6_000, 25_000)
```

### 2.3. Gọi LLM — dùng FPT, không dùng Anthropic

Job này chạy nền theo lô, không cần model đắt. Dùng `get_fpt_client()`
(`app/services/ai/fpt_client.py`) — OpenAI-compatible.

```python
# app/services/insights/generator.py
client = get_fpt_client()
response = await client.chat.completions.create(
    model=settings.fpt_text_model,
    temperature=0,
    messages=[
        {"role": "system", "content": INSIGHT_SYSTEM},
        {"role": "user", "content": build_insight_prompt(field_def, form_def, qualitative)},
    ],
)
raw = _parse_json_response(response.choices[0].message.content)
```

- `_parse_json_response`: tái dùng nguyên hàm ở `app/services/ai/ocr_validate_service.py:23-43`
  (gỡ ```` ```json ````, thử `json.loads`, fallback cắt từ `{` đầu tới `}` cuối).

  > ⚠️ **Ghi chú đính chính (18/07/2026).** Dòng trên từng ghi "không dùng tool-use vì
  > đó là API riêng của Anthropic, FPT không có" — **sai**. FPT là endpoint
  > OpenAI-compatible và `app/services/ai/client.py` đang dùng forced tool call
  > (`tools=[...]`, `tool_choice={"type":"function",...}`) với `fpt_reasoning_model`.
  > Đường sinh insight nên chuyển sang `client.call_tool` để hưởng ràng buộc `enum` ở
  > tầng giao thức thay vì bóc JSON bằng regex. Ghi lại làm nợ kỹ thuật, chưa sửa.
- Prompt tách sang `app/services/insights/prompts.py`. Không nhúng chuỗi prompt trong service.
- **Ánh xạ lỗi → không sinh insight**, không degrade thành gợi ý nửa vời. Một insight sai
  nguy hiểm hơn không có insight. Viết `app/services/insights/errors.py` theo khuôn
  `ocr_errors.py` để log ra lý do đọc được, thay vì `except Exception` trần.
- `insight_max_per_run` chặn trần; lô chạy tuần tự (không `asyncio.gather` ồ ạt) để không
  đấm vào rate-limit của marketplace.

**Kiểm định đầu ra trước khi ghi `draft`** (`generator._validate_output`, hàm thuần):
- `body` rỗng, hoặc > 300 ký tự (callout dài là callout không ai đọc)
- `body` chứa `%` hoặc `\d+\s*(giây|phút)` → **vi phạm §1.3**, LLM đang cố sinh số.
  Bộ bắt cố ý **hẹp**: "12 chữ số", "tối đa 24 tháng" là dữ kiện pháp lý hợp lệ, chặn luôn
  thì giết mất phần lớn gợi ý đúng.
- `relatedFieldId` không nằm trong `known_field_ids()` → **bỏ cả cặp** `warning` +
  `relatedFieldId`, không giữ một nửa (giữ warning mà không neo được thì người dân đọc xong
  không biết nhìn đi đâu)
- `examples` > 5 phần tử, hoặc phần tử > 40 ký tự → cắt
- `citation` thiếu `text` → bỏ

**Nguồn định nghĩa form ở backend** — `app/data/forms.json` + `app/services/insights/form_defs.py`.

> ⚠️ **NỢ KỸ THUẬT — bản sao có chủ ý.** `forms.json` là bản sao của
> `govi-widget/apps/extension/forms.js`. Hai repo tách rời, extension buildless không xuất
> được module cho Python đọc. Lệnh sinh lại (đừng gõ tay) nằm trong docstring của
> `form_defs.py`.
>
> Lệch bản sao thì hậu quả **nhẹ và tự lộ**: `relatedFieldId` trỏ vào ô không tồn tại sẽ bị
> `_validate_output` loại, không lọt tới người dân.

### 2.4. Endpoints

Hai nhóm tách bạch — khác quyền, khác dữ liệu trả về.

**Công khai (extension đọc):**

```
GET /api/v1/insights?procedure_id=1.004194
→ 200
{
  "insights": [
    { "fieldId", "statPrefix", "body", "examples", "warning",
      "relatedFieldId", "citation", "triggerIdleMs" }
  ]
}
```

- Chỉ trả `status = 'approved'`. **Không** trả `evidence`, `model`, `reviewedBy` — đó là
  chuyện nội bộ, không phải việc của trình duyệt người dân.
- Không auth (giống `/telemetry/events`). Chỉ đọc, chỉ dữ liệu đã duyệt.
- `Cache-Control: public, max-age=1800` — service worker và CDN cache được.

**Quản trị (portal gọi):**

```
GET   /api/v1/admin/insights?status=draft&limit=50&offset=0   → Page[InsightAdminRead]
GET   /api/v1/admin/insights/{id}                             → InsightAdminRead (có evidence)
POST  /api/v1/admin/insights/{id}/approve  { reviewedBy, reviewNote?, patch? }
POST  /api/v1/admin/insights/{id}/reject   { reviewedBy, reviewNote }
POST  /api/v1/admin/insights/{id}/retire   { reviewedBy }
POST  /api/v1/admin/insights/analyze       { procedureId? }  → 202 { queued: 7 }
GET   /api/v1/admin/insights/stats                            → { draft, approved, rejected }
```

- `approve` nhận `patch` tuỳ chọn (`body`, `examples`, `warning`, `citation`) — **cán bộ sửa
  chữ rồi duyệt trong một thao tác**. Đây là luồng thật: gợi ý AI hiếm khi đúng chữ ngay lần
  đầu, bắt sửa ở màn khác rồi quay lại duyệt là thiết kế tồi.
- `approve` phải `retire` bản `approved` cũ của cùng ô trong **cùng một transaction**.
- `stats` phục vụ badge "chờ duyệt" trên sidebar portal.
- Duyệt hàng loạt: `POST /admin/insights/approve-batch { ids[], reviewedBy }` — vì portal
  gọi server action tuần tự, gộp nhiều thao tác phải nằm trong **một** lời gọi.

### 2.5. Auth — ✅ NHÓM `/admin/*` ĐÃ ĐÓNG

> **Lịch sử để người đọc sau khỏi bối rối:** bản spec đầu viết theo hướng dùng lại tầng
> shared-secret (`require_admin` + `admin_token` + `GOVI_ADMIN_TOKEN`) mà Policy Radar đã
> dựng. Tầng đó bị gỡ ngày 18/7/2026 và thay bằng Keycloak — xem `CLAUDE.md §Xác thực`.

```python
# app/api/v1/admin_insights.py
router = APIRouter(
    prefix="/admin/insights",
    tags=["insights-admin"],
    dependencies=[Depends(require_admin)],   # ← cả nhóm, thêm route mới là tự được bảo vệ
)
```

Hai việc đã làm, và việc thứ hai quan trọng hơn cái chốt cửa:
1. Cả nhóm nằm sau `require_admin` (kiểm chữ ký RS256 bằng JWKS đã cache).
2. **`reviewedBy` lấy từ PHIÊN, không nhận từ body.** Trước đây cán bộ tự khai tên mình,
   nghĩa là dấu vết "ai duyệt câu gợi ý pháp lý này" hoàn toàn bịa được.

#### `/insights` (công khai) vẫn MỞ — có chủ ý

Đây là đường của **extension chạy trong trình duyệt người dân**, ở giai đoạn hiện tại chưa
có phiên đăng nhập nào để mà kiểm: extension mới chỉ chèn form vào Cổng Dịch vụ công, chưa
tích hợp danh tính của cổng. Bắt token ở đây bây giờ = ghim một bí mật vào gói extension
phát cho mọi người — thứ đó không phải xác thực, chỉ là bí mật công khai.

Chấp nhận được vì route **chỉ đọc**, **chỉ trả nội dung đã qua duyệt của cán bộ** (vốn để
công khai cho dân đọc), và `InsightPublicRead` **không có** `evidence`/`model`/`reviewedBy`.
Cùng mức phơi bày với `/telemetry/events` và `/radar/signals`.

**Kế hoạch siết:** sau khi extension tích hợp đăng nhập với Cổng Dịch vụ công, đổi sang
token phiên của người dân và kiểm như `/admin/*`. Sửa `app/api/v1/insights.py` +
`apps/extension/background.js`. Ghi chú này có sẵn ở đầu `insights.py`.

### 2.6. Chạy job phân tích — chưa có scheduler, và cố ý không thêm

Repo **không có** APScheduler/Celery/BackgroundTasks. Spec này **không giới thiệu** hạ tầng
nền mới — thêm một scheduler vào một service đang chạy Docker Swarm nhiều replica sẽ sinh ra
chuyện "job chạy trùng trên 2 container", một lớp phức tạp không đáng ở giai đoạn này.

Thay vào đó, **một điểm vào, hai cách gọi**:

```
app/services/insights/analyze_service.py  →  InsightAnalyzeService.run(procedure_id=None, today=None)
        ↑                                              ↑
POST /admin/insights/analyze                 scripts/run_insight_analysis.py
   (nút "Phân tích ngay" ở portal)              (cron trên VM, gọi bằng docker exec)
```

- Hàm `run()` nhận `now` tiêm vào, **không đọc đồng hồ trong thân** — đúng nguyên tắc
  của `app/services/radar/__init__.py:11-13`, để test tất định và chạy lại được ở mốc bất kỳ.
- Endpoint trả `202 Accepted` nhưng **chạy ĐỒNG BỘ**, không `asyncio.create_task`: lượt chạy
  đã bị chặn trần `insight_max_per_run` nên thời gian có biên trên, trong khi chạy nền sẽ mất
  job lúc container restart mà không ai biết. Đổi lại portal phải chờ — chấp nhận được cho một
  nút bấm tay. Giữ 202 vì về mặt ngữ nghĩa đây vẫn là "đã nhận, kết quả là draft chờ duyệt".
- **Nhịp đúng là theo lượng dữ liệu, không theo thời gian.** Cron mỗi đêm chỉ là *nhịp quét*;
  cái quyết định có gọi LLM hay không là `insight_min_sessions` và luật "evidence chưa đổi đáng
  kể". Với lưu lượng hiện tại, phần lớn đêm sẽ không gọi LLM lần nào — **đó là hành vi đúng**.

---

## 3. Extension

### 3.1. Nạp & cache

File mới `insights.js`, nạp **sau `telemetry.js`, trước `content.js`**:

```jsonc
// manifest.json
"js": ["forms.js", "validate.js", "ui.js", "telemetry.js", "insights.js", "content.js"],
"permissions": ["storage"]   // ⚠️ manifest hiện CHƯA có key "permissions" — phải thêm mới
```

`storage` cần cho việc nhớ callout người dân đã đóng (§3.4). `host_permissions` đã có sẵn
domain backend, không phải sửa.

Đường nạp — **qua service worker**, cùng lý do đã ghi ở `telemetry.js:11-12` (CSP `connect-src`
của cổng chặn fetch trong content script):

```
content.js → chrome.runtime.sendMessage({type:"GOVI_INSIGHTS", procedureId})
          → background.js: fetch GET /insights?procedure_id=...
          → cache trong SW (Map, TTL 30 phút) → trả về content
          → GOVI.insights giữ trong bộ nhớ tab, không hỏi lại suốt phiên
```

Thêm vào `background.js`: hằng `INSIGHTS_TTL_MS = 30 * 60 * 1000`, một `Map` cache theo
`procedureId`, và một dòng trong `HANDLERS`. Lỗi → trả mảng rỗng, **không ném** (§0.6).

### 3.2. Kích hoạt lúc chạy

Móc vào `content.js:wireForm()` ngay cạnh `G.telemetry.attach` (dòng ~120) — cùng vòng đời,
cùng `card`:

```js
const tele = G.telemetry ? G.telemetry.attach(card, def.code || def.procedure) : null;
// Gợi ý tại chỗ: đọc insight đã duyệt, canh lúc người dân ngập ngừng thì hiện.
const nudge = G.insights ? G.insights.attach(card, def, tele) : null;
```

**Chuỗi sự kiện — không một request nào từ focusin tới lúc hiện:**

```
form mount   → GOVI_INSIGHTS (1 request duy nhất) → cache trong tab
focusin ô X  → tra cache: ô này có insight không?
                 không → không đặt timer. Hết.
                 có    → armTimer(insight.triggerIdleMs)
input        → armTimer lại từ đầu   ← đang gõ là đang tiến triển, không phải ngập ngừng
focusout     → clearTimer
timer nổ     → guard §3.4 → render từ object đã có trong RAM
```

> **Vì sao đếm theo *im lặng khi đang focus* chứ không theo *tổng thời gian ở ô*:** người điền
> một địa chỉ dài mất 30 giây nhưng gõ liên tục — họ không cần giúp. Người mở ô rồi ngồi im
> 11 giây mới là người đang bí. Đặt lại timer ở mỗi `input` là cách rẻ nhất phân biệt hai
> trường hợp đó.

### 3.3. Vẽ callout

Tái dùng khuôn neo của `ui.js:renderIssues()` (tìm `[data-govi-field]` → `closest(".gv-field")`
→ `appendChild`), nhưng **class riêng `.gv-nudge`**, không dùng `.gv-issue`.

Lý do phải tách: `.gv-issue` nghĩa là *bạn đã sai*. Gợi ý này xuất hiện **trước khi người dân
kịp sai** — dùng chung màu đỏ/vàng sẽ làm họ tưởng mình vừa làm hỏng gì đó. Đây là khác biệt
ngữ nghĩa, không phải khác biệt thẩm mỹ.

Thêm vào `ui.js`:

```js
// Gợi ý chủ động — KHÁC cảnh báo lỗi: dùng accent Govi, không dùng đỏ/vàng của .gv-issue.
.gv-nudge{margin-top:8px;padding:10px 12px;border-radius:9px;
  background:#fbf4f1;border:1px solid #ecd5ca;color:#7a4a34;font-size:13px;line-height:1.5}
.gv-nudge b{display:block;font-weight:600;margin-bottom:2px}
.gv-nudge .gv-eg{display:block;margin-top:6px;font-size:12px;opacity:.85}
.gv-nudge .gv-warn{display:block;margin-top:6px;padding-top:6px;
  border-top:1px solid #ecd5ca;font-weight:500}
.gv-nudge cite{display:block;margin-top:5px;font-style:normal;font-size:11.5px;opacity:.7}
.gv-nudge .gv-close{float:right;...}
```

Phơi `G.ui.renderNudge(card, insight)` và `G.ui.clearNudge(card)`. `clearIssues()` **không**
được xoá `.gv-nudge` — hai thứ độc lập, người dân bấm "Soát với Govi" không nên làm biến mất
gợi ý họ đang đọc dở.

Nếu `relatedFieldId` có giá trị: khi người dân đóng callout, cuộn nhẹ tới ô đó và thêm
`.gv-field.-hl` trong 2 giây. Đây là chỗ giá trị thật nằm — nối được hai ô mà giao diện cổng
để cách nhau cả màn hình.

### 3.4. Chốt chặn phiền

Kiểm theo thứ tự, trượt bất kỳ điều nào thì **không hiện**:

| Chốt | Lưu ở đâu |
|---|---|
| Đã hiện 1 callout trong phiên này rồi (§0.7) | bộ nhớ tab |
| Ô đang có giá trị không rỗng | đọc DOM lúc timer nổ |
| Người dân đã đóng callout này trước đây | `chrome.storage.local`, khoá `gv_nudge_seen:<procedureId>:<fieldId>` |
| Form đã qua `validate_run` ít nhất một lần | bộ nhớ tab — đã có cảnh báo thật rồi, đừng chồng thêm |
| Phiên rơi vào nhóm holdout (§5) | bộ nhớ tab, quyết một lần lúc mount |

### 3.5. Telemetry mới

Thêm **2 loại event** vào `telemetry-spec` §1.2 (và vào `EventType` StrEnum của backend,
`EVENT_TYPES` + `EVENT_LABELS` của portal):

| `type` | mức | trường kèm | bắn khi |
|---|---|---|---|
| `nudge_shown` | field | `meta.insight_id`, `meta.holdout` | timer nổ và qua hết chốt §3.4 |
| `nudge_dismissed` | field | `meta.insight_id`, `duration_ms` | người dân bấm đóng |

**`nudge_shown` bắn cả khi `holdout: true`** (lúc đó không vẽ gì). Đây chính là cơ chế đo — xem §5.

`meta.insight_id` là UUID của bản ghi, không phải nội dung. Không có PII.

---

## 4. Portal — **FE thuần**

> **Ghi chú kiến trúc — đọc trước khi sửa gì.**
>
> Portal đang có **ba thế hệ** cách lấy dữ liệu, đây là ảnh chụp để không ai nhầm:
>
> | Module | Đọc | Ghi |
> |---|---|---|
> | `form-health` | Drizzle thẳng Neon | (không có) |
> | `submissions` | Drizzle thẳng Neon | Drizzle thẳng Neon |
> | `policies` | Drizzle thẳng Neon | **API FastAPI** (`lib/api.ts`) |
> | **`insights`** | **API** | **API** |
>
> Insights **không phải ngoại lệ, mà là thế hệ mới nhất**. Đích đến đã chốt: chuyển toàn bộ
> phần backend đang nằm ở Next.js về FastAPI, rồi gỡ `db/`, `drizzle-orm`, `pg` khỏi portal.
> Ba module trên là phần **chưa migrate**, không phải khuôn để noi theo.
>
> Hệ quả: **không thêm gì vào `db/schema.ts`** cho bảng `field_insights`. Ai đọc sau đừng
> tưởng là sót.

### 4.1. `lib/api.ts` — ĐÃ CÓ SẴN, dùng lại nguyên trạng

> Module `policies` đã dựng. **Không viết lại, không tạo helper thứ hai.**

Đã có đủ: `api.get<T>(path)` / `api.post<T>(path, body)` / `api.patch<T>(path, body)`,
lớp `ApiError` (giữ `status` + `code`), tự gắn `X-Govi-Admin-Token` từ `env.GOVI_ADMIN_TOKEN`,
và `cache: "no-store"` **đã là mặc định** — đúng thứ màn duyệt cần.

`env.GOVI_API_URL` và `env.GOVI_ADMIN_TOKEN` cũng đã khai trong `lib/env.ts`.

`ApiError` ném ra sẽ được `createAction` bắt và chuẩn hoá thành `ActionResult` — không phải
làm gì thêm.

**Một việc phải sửa:** docstring hiện tại của `lib/api.ts` ghi *"ĐỌC thì vẫn đi thẳng Drizzle
(nhanh, đúng khuôn các feature khác)"* — đúng với `policies`, nhưng **không còn đúng với hướng
đã chốt**. Cập nhật lại thành: ghi luôn đi qua API; đọc đang chuyển dần sang API, `policies`
và `form-health` là phần chưa migrate. Nếu không sửa, người sau đọc docstring sẽ tưởng
Insights làm sai khuôn.

### 4.2. `features/insights/`

| File | Nội dung |
|---|---|
| `types.ts` | `INSIGHT_STATUSES` (tuple `as const`) + `STATUS_LABELS` + type `InsightRow`, `InsightDetail`, `Evidence` |
| `queries.ts` | `import "server-only"` — `listInsights(status, page)`, `getInsight(id)`, `getInsightStats()`. Chỉ gọi `api.get`, **không import `@/db`, không có SQL** |
| `actions.ts` | `"use server"` + `createAction` — `approveInsight`, `rejectInsight`, `retireInsight`, `approveInsights` (mảng id), `runAnalysis` |
| `insights-table.tsx` | `"use client"` — bảng chờ duyệt |
| `insight-drawer.tsx` | `"use client"` — xem evidence + sửa chữ + duyệt |
| `insight-preview.tsx` | `"use client"` — **xem trước callout đúng như người dân sẽ thấy** |

**`insight-preview.tsx` là thứ quyết định màn này có dùng được không.** Cán bộ không duyệt được
một object JSON — họ cần thấy đúng khung callout, đúng chữ, đúng chỗ. Dựng lại markup `.gv-nudge`
của §3.3 bằng inline style theo `lib/theme.ts`.

> ⚠️ Đây là **chỗ trùng lặp có chủ ý duy nhất** của spec: markup callout tồn tại ở hai nơi
> (`ui.js` và `insight-preview.tsx`). Extension buildless không chia sẻ code với portal được.
> Ghi comment chéo ở cả hai file để ai sửa một bên nhớ sửa bên kia.

Server action theo đúng khuôn `features/submissions/actions.ts`:

```ts
export const approveInsight = createAction(ApproveInput, async (input) => {
  // `api` tự gắn X-Govi-Admin-Token; ApiError ném ra được createAction chuẩn hoá.
  const row = await api.post<InsightDetail>(`/admin/insights/${input.id}/approve`, {
    reviewedBy: input.reviewedBy, reviewNote: input.reviewNote, patch: input.patch,
  });
  revalidatePath("/goi-y");
  return row;
});
```

Zod v4: `z.uuid()`, không phải `z.string().uuid()`.

### 4.3. Trang `/goi-y`

`app/(dashboard)/goi-y/page.tsx` — server component async, **không khai `dynamic`**
(layout đã `force-dynamic`).

```
PageHeader  "Gợi ý trong form"  + nút "Phân tích ngay"
   description: "Govi đọc dữ liệu tương tác, đề xuất câu gợi ý hiện cho người dân
                 tại ô họ hay bối rối. Chỉ gợi ý đã duyệt mới tới tay người dân."

StatCard ×3      Chờ duyệt · Đang phát sóng · Đã từ chối
SectionCard      Tabs [Chờ duyệt | Đang phát sóng | Đã từ chối] → InsightsTable
                 → click dòng mở InsightDrawer
```

`InsightDrawer` (khuôn `field-explorer.tsx`, antd v6 dùng `size={640}` không phải `width`):
- **Trái**: `InsightPreview` — callout như người dân thấy
- **Phải**: bảng evidence (số phiên, p90 dwell, % sửa lại, mã lỗi hay gặp) + thủ tục/ô + model + thời điểm sinh
- **Dưới**: ô sửa `body` / `examples` / `warning` + `reviewedBy` + `reviewNote`
- **Nút**: `Duyệt & phát sóng` (primary) · `Từ chối` (danger, bắt buộc có `reviewNote`) · `Đóng`

Gọi action theo khuôn `submissions-table.tsx`: `App.useApp()` lấy `message` (**không** dùng API
tĩnh `message.x()`), `useTransition` cho `pending`, đọc `ActionResult.ok`.

### 4.4. Điều hướng

`components/layout/nav.ts` — thêm vào nhóm `menu`, đặt **ngay sau** `form-health` (cùng câu
chuyện: đo được rồi thì làm gì tiếp; mục `policies` mới thêm nằm cuối nhóm, không đụng vào):

```ts
{ key: "form-health", href: "/suc-khoe-form", label: "Sức khoẻ biểu mẫu", icon: "chart" },
{ key: "insights",    href: "/goi-y",  label: "Gợi ý trong form", icon: "insight",
  badge: draftCount },   // ← thêm dòng này
{ key: "submissions", href: "/ho-so", label: "Hồ sơ kê khai", icon: "list" },
{ key: "policies",    href: "/chinh-sach", label: "Chính sách", icon: "folder" },
```

`badge` = số `draft` từ `getInsightStats()`. Thêm `insight` vào `components/layout/nav-icon.tsx`
và re-export icon trong `components/ui/icons.tsx` (đặt tên theo **nghĩa nghiệp vụ**:
`BulbOutlined as IconInsight`). Không import `@ant-design/icons` ngoài file đó — ESLint chặn.

---

## 5. Đo hiệu quả — holdout 10%

Không có phần này thì cả tính năng là niềm tin, không phải kết quả.

**Vấn đề với cách đo ngây thơ:** so tỉ lệ lỗi giữa "phiên có nudge" và "phiên không có nudge"
là **sai hệ thống** — nudge chỉ hiện cho người đang bí, tức nhóm được so vốn đã tệ hơn từ đầu.
Cách đo đó sẽ kết luận nudge làm mọi thứ tệ đi, kể cả khi nó đang cứu người.

**Cách đúng — nín ngẫu nhiên:** trong số phiên **đã đủ điều kiện hiện nudge** (qua hết chốt
§3.4), chọn ngẫu nhiên `insight_holdout_rate` (10%) để **không vẽ gì**, nhưng vẫn bắn
`nudge_shown` với `meta.holdout: true`.

Hai nhóm giờ giống hệt nhau ở mọi mặt trừ đúng một thứ: có thấy callout hay không.

```
Nhóm A (holdout=false) vs Nhóm B (holdout=true), cùng (procedure_id, field_id):
  · tỉ lệ field_error sau đó ở ô này
  · tỉ lệ field_abandon
  · tỉ lệ phiên đạt form_handoff
```

- Quyết định holdout **một lần lúc mount**, giữ nguyên cả phiên. Random lại mỗi ô sẽ trộn hai
  nhóm trong cùng một phiên và làm hỏng phép so ở mức phiên (`form_handoff`).
- Hiển thị ở `InsightDrawer` khi đã đủ mẫu: *"Từ khi phát sóng: lỗi ở ô này giảm 43%
  (n=180 / 20 đối chứng)"*. Chưa đủ mẫu thì ghi thẳng **"chưa đủ dữ liệu"** — không hiện số.
- Insight `approved` mà sau 500 phiên **không cải thiện** → tự chuyển `retired` và báo cán bộ.
  Gợi ý sai phải tự rút, không nằm đó mãi.

**✅ ĐÃ LÀM (18/7/2026).** Bản đồ code:

| Việc | Ở đâu |
|---|---|
| Phép so (hàm thuần) | `app/services/insights/effectiveness.py` — `compute()` |
| Gom dữ liệu từ `field_events` | cùng file — `collect()`, SQL portable như `candidates.py` |
| Luật tự gỡ | cùng file — `should_auto_retire()`, gọi ở `analyze_service._auto_retire()` |
| Ngưỡng đủ mẫu | `config.py` — `insight_effect_min_shown=100`, `insight_effect_min_held=20` |
| Ngưỡng tự gỡ | `config.py` — `insight_effect_retire_after=500` |
| Endpoint | `GET /admin/insights/effectiveness` (cả bảng trong MỘT lời gọi) |
| Hiển thị | `insight-drawer.tsx` — `EffectPanel`, chỉ hiện ở gợi ý `approved` |
| Test | `tests/test_insights_effectiveness.py` (12 test) |

Ba quyết định đáng nhớ:
- **Hai ngưỡng đủ mẫu lệch nhau** vì holdout chỉ 10%: nhóm đối chứng lớn chậm hơn ~9 lần,
  đòi hai bên bằng nhau thì không bao giờ đủ mẫu để kết luận gì.
- **Đếm theo PHIÊN, không theo sự kiện.** Một người sửa sai 5 lần ở cùng một ô vẫn là một
  phiên gặp lỗi; đếm theo sự kiện thì vài phiên cá biệt lái cả kết luận.
- **`nudge_shown` thiếu khoá `holdout` → tính là ĐÃ HIỆN.** Dữ liệu cũ từ trước khi có
  holdout không được phép trôi vào nhóm đối chứng và làm nhóm đó trông tốt lên.

---

## 6. Định nghĩa Done

**Tiên quyết (§0.5)**
- [x] `validate.js` gán `code` theo `rules.ts`; `_REPORT_ISSUES_TOOL` khai `code`; `Issue.code` có trong `common.py`
- [ ] Query `field_events` xác nhận `error_code` đã đa dạng, không còn toàn `llm_flag`
      (việc kiểm chứng bằng dữ liệu production, không phải việc viết code)

**Backend — ✅ XONG (18/7/2026, 245 test xanh)**
- [x] `app/models/field_insight.py` + đăng ký `app/models/__init__.py`
- [x] `alembic/versions/0003_create_field_insights.py` (`down_revision = "0002_create_policies"`)
- [x] `app/schemas/insights.py` — tách `InsightPublicRead` (không evidence) / `InsightAdminRead`
- [x] `app/repositories/field_insight.py` — lọc `approved` **ngay trong repo**
- [x] `app/services/insights/` — `evidence.py`, `candidates.py`, `prompts.py`, `generator.py`,
      `errors.py`, `form_defs.py`, `analyze_service.py`, `insight_service.py`
- [x] `app/api/v1/insights.py` (công khai) + `app/api/v1/admin_insights.py` (⚠️ đang MỞ, §2.5)
- [x] Đăng ký router + deps; 4 setting `insight_*` trong `config.py`
- [x] `app/data/forms.json` (sinh từ `forms.js`, không gõ tay)
- [x] `scripts/run_insight_analysis.py`
- [x] Test: `test_insights_logic.py` (24) · `test_insights_api.py` (17) · `test_insights_analyze.py` (8)

**Extension — ✅ XONG (18/7/2026, 23/23 kiểm chứng jsdom)**
- [x] `insights.js` + nạp trong manifest đúng thứ tự + `"permissions": ["storage"]`
- [x] `background.js`: handler `GOVI_INSIGHTS` + cache TTL 30 phút trong service worker
- [x] `ui.js`: `.gv-nudge` + `renderNudge` / `clearNudge` / `highlightField`;
      `clearIssues` **không** đụng `.gv-nudge`
- [x] `content.js`: `G.insights.attach` trong `wireForm`, `nudge.validated()` lúc submit
- [x] `telemetry.js`: `nudge_shown` / `nudge_dismissed`; holdout quyết một lần lúc mount
- [x] Backend `EventType` thêm 2 loại; portal `EVENT_LABELS` thêm nhãn
- [x] Đủ 5 chốt chặn §3.4
- [x] `apps/extension/tests/nudge.test.mjs` — chạy `node apps/extension/tests/nudge.test.mjs`
      từ gốc monorepo (jsdom ở devDependencies workspace)

**Portal — ✅ XONG (18/7/2026, build + render thật đều xanh)**
- [x] `features/insights/` — `types.ts`, `schema.ts`, `params.ts`, `queries.ts`, `actions.ts`,
      `insight-preview.tsx`, `insights-table.tsx`, `insight-drawer.tsx`, `status-tabs.tsx`,
      `analyze-button.tsx`. **Không import `@/db`** — toàn bộ qua `lib/api.ts`
- [x] `app/(dashboard)/goi-y/page.tsx`
- [x] `NAV` + icon `insight` (`BulbOutlined`) trong `icons.tsx` + `nav-icon.tsx`
- [x] `npx tsc --noEmit` sạch · ESLint sạch · `next build` xanh
- [x] Badge số chờ duyệt trên sidebar — `layout.tsx` (server) gọi `getDraftCount()` rồi
      truyền `badges={{ insights: n }}` qua `AppShell` → `Sidebar`. `NAV` vẫn là hằng số
      tĩnh, `Sidebar` ghép số vào theo `key`; badge 0 thì không vẽ
- [x] Duyệt HÀNG LOẠT: `rowSelection` trong `insights-table.tsx` + thanh thao tác. Chỉ tick
      được dòng `draft`. Bấm ô tick không mở drawer (chặn nổi bọt sự kiện ở `onRow`)
- [x] Phân trang SERVER qua `?page=` (`PAGE_SIZE=20`). Trước đây lấy cứng 50 dòng nên gợi ý
      thứ 51 biến mất không một lời nào. Đổi tab thì `page` được xoá, không rơi vào trang trống
- [x] StatCard đủ **bốn** trạng thái, khớp `StatusTabs` (trước thiếu "Đã gỡ")
- [x] Sửa được `examples` ngay trong drawer — chính là chỗ AI hay đưa ví dụ lệch ngữ cảnh nhất
- [x] `EffectPanel` — hiệu quả thật (§5), chỉ hiện ở gợi ý `approved`

> `lib/api.ts` **không phải viết** — đã có sẵn từ Policy Radar, dùng lại nguyên trạng.

**Kiểm chứng end-to-end**
- [x] `GET /admin/insights/effectiveness` chạy thật với DB Neon → 200, trả đúng hình dạng
      (18/7/2026: 1 gợi ý đang phát sóng, chưa có phiên nào → `enoughSample: false`)
- [x] `/goi-y` render thật: đủ 4 StatCard, có cột tick, badge sidebar = 8 khớp `stats.draft`,
      phân trang tự ẩn khi chỉ một trang, `?page=abc|-3` và `?status=nonsense` không đổ trang
- [ ] **Tương tác client chưa lái được ở máy dev**: React không hydrate trong chromium
      headless (cả component có sẵn như `StatusTabs` cũng vậy, không riêng phần mới), nên
      chưa tự động kiểm được: tick chọn → thanh duyệt hàng loạt, bấm ô tick không mở drawer,
      sửa `examples` → xem trước đổi theo. **Phải thử tay trên trình duyệt thật.**
- [ ] Seed `field_events` cho `1.004194` / `quan_he_chu_ho` vượt ngưỡng → `analyze` → thấy `draft`
- [ ] Duyệt ở portal → mở form trên trang thật → focus ô đó, ngồi im → callout hiện đúng chỗ
- [ ] Đóng callout → `nudge_dismissed` vào DB → F5 → **không hiện lại**
- [ ] **Tắt backend → form chạy y như cũ, không lỗi console, không chậm một nhịp** (§0.6)
- [ ] Grep bảng `field_insights` + `field_events`: **không một giá trị nào người dân điền lọt vào**

---

## Phụ lục A — Ví dụ một bản ghi thật

Bám đúng `forms.js` hiện có, thủ tục `1.004194`:

```jsonc
{
  "procedureId": "1.004194",
  "fieldId": "quan_he_chu_ho",
  "statPrefix": "41% người dân sửa lại ô này ít nhất 2 lần",
  "body": "Ghi đúng quan hệ thực tế với người đứng tên hộ khẩu nơi bạn ở — không phải người cho thuê.",
  "examples": ["Người thuê nhà", "Con", "Cháu"],
  "warning": "Nếu bạn ghi \"Người thuê nhà\", hồ sơ cần thêm \"Giấy tờ chứng minh chỗ ở hợp pháp\" ở phần giấy tờ bên dưới.",
  "relatedFieldId": "file_cho_o",
  "citation": { "text": "Luật Cư trú 2020, Điều 27", "url": "https://..." },
  "triggerIdleMs": 11000
}
```

Giá trị của bản ghi này nằm ở `warning` + `relatedFieldId`: ràng buộc chéo đó **có thật trong
`forms.js`** (`file_cho_o.note` ghi *"Không bắt buộc nếu đăng ký về hộ gia đình và chủ hộ đồng ý"*)
nhưng **không được khai ở đâu dưới dạng máy đọc được** — LLM phải suy ra từ tiếng Việt tự nhiên.

→ Đây là chỗ dễ sai nhất của cả tính năng, và là lý do §0.4 (bắt buộc người duyệt) không thể bỏ.

## Phụ lục B — Prompt

`INSIGHT_SYSTEM` (rút gọn — bản đầy đủ ở `app/services/insights/prompts.py`):

```
Bạn giúp cải thiện biểu mẫu hành chính công của Việt Nam.

Bạn nhận: định nghĩa một ô nhập, toàn bộ định nghĩa form chứa nó, và mô tả ĐỊNH TÍNH về
việc người dân gặp khó ở ô này.

Nhiệm vụ: viết một gợi ý ngắn hiện ngay dưới ô, giúp người dân điền đúng ngay lần đầu.

BẮT BUỘC:
- KHÔNG viết bất kỳ con số thống kê nào (%, số giây, số lần). Hệ thống tự chèn.
- Viết như cán bộ một cửa tận tình nói với người lớn tuổi: ngắn, cụ thể, không thuật ngữ.
- `body` tối đa 2 câu, dưới 300 ký tự.
- Nếu ô này ảnh hưởng tới ô khác trong form (một câu trả lời làm phát sinh giấy tờ,
  hoặc buộc ô khác phải khớp), nêu ở `warning` và trỏ `relatedFieldId`. Không có thì để null.
- `citation` chỉ điền khi bạn CHẮC CHẮN về căn cứ. Không chắc → null. KHÔNG bịa số hiệu văn bản.
- Không hứa hẹn kết quả hồ sơ. Không diễn giải mở rộng pháp luật.

Trả về DUY NHẤT một object JSON: { body, examples, warning, relatedFieldId, citation }
```

`build_insight_prompt` đưa vào: `field_def` (JSON của ô), `form_def` (rút gọn: id + label + note
của mọi ô, để suy ràng buộc chéo), và **mô tả định tính** — ví dụ *"người dân thường sửa đi sửa
lại ô này nhiều lần trước khi rời"*, `"lỗi hay gặp nhất: required_missing"`. **Không có số nào.**

## Phụ lục C — Quyết định đã chốt & nợ kỹ thuật

**Đã chốt**
1. **LLM: FPT** (`fpt_text_model`), không dùng Anthropic — job chạy nền theo lô, không cần model đắt.
2. **Không thêm scheduler.** Một điểm vào (`analyze_service.run`), hai cách gọi (endpoint + script cron).
3. **Auth: dùng lại `require_admin` + `lib/api.ts` của Policy Radar.** Không dựng tầng thứ hai.
   Đủ cho máy–máy, không đủ để biết *ai* duyệt.
4. **Portal FE thuần** cho module này; là thế hệ mới nhất, `form-health` / `submissions` /
   `policies` sẽ migrate theo.
5. **Holdout 10%** — bật ngay từ đầu, không phải việc làm sau.
6. **Callout tách class `.gv-nudge`**, không dùng chung `.gv-issue`.

**Nợ kỹ thuật — ghi thẳng, không giấu**
1. **`reviewedBy` là chuỗi cán bộ tự khai, không xác thực.** Giống `Policy.reviewed_by`. Là nợ
   **chặn production**, không phải việc làm cho đẹp.
2. **Markup callout trùng ở hai nơi** (`ui.js` / `insight-preview.tsx`) — extension buildless
   không chia sẻ code với portal được. Chấp nhận, ghi comment chéo.
3. **Cold start**: `field_events` mỏng thì tính năng không làm gì. Muốn demo phải seed dữ liệu —
   và phải **nói rõ là seed**, không trình bày như số liệu thật.
4. **Partial unique index không chạy trên SQLite** → bất biến "một approved mỗi ô" phải kiểm ở
   tầng service, không phó thác DB.
5. **`GET /insights` không auth** → lộ toàn bộ câu gợi ý của một thủ tục. Chấp nhận: đó là nội
   dung đã duyệt để công khai cho dân. Nhưng đừng bao giờ để `evidence` lọt vào response này.
6. **Ràng buộc chéo giữa các ô chưa được khai máy-đọc-được trong `forms.js`.** LLM phải suy từ
   `note` tiếng Việt. Về lâu dài nên thêm trường `affects: [fieldId]` vào `forms.js` — lúc đó
   độ chính xác của `warning` tăng vọt và bớt phụ thuộc người duyệt.
