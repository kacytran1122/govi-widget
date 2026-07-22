# govi-widget

Nơi ở của extension Govi. Xem **[../CLAUDE.md](../CLAUDE.md)** để biết hướng đi và
kiến trúc, `../docs/` cho các spec (telemetry, insight, mã lỗi).

- `apps/extension/` — sản phẩm duy nhất: content script chèn form kê khai vào cổng
  Dịch vụ công. **Buildless** — JS thuần, không bundler, không typecheck.

`apps/web/` và `packages/shared/` đã gỡ: extension gọi thẳng `govi-backend`
(`/api/v1/ai/validate`) nên tầng API trung gian ở đây không còn ai dùng.

## Chạy

Không có bước build. Vào `chrome://extensions` → bật Developer mode →
**Load unpacked** → chọn thư mục `apps/extension`. Sửa code xong: reload extension
rồi F5 trang cổng.

```bash
pnpm install
pnpm sync:catalog       # forms.js → packages/shared/src/forms-catalog.json
pnpm sync:legal-basis   # forms.js → apps/extension/legal-basis.generated.js
pnpm test               # jsdom: mount-poll, required-when, submit, catalog, citations, nudge, issue-source
```

Test dựng trang cổng giả bằng `jsdom` + MHTML trong `../reference/`, nạp các file JS
qua `window.eval` đúng thứ tự manifest — bắt được lỗi chèn nút/mount form mà không
cần mở Chrome.
