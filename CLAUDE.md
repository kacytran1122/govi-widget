# Govi — hướng dẫn cho Claude Code

Trợ lý AI đồng hành cùng người dân trong mọi thủ tục hành chính. **Nộp đúng ngay lần đầu.**
Vietnam AI Innovation Challenge — đề *AI-guided public service procedures* (đọc `problem.md`, `solution.md`).

## Hướng đã chốt: EXTENSION chèn form vào cổng thật

Govi là **extension trình duyệt**. Khi người dân mở trang chi tiết thủ tục trên Cổng
Dịch vụ công — cổng cũ (`vpcp.dichvucong.gov.vn/.../dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=X`)
hay cổng mới (`dichvucong.gov.vn/thu-tuc-hanh-chinh/<uuid>`) — extension:

1. Chèn nút **"Kê khai & nộp trực tuyến với Govi"** ngay dưới tên thủ tục.
2. Bấm nút → chèn **form kê khai** khớp giao diện cổng, ngay trên trang.
3. (đang làm tiếp) Đọc dữ liệu người dân điền, soát lỗi, neo cảnh báo tại ô; nhấc
   file giấy tờ gửi AI backend đọc (OCR).

KHÔNG clone lại cổng, KHÔNG panel nổi riêng. Chèn thẳng vào cổng thật → người dân
không rời trang, không cài app. Đây là câu trả lời cho tiêu chí *feasibility of integration*.

### Vì sao chèn form chứ không nộp thẳng

Trang chi tiết thủ tục trên cổng là **trang thông tin, không có form nộp** — nút "Nộp
trực tuyến" gốc đá người dân sang hệ thống chuyên ngành (Bộ Công an `dichvucong.dancuquocgia.gov.vn`,
hộ kinh doanh `hokinhdoanh.dkkd.gov.vn`), sau đăng nhập VNeID + chữ ký số. Nên form
Govi chèn là chỗ **soạn & soát** (guided intake + pre-submission check — đúng 2 tiêu
chí được chấm), không phải nộp thật. Việc nộp để hệ thống chuyên ngành lo.

**Và đây là lý do chiến lược, không chỉ là giải pháp tình thế:** chủ trương của Nhà
nước là gom hết về cổng quốc gia — điền một chỗ, nộp một chỗ, không còn bị đá sang
cổng từng bộ. Khi việc đó xong, trang chi tiết thủ tục SẼ có form ngay tại chỗ.
Govi chèn form vào **đúng vị trí form thật sẽ xuất hiện**, nên hôm nay là bản diễn
trước, còn ngày mai chỉ cần bỏ lớp vỏ MV3 là thành widget cổng nhúng sẵn — không
viết lại. Lập luận đầy đủ: **`docs/WHY-EMBED.md`**. Đây là câu trả lời chính cho
tiêu chí *feasibility of integration*, nên đừng để nó chỉ nằm trong đầu.

## Cấu trúc repo

```
govi/
├── govi-widget/            Monorepo (pnpm workspace)
│   ├── apps/extension/     ★ SẢN PHẨM: content script chèn form. Buildless.
│   │   ├── manifest.json   MV3, nạp forms.js → validate.js → ui.js → content.js (đúng thứ tự)
│   │   ├── forms.js        Định nghĩa form theo JSON (thêm thủ tục = thêm data)
│   │   ├── validate.js     Soát lỗi thuần (tất định) ở FE, data-driven từ forms.js
│   │   ├── ui.js           Component render + style (đóng khung .gv-*)
│   │   └── content.js      Điều phối: nhận diện cổng cũ/mới, phát hiện SPA, chèn nút, mount form
│   │   └── tests/          4 bộ test jsdom, chạy bằng node thuần (`pnpm test`)
├── govi-backend/           FastAPI: OCR, soát lỗi AI, smart search, telemetry, radar
├── govi-portal/            Next.js: bảng điều khiển cán bộ (client thuần của backend)
├── govi-infra/             Hạ tầng GCP: Terraform (VM, mạng, IAM) + Ansible (swarm, nginx)
│   └── terraform/keycloak/ ★ Root module RIÊNG: realm/client/role/user của Keycloak
├── docs/                   Spec + tài liệu dự thi (ONE-PAGER, ARCHITECTURE, AI-SAFETY, DEMO, PILOT)
├── reference/              MHTML trang thật (nguồn trích nội dung thủ tục)
├── problem.md, solution.md Đề bài + ý tưởng
```

