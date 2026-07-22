# Kiến trúc Govi

Tài liệu này mô tả hệ thống **đang chạy thật**, không phải hệ thống dự định.
Mọi thành phần trong sơ đồ đều đã deploy và truy cập được.

---

## 1. Sơ đồ hệ thống

```mermaid
flowchart TB
    subgraph citizen["Máy người dân"]
        portal_page["Trang thủ tục trên<br/>Cổng Dịch vụ công<br/>(vpcp.dichvucong.gov.vn<br/>dichvucong.gov.vn)"]
        ext["Extension Govi (MV3, buildless)<br/>content.js · forms.js · validate.js · ui.js<br/>radar.js · insights.js · telemetry.js"]
        sw["background.js<br/>(service worker)"]
        portal_page -.->|"content script<br/>chèn form vào DOM"| ext
        ext -->|"chrome.runtime<br/>sendMessage"| sw
    end

    subgraph gcp["GCP — VM govi-prod, Docker Swarm, Singapore"]
        nginx["nginx — reverse proxy + TLS"]
        be["govi-backend (FastAPI)<br/>api.vietnamaichallenge-govi.team"]
        po["govi-portal (Next.js)<br/>portal.vietnamaichallenge-govi.team"]
        kc["Keycloak<br/>auth.vietnamaichallenge-govi.team"]
        sn["SigNoz<br/>obs.vietnamaichallenge-govi.team"]
        nginx --> be
        nginx --> po
        nginx --> kc
        nginx --> sn
        po -->|"HTTP, đường DUY NHẤT<br/>portal lấy dữ liệu"| be
        be -->|"kiểm RS256<br/>bằng JWKS cache"| kc
        be -.->|"OTLP qua overlay govi-net<br/>cổng 4317/4318 KHÔNG publish"| sn
    end

    subgraph data["Dữ liệu"]
        pg[("PostgreSQL / Neon<br/>field_events · policies<br/>field_insights · submissions")]
        gcs[("GCS<br/>file giấy tờ<br/>DB chỉ giữ path + sha256")]
        corpus["Corpus tra cứu (file, in-RAM)<br/>25 procedure card · 108 chunk<br/>39 nguồn · BM25 index"]
    end

    subgraph fpt["FPT AI Marketplace (OpenAI-compatible)"]
        vlm["Qwen2.5-VL-7B<br/>gemma-3-27b-it<br/>— đọc ảnh giấy tờ"]
        llm["gpt-oss-120b<br/>— soát ngữ nghĩa, trích luật"]
        rr["bge-reranker-v2-m3<br/>— cổng từ chối"]
    end

    sw -->|"HTTPS"| nginx
    be --> pg
    be --> gcs
    be --> corpus
    be --> vlm
    be --> llm
    be --> rr

    officer(["Cán bộ"]) --> po
```

---

## 2. Hai đường đi, hai đối tượng

Govi phục vụ **hai** người dùng bằng **một** bộ máy soát lỗi. Đây là quyết định
kiến trúc trung tâm, không phải tiện thể.

```mermaid
flowchart LR
    subgraph A["Đường người dân — CÔNG KHAI"]
        a1["Mở trang thủ tục"] --> a2["Kê khai trên form Govi"]
        a2 --> a3["Tầng thuần soát tại chỗ<br/>(không gọi mạng)"]
        a3 --> a4["Bấm 'Kiểm tra bằng AI'<br/>→ OCR + soát ngữ nghĩa"]
        a4 --> a5["Bấm 'Nộp hồ sơ'<br/>→ ghi vào sổ"]
    end
    subgraph B["Đường cán bộ — SAU ĐĂNG NHẬP"]
        b1["Hồ sơ nhận về<br/>kèm bản AI soát sẵn"] --> b2["Duyệt / từ chối"]
        b3["Form Health:<br/>ô nào hay sai nhất"] --> b4["Duyệt gợi ý<br/>trước khi tới người dân"]
        b5["Soạn chính sách<br/>+ điều kiện thụ hưởng"] --> b6["Duyệt & xuất bản"]
    end
    a5 --> b1
    a3 -.->|"telemetry ẩn danh<br/>KHÔNG gửi giá trị đã điền"| b3
    b4 -.->|"gợi ý đã duyệt, đã cache"| a2
    b6 -.->|"radar: chính sách tìm đúng người"| a1
```

