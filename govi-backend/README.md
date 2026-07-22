# Govi Backend

Bộ não backend cho Govi: **CRUD hồ sơ** + **AI service** (soát hồ sơ, sau này OCR
giấy tờ, gợi ý mã ngành). FastAPI + PostgreSQL. Trả kết quả soát lỗi đúng shape
`Issue` mà extension đang chờ → cắm thẳng vào, không map lại.

## Stack

| Thành phần | Chọn | Vì sao |
|---|---|---|
| Web framework | **FastAPI** | async, tự sinh `/docs`, validate bằng Pydantic |
| ORM / model | **SQLModel** (trên SQLAlchemy 2.0 async) | model gọn, ít boilerplate, vẫn hạ được xuống SQLAlchemy khi cần |
| DB | **PostgreSQL** (asyncpg) | chuẩn production |
| Migration | **Alembic** | version hoá schema |
| AI | **FPT AI Marketplace** (OpenAI-compatible) | hạ tầng trong nước — điều kiện gần như bắt buộc để tích hợp thật vào dịch vụ công. `gpt-oss-120b` soát ngữ nghĩa, `Qwen2.5-VL-7B` đọc ảnh giấy tờ, `bge-reranker-v2-m3` làm cổng từ chối |

## Kiến trúc (phân tầng — dễ maintain)

```
request → api/ (router, mỏng)
        → services/ (nghiệp vụ, gọi AI)
        → repositories/ (truy vấn DB)
        → models/ (bảng)
schemas/  : hình dạng request/response (tách khỏi model DB)
core/     : config, database, exceptions
```

Nguyên tắc: **router không chứa logic**, chỉ gọi service. **service không viết SQL**,
chỉ gọi repository. Đổi tầng dưới không đụng tầng trên.

## Chạy nhanh

```bash
cp .env.example .env                 # điền FPT_MARKETPLACE_API_KEY nếu muốn bật AI
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

docker compose up -d db              # Postgres local
alembic revision --autogenerate -m "init"   # sinh migration đầu tiên
alembic upgrade head                 # tạo bảng

uvicorn app.main:app --reload        # → http://localhost:8000/docs
```

> Ở `development`, app tự `create_all` khi khởi động nên có thể bỏ qua Alembic lúc
> thử nhanh. Nhưng **hãy dùng Alembic** khi schema bắt đầu ổn định.

## Thêm một tài nguyên CRUD mới

1. `app/models/<ten>.py` — bảng (theo `submission.py`).
2. Khai vào `app/models/__init__.py`.
3. `app/schemas/<ten>.py` — Create / Update / Read.
4. `app/repositories/<ten>.py` — kế thừa `BaseRepository`.
5. `app/services/<ten>_service.py` — nghiệp vụ.
6. `app/api/v1/<ten>.py` — router (copy `submissions.py`), rồi `include_router` ở `router.py`.
7. `alembic revision --autogenerate -m "add <ten>"` → `alembic upgrade head`.

## Thêm một AI service mới

Theo khuôn `app/services/ai/validate_service.py`:
- Định nghĩa "khuôn" JSON bằng tool schema → **forced tool call** ép model trả đúng
  cấu trúc. Trường nào có tập giá trị hữu hạn thì khai `enum` — đó là chốt chặn chống
  bịa ở tầng giao thức, không phải lời dặn trong prompt. Xem `app/services/ai/client.py`.
- Prompt để riêng ở `app/services/ai/prompts.py`.
- Lấy client qua `get_fpt_client()` (`app/services/ai/fpt_client.py`).
- **Luôn có nhánh degrade**: model lỗi thì trả kết quả tầng tất định, không 500.

## Nối với extension

`POST /api/v1/ai/validate` nhận:

- **JSON** `{ procedureId, values, answers }` — không có file
- **multipart/form-data** — field `payload` (JSON trên) + part file theo `fieldId`
  (`file_ct01`, `file_cho_o`, …)

Trả `{ issues: Issue[], ready, recommend? }`:

| Field | Ý nghĩa |
|-------|---------|
| `issues` | Lỗi/cảnh báo neo vào `fieldId` |
| `ready` | `true` khi không còn `error` |
| `recommend` | Khuyến nghị OCR AI khi giấy tờ và form không khớp |

### OCR AI (FPT Marketplace)