**Cả 4 thành phần nằm trong CÙNG một repo** (monorepo). Trước đây `govi-backend/`
và `govi-portal/` là repo riêng bị `.gitignore` loại ra; lịch sử của chúng đã được
hút vào đây.

**`govi-widget/apps/web/` và `packages/shared/` đã bị GỠ.** Đó là bộ não đời đầu
(Next.js `/api/validate` gọi Claude). Extension đã trỏ thẳng về `govi-backend` từ
lâu nên hai thư mục đó thành code chết, và `apps/web/app/page.tsx` còn quảng cáo
sai rằng extension gọi tới nó. Vai trò "nguồn sự thật về mã lỗi" của
`packages/shared/src/validation/rules.ts` chuyển sang **`docs/error-codes.md`**.

## Hạ tầng & deploy

Chi tiết ở `govi-infra/README.md`. Những điều cần biết ngay:

- **Một VM** `govi-prod` (4 vCPU/8GB, Singapore `asia-southeast1-a`) chạy **Docker Swarm**,
  nginx làm reverse proxy + TLS cho cả backend lẫn portal. IP tĩnh **35.198.207.76**,
  DNS wildcard `*.vietnamaichallenge-govi.team` đã trỏ về đó.
  - `https://api.vietnamaichallenge-govi.team` → backend (stack `govi`)
  - `https://portal.vietnamaichallenge-govi.team` → portal (stack `portal`)
  - `https://auth.vietnamaichallenge-govi.team` → Keycloak (stack `keycloak`)
  - `https://obs.vietnamaichallenge-govi.team` → SigNoz (stack `signoz`) — quan trắc
- **Ở nhờ project `dailymate-499908`**, không phải project riêng: billing account đã chạm
  trần quota số project được trả tiền. Mọi tài nguyên Govi mang tiền tố `govi-`.
- **Push `main` là deploy**: GitHub Actions → OIDC/Workload Identity Federation (không có
  service-account key) → Cloud Build đóng image → ssh qua IAP gọi `/opt/govi/deploy.sh`.
- **Bí mật không nằm trong repo lẫn image**: `.env` chạy thật ở Secret Manager
  (`govi-backend-env`, `govi-portal-env`), VM kéo về lúc deploy và mount vào container.
  Sửa khoá = `gcloud secrets versions add ...` rồi deploy lại.
- **Sửa cấu hình VM** (nginx, stack, script) = sửa trong `govi-infra/ansible/` rồi chạy
  `./ansible/run.sh` — đừng sửa tay trên máy, lần chạy sau sẽ ghi đè.
- Vào máy: `gcloud compute ssh govi-prod --zone asia-southeast1-a --project dailymate-499908 --tunnel-through-iap`
  (port 22 không mở ra Internet, quyền do IAM quyết định).

## Extension — quy ước

- **Buildless.** 3 file JS thuần, load thẳng thư mục `apps/extension` qua "Load unpacked".
  Sửa xong: `chrome://extensions` → reload → F5 trang.
- **Chia sẻ namespace `window.GOVI`.** `forms.js` set `GOVI.forms`, `ui.js` set `GOVI.ui`
  + `GOVI.util`, `content.js` dùng cả hai. Thứ tự nạp trong manifest quan trọng.
- **KHÔNG Shadow DOM** cho form — cố ý, để dùng chính giao diện cổng + style riêng
  `.gv-*` (không dùng bootstrap của cổng, tránh cảm giác "nhựa").
- **Thêm thủ tục mới = thêm 1 khoá `ma_thu_tuc` vào `forms.js`.** Không đụng render.
  Field type: `text | date | tel | email | number | textarea | select`; thuộc tính:
  `required, half, placeholder, hint, options, inputmode, maxlength, pattern`.
- **`data-govi-field="<id>"`** trên mọi input/ô upload — khoá để đọc giá trị, nhấc file,
  neo cảnh báo. `id` cũng chính là `fieldId` gửi lên backend và ghi vào telemetry.
- **File mẫu tải xuống (`Upload.template`)** đóng gói sẵn trong `apps/extension/mau-don/`,
  khai trong `web_accessible_resources` của `manifest.json` (`mau-don/*/*`), `ui.js` tự vẽ
  link "Tải mẫu" khi upload có `template`:
  - Mẫu riêng một thủ tục: `mau-don/<ma_thu_tuc>/<id_upload>__<ten>.docx`.
  - Mẫu dùng chung nhiều thủ tục (cùng nghị định/thông tư): một bản duy nhất ở
    `mau-don/_shared/<ten>.docx`, mọi form liên quan trỏ `template` về cùng đường dẫn đó —
    sửa một chỗ, không rải bản sao lệch nhau.
