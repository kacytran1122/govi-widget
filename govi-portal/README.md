# Govi Portal

Cổng quản trị cho **cơ quan nhà nước**: theo dõi thủ tục, hồ sơ kê khai và **sức khoẻ
biểu mẫu** — thủ tục nào đang làm khó dân, kẹt ở ô nhập nào.

Dữ liệu gốc là bảng `field_events` do extension Govi đẩy về (xem `../docs/telemetry-spec.md`),
nhưng portal **không đọc thẳng Postgres** — mọi thứ đi qua API của `govi-backend`.

## Chạy

Cần `govi-backend` chạy sẵn (mặc định `http://localhost:8000`) — portal không có
nguồn dữ liệu nào khác.

```bash
cp .env.example .env.local     # điền GOVI_API_URL nếu backend không ở cổng mặc định
pnpm install
pnpm dev                       # http://localhost:3000
```

Chưa có lượt dùng thật thì sinh dữ liệu demo bằng script seed **bên `govi-backend`**
(trước đây script này nằm ở portal, đã chuyển sang Python cùng chỗ với DB).

## Kiến trúc

```
app/
  layout.tsx            AntdRegistry + ConfigProvider (theme, locale vi)
  (dashboard)/          Route group: dùng chung AppShell, force-dynamic
    page.tsx            Tổng quan
    ho-so/, thu-tuc/…   Các trang khác
components/
  ui/          ★ RANH GIỚI ANT DESIGN — chỉ đây được import "antd"
  layout/      AppShell, Sidebar, Topbar, cấu hình nav
  providers/   AntdProvider
features/      ★ Theo DOMAIN, không theo loại file
  form-health/   queries.ts (gọi API) · types.ts · *-table.tsx (giao diện)
  submissions/   queries.ts · actions.ts (server action) · schema.ts (zod)
lib/           api.ts (client backend) · theme.ts (token) · action.ts · env.ts · format.ts
```

### 5 quy tắc giữ cho code khỏi rối

1. **Chỉ `components/ui/**` được import từ `"antd"`.** Chỗ khác import từ
   `@/components/ui`. ESLint chặn (`no-restricted-imports`) nên không thể quên.
   Muốn đổi antd hay sửa một component cho khớp Figma → sửa đúng một nơi.
   *Cùng luật với `@ant-design/icons`* — đi qua `components/ui/icons.tsx`, vì package
   icon gọi `createContext` nhưng không khai `"use client"`, import thẳng từ Server
   Component là nổ lúc build.

2. **Màu chỉ sống trong `lib/theme.ts`.** Không hardcode mã hex ở component.

3. **Đọc = `features/*/queries.ts`** (có `import "server-only"`), gọi thẳng từ
   Server Component qua `api.get`. Không dựng API nội bộ để tự gọi chính mình, và
   không mở kết nối DB — portal không có.

4. **Ghi = `features/*/actions.ts`**, luôn bọc `createAction(zodSchema, handler)` và
   gọi `api.post/patch`. Action là endpoint POST công khai → `await requireSession()`
   ngay đầu handler, không dựa vào việc ẩn nút ở UI. (Chốt chặn thật vẫn ở backend;
   lớp này để hết phiên thì đá về đăng nhập chứ không hiện lỗi khó hiểu.)

5. **Thêm trang = thêm 1 mục vào `components/layout/nav.ts`** + tạo route tương ứng
   trong `app/(dashboard)/`. Sidebar và tiêu đề topbar tự theo.

### Ranh giới với `govi-backend`

`govi-backend` (FastAPI) **sở hữu dữ liệu** — Alembic là nguồn sự thật duy nhất của
schema, và mọi phép tính (Friction Score, phân trang, cắt cột chứa dữ liệu người dân)
sống ở đó. Portal là **client thuần**: không kết nối Postgres, không chạy migration,
không có `drizzle-orm`/`pg` trong `package.json`.

Kiểu TypeScript ở `features/*/types.ts` và `queries.ts` viết tay theo response API.
Backend đổi cột thì sửa cho khớp — `pnpm exec tsc --noEmit` không bắt được lệch này,
vì nó là ranh giới mạng.

Hệ quả cần nhớ: ngày tháng qua JSON là **chuỗi ISO**, không phải `Date`. Muốn sort
hay format thì `new Date(...)` trước.

## Thiết kế

Bố cục, spacing, bo góc, thang chữ **và bảng màu** lấy nguyên từ Figma
*Tazkee — Task Management Dashboard* (node `165-292`) — kể cả accent xanh
`#3388FF`. Toàn bộ nằm trong `lib/theme.ts`:

- `brand` — màu (`accent*` là Primary/Blue của Figma; đổi cả portal sang nâu cam
  `#CE7A58` của extension Govi thì chỉ sửa khối này).
- `typo` — thang chữ (`pageTitle` 24/500, `stat` 42/500, `cardTitle` 16/600 …),
  spread vào `style` thay vì gõ lại `fontSize`/`fontWeight` ở component.
- `radius` (card 14, chip 8, ô icon 10, pill 50), `shadow`, `frame`
  (sidebar 241, topbar 76, lề nội dung 32), `sidebarBackground`.

Sidebar cố ý **không** dùng `Menu` của antd: Figma đánh dấu mục đang chọn bằng
nền trắng + đổ bóng toả đều, `Menu` chỉ tô nền phẳng được.

Sidebar thu gọn được (241 → 76, còn icon + tooltip): bấm nút pill ở cạnh phải
sidebar hoặc nút ☰ ở topbar. Trạng thái lưu trong `localStorage`, đọc bằng
`useSyncExternalStore` (server không có `localStorage` → `getServerSnapshot`
trả `false`, React tự đồng bộ sau hydrate). Màn dưới `lg` bị ép thu gọn nhưng
**không** ghi đè lựa chọn đã lưu. Mọi transition dùng chung `motion.collapse`.

## Kiểm tra

```bash
npx tsc --noEmit    # typecheck
npx eslint .        # gồm cả luật ranh giới antd
pnpm build
```