1. Lấy API key tại [FPT AI Marketplace](https://marketplace.fptcloud.com/en/my-account#my-api-key)
2. Điền `.env`:
   ```
   FPT_MARKETPLACE_API_KEY=...
   FPT_VLM_MODEL=Qwen2.5-VL-7B-Instruct
   ```
3. Model:
   - **Qwen2.5-VL-7B-Instruct** — PDF scan / ảnh giấy tờ
   - **Qwen2.5-7B-instruct** — PDF/Word có text (trích xuất rồi đối chiếu)
4. Hỗ trợ file: `.pdf`, `.docx`, ảnh (JPG/PNG). `.doc` cũ → yêu cầu lưu `.docx`/`.pdf`

Trong `content.js` của extension, đặt:

```js
const VALIDATE_URL = "http://localhost:8000/api/v1/ai/validate";
```

`Issue` ở đây (`fieldId, severity, code, message, fix, citation?`) trùng hình dạng
extension dùng nên extension neo callout vào đúng field ngay; `code` lấy trong
taxonomy đóng ở `docs/error-codes.md`.

### Tìm kiếm thông minh (smart search)

`POST /api/v1/ai/smart-search` nhận `{ keyword, province?, profile? }`, trả
`{ keyword, profileApplied, results: SmartSearchResult[], note }`. Mỗi kết quả có
`url` trỏ trang chi tiết thủ tục, `reason` (vì sao gợi ý/đẩy lên) và `matchType`
(`profile | keyword | related`).

Ý tưởng: search mặc định của cổng khớp chữ cứng; Govi hiểu ý định + đọc **hồ sơ
người dùng** để đẩy đúng thủ tục lên (vd người nước ngoài tìm "khai sinh" → đưa
"khai sinh có yếu tố nước ngoài" lên đầu). Extension gọi qua service worker
(`background.js`) vào endpoint này.

Lõi search: BM25 lexical trên từ điển cụm tiếng Việt + reranker làm cổng từ chối
(xem docstring `smart_search_service.py`). Pool **25 thủ tục** Đề án 06.
Cá nhân hoá theo hồ sơ **chưa bật** (`profileApplied=false` — VNeID hiện mock).

### Hồ sơ công dân (mô phỏng CSDL quốc gia về dân cư)

`GET /api/v1/profile` (tuỳ chọn `?citizen_id=`) trả `{ source, fetchedAt, profile,
searchProfile }`:
- `profile` — hồ sơ đầy đủ (số định danh, hộ tịch, cư trú, quan hệ nhân thân...)
  để hiển thị cho người dân biết Govi cá nhân hoá dựa trên gì.
- `searchProfile` — bản rút gọn khớp `SmartSearchProfile`; extension gửi thẳng
  sang `/ai/smart-search` để cá nhân hoá, không phải tự suy diễn.

Extension gọi qua service worker (`GOVI_GET_PROFILE`), cache lại và cá nhân hoá
mọi tìm kiếm theo hồ sơ này (không cần người dùng bật/tắt).

Có sẵn 3 persona demo (đổi bằng `citizen_id`): người nước ngoài (mặc định), chủ
hộ kinh doanh, công dân trẻ độc thân.

> ⚠️ `app/services/profile_service.py` là **MOCK**. Đội tích hợp thay `fetch_profile`
> bằng lời gọi định danh thật (VNeID / Trung tâm dữ liệu quốc gia), giữ nguyên
> shape trả về.

## Form Health (dashboard telemetry)

Số liệu Form Health trước đây do portal tự tính: nó nối thẳng vào Postgres bằng
Drizzle. Nay **toàn bộ nằm ở backend** — chỉ còn một chỗ biết cách đọc bảng
`field_events`, và portal chỉ gọi HTTP như mọi màn hình khác.

Tất cả nằm sau `require_admin` (khai ở dòng `APIRouter(...)` của
`app/api/v1/form_health.py`), prefix `/api/v1/admin/form-health`, đều là `GET`:

| Đường dẫn | Tham số riêng | Trả về |
|---|---|---|
| `/overview` | | `OverviewStats` — 4 chỉ số kèm `delta` |
| `/field-friction` | `limit` (8) | `FieldFriction[]` |
| `/procedure-health` | `limit` (8) | `ProcedureHealth[]` |
| `/error-breakdown` | `limit` (6) | `ErrorBreakdown[]` |
| `/daily-series` | | `DailyPoint[]` (đã bù ngày trống) |
| `/funnel` | | `FunnelStep[]` (3 bậc, đếm theo phiên) |
| `/event-mix` | | `EventMix[]` (tối đa 6 lát) |
| `/field-error-matrix` | | `FieldErrorMatrix` (8 ô nhập × 5 mã lỗi) |
| `/field-detail` | `procedure_id`, `field_id` (bắt buộc) | `FieldDetail` |

Mọi endpoint nhận `range` = `7d | 30d | 90d` (mặc định `30d`), luôn cắt theo
`created_at` (giờ server) chứ không `client_ts`. `field-detail` dùng **query
param** chứ không path segment: mã thủ tục có dấu chấm (`1.004194`) và mã ô nhập
là chuỗi tuỳ ý.

Phân tầng: SQL tổng hợp ở `repositories/form_health.py`, còn friction score /
bù ngày trống / cắt top-N / gộp lát "khac" ở `services/form_health_service.py`.
SQL cố ý viết bằng phần giao Postgres–SQLite để `tests/test_form_health.py` ghim
được từng con số.

Chưa có lượt dùng thật mà muốn xem dashboard:

```bash
python scripts/seed_demo.py           # ~600 event giả trong 60 ngày qua
python scripts/seed_demo.py --clean   # xoá đúng phần nó sinh (meta.seed = true)
```

## Đường đóng vs đường mở

`/submissions`, `/policies`, `/admin/insights`, `/admin/form-health` đều đòi token
admin. `/insights`, `/radar/signals`, `/ai/*`, `/profile` CỐ Ý để mở — đó là đường
của extension.

Hai danh sách trả về bản **nhẹ**, không phải bản đầy đủ:

- `GET /submissions` → `SubmissionListItem`, **không có `values`** (thứ công dân
  đã gõ vào form). Cần đủ thì mở một hồ sơ: `GET /submissions/{id}`.
- `GET /policies` → `PolicyListItem`, bỏ `predicate` và `source_text`.
  Chi tiết ở `GET /policies/{slug}`.

## Lệnh hay dùng

```bash
make db        # bật Postgres
make dev       # chạy API reload
make migrate   # alembic upgrade head
make revision m="..."   # sinh migration
make test      # pytest
make lint      # ruff
```