- Màu chủ đạo khớp theme cổng: accent `#ce7a58` (trùng luôn màu primary của cổng mới).
- **2 giao diện cổng, content.js tự nhận diện** (không cần cấu hình thủ công):
  - Cổng cũ: tiêu đề `h1.main-title`, nút chèn vào `.pull-left` (cùng khối tiêu đề), form
    chèn ngay sau `.head`, `ma_thu_tuc` đọc thẳng từ query string URL.
  - Cổng mới (`dichvucong.gov.vn/thu-tuc-hanh-chinh/<uuid>`): tiêu đề `h3` đầu tiên trong
    `<main>`, nút chèn thành khối riêng (`#gv-launch-wrap`) ngay dưới hàng tiêu đề, form
    chèn ngay sau nút. URL chỉ có uuid — không có `ma_thu_tuc` — nên đọc bằng XPath từ ô
    "Mã thủ tục" trong bảng thông tin thủ tục đã render (`content.js:maThuTucFromPortalTable`).
  - Thêm giao diện cổng thứ 3 sau này: thêm 1 cặp `findXTitleEl` / `ensureButtonX` /
    `openFormX` theo đúng khuôn 2 cái hiện có, không đụng vào cặp còn lại.

## Test

Test thẳng trên **trang thật**:
- Cổng cũ: `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194`
  (vpcp không chặn như dichvucong.gov.vn).
- Cổng mới: `https://dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8-42e3-7208-be06-b276fc806cda`
  (thủ tục `2.001646` — Cấp Giấy phép sản xuất rượu công nghiệp).

Cả hai đều là SPA nên content.js chờ nội dung render (MutationObserver + poll) rồi mới chèn.
Không có Chrome để test tay thì dựng nhanh bằng `jsdom` + file mhtml trong `reference/`
(decode quoted-printable phần `Content-Type: text/html`, load 4 file JS qua `window.eval`,
kiểm `#gv-launch` / `#gv-form` xuất hiện đúng chỗ).

## Interface bộ não ↔ giao diện

Kết quả soát lỗi truyền qua hình dạng **`Issue`**
(`fieldId, severity, code, message, fix, citation?`) — khai ở
`govi-backend/app/schemas/common.py`. Bất kỳ bộ não nào trả đúng shape này là
extension vẽ cảnh báo được.

**`code` là trường quyết định giao diện, không phải trường phụ.** Mọi luật tất
định đều gán `code` (bảng đầy đủ ở `docs/error-codes.md`); issue do LLM nêu mà
không quy được về luật nào thì `code` để trống. `ui.js:isAiIssue` dựa vào đúng
điều đó để gắn nhãn "AI đọc được" — người dân phải phân biệt được cái gì kiểm
chắc chắn với cái gì AI đọc từ ảnh và có thể đọc nhầm.

**OCR file là backend của đội, không phải của Govi.** Extension chỉ nhấc `File` và giao đi
(cần khai `host_permissions` cho domain backend trong manifest), rồi nhận kết quả về vẽ lên.

## Xác thực (Keycloak)

Portal bắt đăng nhập; **người dùng không bao giờ thấy giao diện Keycloak**. Portal tự
vẽ form → POST `/api/v1/auth/login` → backend đổi user/mật khẩu lấy token bằng Direct
Access Grant (ROPC). Realm `govi`, đúng một role `admin`, tài khoản demo `admin`/`admin`.

- **Token siết tối thiểu**: scope chỉ còn `basic` + `roles` + `govi-minimal` (một mapper
  username), `full_scope_allowed=false` → token chỉ có `sub`, `preferred_username`,
  `realm_access.roles`. Không email, không họ tên, không `resource_access`.
- **Backend** kiểm chữ ký RS256 tại chỗ bằng JWKS đã cache, ghim `algorithms=["RS256"]`
  (chặn `alg:none` và đòn RS256→HS256), đối chiếu cả `iss`/`aud`/`azp`/`typ`.
  Chốt cửa đặt ở `APIRouter(dependencies=[Depends(require_admin)])` cho `/policies`,
  `/admin/insights`, `/admin/form-health` và `/submissions` — thêm route mới trong nhóm
  là tự động được bảo vệ.
  `/radar/signals` và `/insights` CỐ Ý để mở: đó là đường của extension/người dân.
