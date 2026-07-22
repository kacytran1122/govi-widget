# Govi — hạng mục cần cải thiện (chấm điểm hackathon)

Tài liệu theo dõi các điểm yếu từ đánh giá senior judge (**65/90**).  
Mỗi mục ghi trạng thái; sau khi sửa phải **chạy test** trước khi đánh dấu xong.

**Phạm vi:** chỉ extension chèn form vào cổng DVC + backend — không làm chat/web demo/Chrome Store.

**Chú thích trạng thái:** `⬜ chưa làm` · `🔄 đang làm` · `✅ xong` · `⏸ hoãn`

---

## P0 — Chất lượng kỹ thuật & an toàn vận hành

| # | Hạng mục | Tiêu chí | Trạng thái | Ghi chú |
|---|----------|----------|------------|---------|
| 1 | **pytest trong CI** trước deploy | Chất lượng triển khai | ✅ | Job `test` trong `.github/workflows/deploy-backend.yml` |
| 2 | **HTTP test `/api/v1/ai/validate`** | Chất lượng triển khai | ✅ | `govi-backend/tests/test_ai_validate.py` |
| 3 | **Rate limit endpoint AI tốn kém** | An toàn AI | ✅ | Middleware + `AI_RATE_LIMIT_PER_MINUTE` |
| 4 | E2E test validate **có file multipart** (mock OCR) | Chất lượng triển khai | ✅ | `test_ai_validate.py` — mock OCR pipeline |

---

## P2 — Grounding & độ tin cậy

| # | Hạng mục | Tiêu chí | Trạng thái | Ghi chú |
|---|----------|----------|------------|---------|
| 9 | **Đồng bộ `forms.js` ↔ `packages/shared`** (100 vs 1 thủ tục) | Grounding | ✅ | `sync-forms-catalog.mjs` + `forms-catalog.json` + test |
| 10 | Citation pháp lý có hệ thống cho mọi form | Grounding | ✅ | legalBasis mọi form + cite field/upload demo + validate/UI |
| 11 | **Blind eval smart search** (người ngoài viết câu hỏi) | Grounding | ✅ | `blind_eval.json` + `test_blind_eval.py` (6 ca) |
| 12 | Benchmark validate trên thủ tục **ngoài checklist prompt** | Grounding | ✅ | Checklist + role map `1.001612`, `test_validate_prompts.py` |
| 13 | Bind `citizen_id` / session VNeID thật | An toàn AI | ⏸ | Ngoài phạm vi extension-only (mock cố ý) |

---

## P3 — Kiến trúc & UX

| # | Hạng mục | Tiêu chí | Trạng thái | Ghi chú |
|---|----------|----------|------------|---------|
| 14 | Gỡ drift **`apps/web` vs `govi-backend`** (document hoặc hợp nhất) | Chất lượng | ✅ | README `govi-widget` + `govi-backend` |
| 15 | `requiredWhen` / checklist thích ứng trong extension upload | UX AI-Native | ✅ | validate.js + ui.syncUploads + form HKD 1.001612 |
| 16 | Voice / accessibility (solution.md) | UX | ⏸ | Ngoài phạm vi extension-only |
| 17 | Circuit breaker / fallback khi FPT Marketplace down | An toàn AI | ✅ | `fpt_chat_completion` + `CircuitBreaker` |

---

## Quy trình sửa

1. Chọn mục P0 trước (impact cao, scope nhỏ).
2. Sửa code.
3. Chạy test:
   ```powershell
   cd govi-backend
   python -m pytest -q
   ```
4. Cập nhật cột **Trạng thái** trong bảng trên.
5. Commit khi user yêu cầu.

---

## Lịch sử

| Ngày | Mục | Thay đổi |
|------|-----|----------|
| 2026-07-18 | #1–#3 | CI pytest gate, test `/ai/validate`, rate limit AI |
| 2026-07-18 | (kèm #1) | Sửa test smart_search/profile lỗi thời — khớp engine lexical thật |
| 2026-07-18 | #4 | E2E test validate multipart + mock OCR pipeline |
| 2026-07-18 | #14 | README làm rõ extension → backend, apps/web chỉ dev |
| 2026-07-18 | #17 | Circuit breaker FPT — ngưng gọi sau 5 lỗi liên tiếp / 60s |
| 2026-07-18 | #15 | requiredWhen upload — checklist thích ứng theo select |
| 2026-07-18 | #9,#11,#12 | forms-catalog sync, blind eval search, validate prompt HKD |
| 2026-07-18 | #10 | Citation pháp lý — legalBasis 135 form, cite demo, validate/UI |