Vòng lặp `a3 → b3 → b4 → a2` là thứ làm Govi khác một trình soát lỗi thông thường:
lỗi của người dân hôm nay trở thành gợi ý cứu người dân ngày mai, **sau khi có cán
bộ duyệt**. Chi tiết: [insight-spec.md](insight-spec.md).

---

## 3. Luồng soát một hồ sơ

```mermaid
sequenceDiagram
    autonumber
    participant U as Người dân
    participant E as Extension
    participant B as background.js
    participant API as govi-backend
    participant M as FPT Marketplace

    U->>E: điền form + đính kèm giấy tờ
    E->>E: tầng thuần (validate.js)<br/>9 nhóm luật tất định
    Note over E: Lỗi chặn được ở đây thì<br/>KHÔNG tốn một lượt gọi model nào
    U->>E: bấm "Kiểm tra bằng AI"
    E->>B: GOVI_AI_VALIDATE (payload + file base64)
    Note over E,B: file lớn → rơi về chrome.storage.session,<br/>chỉ chuyền key
    B->>API: POST /ai/validate (multipart)
    API->>M: VLM đọc ảnh giấy tờ
    M-->>API: trường đã trích
    API->>API: cross_check tất định<br/>lọc giá trị bất hợp lý
    API->>M: LLM soát ngữ nghĩa<br/>(forced tool + enum 15 mã lỗi)
    M-->>API: danh sách Issue
    API-->>B: Issue[] + extracted + verdict
    B-->>E: kết quả
    E->>U: cảnh báo neo tại ô;<br/>issue thiếu `code` mang nhãn "AI đọc được"
    Note over U,E: "Nộp hồ sơ" là nút RIÊNG.<br/>Soát xong KHÔNG bao giờ tự nộp.
```

**Vì sao tách hai nút.** Soát là thao tác đọc, nộp là thao tác ghi. Gộp lại thì
người dân bấm "kiểm tra" mà hồ sơ đã vào sổ — không lấy lại được. Xem `content.js`.

**Vì sao tầng thuần chạy trước.** Ba lý do xếp theo thứ tự quan trọng: (1) lỗi
định dạng bắt được chắc chắn, không cần model; (2) không tốn tiền suy luận cho
những lỗi hiển nhiên; (3) chạy tại máy nên không có gì rời khỏi trình duyệt.

---

## 4. Vì sao chèn form vào cổng, không dựng cổng mới

> Lập luận đầy đủ — gồm cả phần định hướng hợp nhất về cổng quốc gia và vì sao
> Govi được thiết kế cho trạng thái đó — ở [WHY-EMBED.md](WHY-EMBED.md). Phần dưới
> chỉ tóm hệ quả kỹ thuật.

Trang chi tiết thủ tục trên Cổng Dịch vụ công là **trang thông tin, không có form
nộp**. Nút "Nộp trực tuyến" gốc đá người dân sang hệ thống chuyên ngành — Bộ Công
an (`dichvucong.dancuquocgia.gov.vn`), hộ kinh doanh (`hokinhdoanh.dkkd.gov.vn`) —
nơi cần đăng nhập VNeID và chữ ký số.

Nên form Govi chèn vào là chỗ **soạn và soát** (guided intake + pre-submission
check), không phải chỗ nộp. Việc nộp để hệ chuyên ngành lo.

Hệ quả kiến trúc: Govi **không cần cổng thay đổi gì** để chạy được. Đó là toàn bộ
lập luận về tính khả thi tích hợp — chi tiết ở [PILOT.md](PILOT.md).

Extension tự nhận diện **hai giao diện cổng** khác nhau (cổng cũ đọc `ma_thu_tuc`
từ query string; cổng mới chỉ có uuid nên phải đọc bằng XPath từ bảng thông tin đã
render). Thêm giao diện thứ ba = thêm một cặp `findXTitleEl`/`ensureButtonX`/
`openFormX`, không đụng cặp cũ.

---

## 5. Phân tầng backend

```
request → app/api/v1/      định tuyến, xác thực, kiểm shape
        → app/services/    nghiệp vụ (nơi mọi quyết định nằm)
        → app/repositories/ truy vấn
        → app/models/      bảng
```

Tầng AI (`app/services/ai/`, 24 file) **stateless** — đọc corpus từ file, không
qua repository. Corpus 25 thủ tục nằm trọn trong RAM (BM25 vài trăm KB), ở quy mô
này không cần pgvector.