- **Portal PHẢI tự kiểm token**, không được chỉ decode cookie: server action là endpoint
  POST công khai, client gọi thẳng được, nên không thể dựa vào việc "nút bị ẩn ở UI".
  `requireSession()` trong `app/(dashboard)/layout.tsx` gọi `/auth/me` để backend kiểm
  chữ ký thật; các action đổi dữ liệu cũng tự gọi `requireSession()` để hết phiên thì đá
  về trang đăng nhập thay vì hiện "Có lỗi xảy ra". Chốt chặn THẬT vẫn nằm ở backend.
  `proxy.ts` (tên mới của middleware trong Next 16) chỉ lo làm mới token + đá về
  `/dang-nhap` sớm, KHÔNG phải tầng bảo vệ.
- **`reviewedBy` lấy từ phiên**, không nhận từ body — trước đây cán bộ tự khai tên nên
  dấu vết kiểm duyệt bịa được.
- **⚠️ `AUTH_BYPASS`**: cờ ở CẢ backend (`.env`) lẫn portal (`.env.local`), bật thì bỏ
  qua đăng nhập hoàn toàn. **Production đang TẮT** (secret `govi-backend-env` v2) —
  đăng nhập thật đã chạy. Máy dev vẫn đang bật; muốn thử luồng thật ở local thì đặt
  `false` ở cả hai phía. Xem `govi-infra/README.md §Keycloak`.

**Đã chạy thật trên production** (18/07/2026): `admin`/`admin` →
`https://portal.vietnamaichallenge-govi.team` (`/` chuyển hướng sang `/dang-nhap`),
route quản trị trả 401 khi không token và 200 khi có, `/insights` + `/radar/signals`
vẫn mở cho extension.

## Quan trắc (SigNoz + OpenTelemetry)

`https://obs.vietnamaichallenge-govi.team` — trace, log, metric của backend. Đăng nhập
bằng `admin@vietnamaichallenge-govi.team`, mật khẩu ở secret `govi-signoz-env`.

- **Backend KHÔNG có code quan trắc.** Dockerfile chạy app qua `opentelemetry-instrument`,
  nó vá FastAPI/asyncpg/SQLAlchemy/httpx lúc khởi động. Thêm route mới là tự động có
  trace, không phải làm gì.
- **Cấu hình OTEL_* nằm ở `environment:` của backend trong `stack.yml`, KHÔNG ở `.env`** —
  `opentelemetry-instrument` chạy trước cả khi pydantic-settings đọc file, nó chỉ thấy
  biến môi trường thật. Cùng lý do với `GOVI_API_URL` của portal.
- **Sửa cấu hình SigNoz = sửa `govi-infra/signoz/casting.yaml` rồi `foundryctl forge`**,
  commit lại `pours/`, chạy `ansible/run.sh`, rồi `deploy.sh signoz`. SigNoz đã bỏ
  compose/swarm file dựng sẵn — mọi manifest do Foundry sinh. `pours/` là file sinh ra,
  đừng sửa tay.
- **Cổng OTLP 4317/4318 CỐ Ý không publish**: bản self-hosted không có ingestion key,
  hở ra Internet là ai cũng bơm được dữ liệu vào ClickHouse. Backend bắn qua overlay
  `govi-net` (alias `signoz-ingester`). Chỉ giao diện web ra ngoài, qua nginx + TLS.
- **Trần RAM là bắt buộc, không phải tuỳ chọn**: ClickHouse mặc định giành ~90% RAM của
  cả máy (nó nhìn RAM host chứ không nhìn cgroup) và sẽ bóp chết backend/Keycloak chạy
  cùng VM. Đã chặn hai lớp: `max_server_memory_usage_to_ram_ratio` + `deploy.resources.limits`.
- **Mật khẩu root phải đủ hoa + thường + số + ký tự đặc biệt, ≥12 ký tự.** Thiếu một loại
  là SigNoz chết lúc khởi động với đúng một dòng `failed to validate config "user"` —
  không hề nhắc chữ "password". Đừng sinh bằng `openssl rand -base64 | tr -d '/+='`:
  lệnh đó xoá sạch ký tự đặc biệt.

## ⚠️ Python: dev 3.14 ≠ container 3.12