| Nhóm | Cửa | Vì sao |
|---|---|---|
| `/policies`, `/admin/insights`, `/admin/form-health`, `/submissions` | `require_admin` khai ở `APIRouter(dependencies=[...])` | thêm route mới trong nhóm là **tự động** được bảo vệ |
| `/ai/*`, `/insights`, `/radar/signals`, `/telemetry` | mở, có chủ ý | đường của extension — người dân chưa có danh tính. Sau khi tích hợp vào cổng thì thừa hưởng đăng nhập VNeID, không dựng hệ danh tính thứ hai. Xem [AI-SAFETY.md](AI-SAFETY.md) |

---

## 6. Quan trắc: không có một dòng code nào

Dockerfile chạy app qua `opentelemetry-instrument`, nó vá FastAPI/asyncpg/
SQLAlchemy/httpx lúc khởi động. Thêm route mới là tự động có trace.

Cấu hình `OTEL_*` nằm ở `environment:` của `stack.yml`, **không** ở `.env` —
`opentelemetry-instrument` chạy trước cả khi pydantic-settings đọc file, nó chỉ
thấy biến môi trường thật.

Cổng OTLP 4317/4318 **cố ý không publish**: bản self-hosted không có ingestion key,
hở ra Internet là ai cũng bơm được dữ liệu vào ClickHouse.

---

## 7. Những quyết định đã trả giá để biết

Phần này ghi lại các lựa chọn có vẻ lạ nhưng có lý do đo được.

**BM25 xếp hạng, cross-encoder chỉ làm cổng từ chối.** Đo trên 68 ca in-scope: để
reranker xếp lại làm Recall@1 tụt 0.933 → 0.844 và variant accuracy 0.864 → 0.727.
Reranker giỏi phán "có liên quan không", không giỏi phán "cái nào đúng hơn".

**Dense retrieval đã cài nhưng không bật.** Cùng lý do trên, ở quy mô 25 thủ tục.
Code + số đo giữ lại để bật khi corpus lớn hơn. Xem README mục "Trạng thái trung thực".

**Không Shadow DOM cho form.** Cố ý, để form dùng chính giao diện cổng thay vì
trông như một hộp ngoại lai dán đè lên.

**Portal không nói chuyện với Postgres.** Chốt chặn lúc xuất bản chính sách nằm ở
service bên backend; portal ghi thẳng DB là mở đường vòng qua mọi chốt. Đọc cũng
đi qua backend nốt — trước kia portal đọc thẳng Neon bằng Drizzle nên mọi phép
tính tồn tại hai bản và hai bản lệch nhau.

**Python 3.12 ở cả dev lẫn container.** Máy dev từng chạy 3.14; từ 3.14 (PEP 649)
annotation được đánh giá trễ, nên `list[uuid.UUID]` trong class có method tên
`list` chạy ngon ở local mà `TypeError` ở 3.12 ngay lúc import. Swarm thấy task
exit(1) → rollback về image cũ, và CI vẫn báo xanh nên không ai biết.

**Trần RAM cho ClickHouse là bắt buộc.** Nó nhìn RAM host chứ không nhìn cgroup,
mặc định giành ~90% RAM cả máy và bóp chết backend/Keycloak chạy cùng VM.

---

## 8. Bản đồ mã nguồn

```
govi/
├── govi-widget/apps/extension/   ★ sản phẩm — MV3 buildless, 3 nhóm content script
│   ├── manifest.json             thứ tự nạp CHÍNH LÀ dependency graph
│   ├── forms.js                  135 thủ tục — thêm thủ tục = thêm data
│   ├── validate.js               9 nhóm luật tất định, mọi luật đều gán `code`
│   ├── ui.js                     render + style .gv-* + phân biệt nguồn cảnh báo
│   ├── content.js                nhận diện 2 giao diện cổng, SPA-aware, điều phối
│   ├── radar.js / insights.js / telemetry.js / search.js / legal-explain.js
│   └── tests/                    4 bộ test jsdom, chạy bằng node thuần
├── govi-backend/                 FastAPI — xem §5
│   ├── app/services/ai/          24 file: OCR, smart search, validate, policy extract
│   ├── app/data/smart_search/v1/ corpus có manifest + sha256 từng file
│   └── tests/                    397 test
├── govi-portal/                  Next.js — client thuần của backend
├── govi-infra/                   Terraform + Ansible + SigNoz (Foundry)
└── docs/                         spec + tài liệu này
```