`.venv` của máy dev là **Python 3.14**, còn `Dockerfile` chạy **python:3.12-slim**.
Khoảng lệch này ĐÃ làm production đổ một lần mà CI vẫn báo xanh: từ 3.14 (PEP 649)
annotation được đánh giá TRỄ, nên `list[uuid.UUID]` trong một class có method tên
`list` chạy ngon ở local mà `TypeError: 'function' object is not subscriptable` ở
3.12 ngay lúc import. Swarm thấy task exit(1) → `failure_action: rollback` → quay về
image cũ, và không ai biết vì CI vẫn "thành công".

**Trước khi push thay đổi lớn ở backend, chạy test bằng đúng bản Python của container:**

```sh
python3.12 -m venv .venv312 && .venv312/bin/pip install -e ".[dev]"
.venv312/bin/python -c "import app.main"   # bắt lỗi lúc import — chính cái container làm
.venv312/bin/python -m pytest -q
```

## Việc đang mở

- ~~Soát + neo cảnh báo trên form; nhấc file gửi AI backend~~ — XONG. Luồng nộp:
  tầng thuần ở FE chặn trước → nhấc file (base64) → `chrome.runtime.sendMessage`
  `GOVI_AI_VALIDATE` → `background.js` POST multipart `/api/v1/ai/validate`
  (part `payload` JSON + mỗi giấy tờ một part tên đúng `fieldId`) → gộp issue của
  hai tầng, vẽ callout tại ô + `recommend` ở khối riêng. Cần
  `FPT_MARKETPLACE_API_KEY` trong `govi-backend/.env` — thiếu thì backend trả 503
  và extension chỉ soát tầng thuần.
- ~~Phân biệt "AI gợi ý" vs "luật chắc chắn" trên giao diện~~ — XONG (`ui.js:isAiIssue`,
  test ở `apps/extension/tests/issue-source.test.mjs`).
- **AI sinh form cho thủ tục chưa cấu hình**: đọc nội dung thủ tục trên trang → LLM sinh JSON form.
- **Thẩm định dữ liệu pháp lý** cho phần corpus chưa đạt `detailed` (6/25 thủ tục đã
  đạt) — tiêu chí chấm accuracy, quan trọng nhất.
- **Bộ eval do người ngoài đội soạn.** Số hiện tại do chính đội soạn nên alias và câu
  hỏi cùng một nguồn → lạc quan hơn thực tế. Xem `docs/AI-SAFETY.md`.
- **`verified_form_rules` đang rỗng** (`manifest.json`), safety contract khai
  `include_only_when_form_state_field_verified` nhưng chưa rule nào qua kiểm định.

## Kỹ thuật

**Mọi suy luận chạy qua FPT AI Marketplace, KHÔNG dùng Claude/Anthropic.** Client
OpenAI-compatible ở `app/services/ai/fpt_client.py`; không có `@anthropic-ai/sdk`,
không có `ANTHROPIC_API_KEY` ở đâu trong đường chạy thật. Đây là lựa chọn có chủ ý,
không phải tạm bợ: dữ liệu hành chính của công dân Việt Nam được xử lý bởi hạ tầng
trong nước — điều kiện gần như bắt buộc để tích hợp thật vào dịch vụ công.

| Việc | Model | Ràng buộc đầu ra |
|---|---|---|
| Soát ngữ nghĩa | `gpt-oss-120b` (`fpt_reasoning_model`) | forced tool `report_issues` + `enum` 15 mã lỗi |
| Đọc ảnh giấy tờ | `Qwen2.5-VL-7B-Instruct` (`fpt_vlm_model`) | prompt-JSON + hàng rào tất định `cross_check` |
| Đồng thuận VLM | + `gemma-3-27b-it` | so khớp thuần Python |
| Cổng từ chối tìm kiếm | `bge-reranker-v2-m3` | chỉ phán "có liên quan không" |

- ⚠️ `fpt_text_model` hiện **trùng** `fpt_vlm_model` (khoá marketplace mới được tick
  quyền VLM). Nhánh "dùng text model rẻ hơn" trong `ocr_validate_service.py` vì vậy
  đang gọi đúng con VLM đó, và logic fallback 404 thành no-op. Sửa khoá là hết.
- Soát lỗi hai tầng: luật tất định (`apps/extension/validate.js`, mã lỗi ở
  `docs/error-codes.md`) + LLM structured output. **Tầng LLM lỗi thì vẫn trả kết
  quả tầng tất định** — không bao giờ để người dân trắng tay vì AI chết.
- Extension buildless: không build, không typecheck (JS thuần). Test:
  `cd govi-widget && pnpm test` (4 bộ jsdom).
- Backend: `.venv312/bin/python -m pytest -q` — 397 test.
