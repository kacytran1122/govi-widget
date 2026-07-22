import type { ReactNode } from "react";

import { Alert, Col, Flex, PageHeader, Pill, Row, SectionCard } from "@/components/ui";
import { getBackendStatus } from "@/features/settings/queries";
import { env } from "@/lib/env";
import { authBypassed } from "@/lib/session-cookies";
import { getSession } from "@/lib/session";
import { brand, radius, typo } from "@/lib/theme";

/**
 * Cài đặt — trang CHỈ ĐỌC, cố ý.
 *
 * Không có nút nào ở đây vì portal thật sự không sửa được những thứ này: tài
 * khoản và phân quyền do Keycloak giữ, cấu hình chạy thật nằm ở Secret Manager
 * và `.env` mount vào container. Vẽ một nút "Lưu" không nối vào đâu thì tệ hơn
 * là không có nút — cán bộ bấm, thấy im lặng, rồi mất lòng tin vào cả portal.
 *
 * Nên phần "chưa làm được" bên dưới GHI THẲNG RA là chưa có, kèm chỗ làm thật.
 *
 * ⚠️ Server Component: chỉ RENDER component từ `@/components/ui`, không
 * destructure (`Typography.Paragraph` → undefined). Chữ dài dùng thẻ HTML thường.
 */

/* ── Mảnh dựng dùng lại trong trang ───────────────────────────────────────── */

/** Một dòng "nhãn — giá trị". Giá trị canh phải để mắt dò xuống một cột. */
function Row2({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 16,
        alignItems: "baseline",
        justifyContent: "space-between",
        padding: "10px 0",
        borderBottom: `1px solid ${brand.borderFaint}`,
      }}
    >
      <span style={{ ...typo.body, color: brand.inkSubtle, flexShrink: 0 }}>{label}</span>
      <span style={{ ...typo.bodyMedium, color: brand.ink, textAlign: "right", minWidth: 0 }}>
        {children}
      </span>
    </div>
  );
}

/** Giá trị kỹ thuật (URL, tên biến) — đơn sắc để phân biệt với chữ thường. */
function Mono({ children }: { children: ReactNode }) {
  return (
    <code
      style={{
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 13,
        background: brand.sunken,
        borderRadius: radius.chip,
        padding: "2px 8px",
        wordBreak: "break-all",
      }}
    >
      {children}
    </code>
  );
}

/** Việc portal CHƯA làm được, kèm chỗ làm thật. Nói thẳng, không hứa. */
function NotYet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ padding: "10px 0", borderBottom: `1px solid ${brand.borderFaint}` }}>
      <Flex align="center" gap={8} style={{ marginBottom: 2 }}>
        <span style={{ ...typo.bodyStrong, color: brand.ink }}>{title}</span>
        <Pill tone="neutral">Chưa có trên portal</Pill>
      </Flex>
      <div style={{ ...typo.body, color: brand.inkBody, maxWidth: 720 }}>{children}</div>
    </div>
  );
}

export default async function SettingsPage() {
  // `getSession()` chứ không `requireSession()`: layout đã chặn rồi, gọi lại chỉ
  // tốn thêm một lượt `/auth/me`. `cache()` gói theo request nên đây là cùng một
  // lượt gọi với layout, không phải lượt thứ hai.
  const user = await getSession();
  const backend = await getBackendStatus();
  const bypass = authBypassed();

  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Cài đặt"
          description="Thông tin phiên đăng nhập và trạng thái hệ thống. Trang này chỉ đọc."
        />
      </Col>

      {/* Bypass đang bật nghĩa là KHÔNG AI phải đăng nhập để vào portal. Ở
          production đây là sự cố an ninh, không phải một tuỳ chọn — nên nó phải
          hét lên ngay đầu trang chứ không nằm lẫn trong bảng thông số. */}
      {bypass ? (
        <Col span={24}>
          <Alert
            type="error"
            showIcon
            title="Đang TẮT đăng nhập (AUTH_BYPASS=true)"
            description="Portal đang bỏ qua đăng nhập hoàn toàn và dùng một tài khoản giả. Chỉ dùng khi phát triển ở máy cá nhân. Nếu thấy dòng này trên máy chạy thật, đặt lại AUTH_BYPASS=false ở CẢ portal lẫn backend rồi triển khai lại ngay."
          />
        </Col>
      ) : null}

      <Col xs={24} xl={12}>
        <SectionCard
          title="Phiên đăng nhập"
          description="Danh tính lấy từ token Keycloak, do backend kiểm chữ ký."
        >
          <Row2 label="Tên đăng nhập">{user?.username ?? "-"}</Row2>
          <Row2 label="Quyền">
            {user?.roles.length ? (
              <Flex gap={6} wrap justify="flex-end">
                {user.roles.map((role) => (
                  <Pill key={role} tone={role === "admin" ? "success" : "neutral"}>
                    {role}
                  </Pill>
                ))}
              </Flex>
            ) : (
              "-"
            )}
          </Row2>
          <Row2 label="Mã người dùng">
            <Mono>{user?.subject ?? "-"}</Mono>
          </Row2>

          <p style={{ ...typo.caption, color: brand.inkMuted, margin: "12px 0 0", maxWidth: 640 }}>
            Token của Govi cố ý siết tối thiểu: chỉ có mã người dùng, tên đăng nhập và danh sách
            quyền. Không có email, không có họ tên - portal không cần biết, nên không xin.
          </p>
        </SectionCard>
      </Col>

      <Col xs={24} xl={12}>
        <SectionCard
          title="Kết nối backend"
          description="Portal không có nguồn dữ liệu nào khác ngoài API này."
        >
          <Row2 label="Trạng thái">
            {backend.ok ? (
              <Pill tone="success" dot>
                Kết nối được
              </Pill>
            ) : (
              <Pill tone="danger" dot>
                Không kết nối được
              </Pill>
            )}
          </Row2>
          <Row2 label="Địa chỉ API">
            <Mono>{env.GOVI_API_URL}</Mono>
          </Row2>
          {backend.ok ? (
            <>
              <Row2 label="Tên dịch vụ">{backend.health.app}</Row2>
              <Row2 label="Môi trường backend">
                <Mono>{backend.health.env}</Mono>
              </Row2>
            </>
          ) : (
            <Row2 label="Chi tiết">{backend.reason}</Row2>
          )}
          <Row2 label="Môi trường portal">
            <Mono>{env.NODE_ENV}</Mono>
          </Row2>

          {!backend.ok ? (
            <div style={{ marginTop: 14 }}>
              <Alert
                type="warning"
                showIcon
                title="Các trang số liệu sẽ trống"
                description="Mọi trang khác của portal đọc dữ liệu qua API này. Backend không phản hồi thì chúng báo lỗi chứ không có dữ liệu dự phòng - portal cố ý không giữ bản sao nào."
              />
            </div>
          ) : null}
        </SectionCard>
      </Col>

      <Col span={24}>
        <SectionCard
          title="Chưa làm được trên portal"
          description="Liệt kê thật để không ai đi tìm một nút không tồn tại."
        >
          <NotYet title="Tạo / khoá tài khoản cán bộ">
            Người dùng và quyền do Keycloak giữ (realm <Mono>govi</Mono>). Hiện realm chỉ có đúng
            một quyền <Mono>admin</Mono>. Thêm hay khoá tài khoản làm ở giao diện quản trị
            Keycloak, không phải ở đây.
          </NotYet>
          <NotYet title="Đổi mật khẩu">
            Cũng thuộc Keycloak. Portal cố ý không đụng vào mật khẩu: nó chỉ chuyển tên và mật khẩu
            về backend một lần lúc đăng nhập, không lưu lại gì.
          </NotYet>
          <NotYet title="Sửa cấu hình hệ thống">
            Khoá API, chuỗi kết nối và các biến môi trường chạy thật nằm ở Secret Manager của GCP,
            container nạp lúc khởi động. Sửa được từ trình duyệt nghĩa là một lỗ hổng ở portal cũng
            lấy được chúng - nên đường đó cố tình không tồn tại.
          </NotYet>
          <NotYet title="Nhật ký thao tác của cán bộ">
            Dấu vết duyệt / từ chối gợi ý và chính sách có lưu cùng bản ghi tương ứng, nhưng chưa có
            màn hình gộp lại thành một dòng thời gian.
          </NotYet>
        </SectionCard>
      </Col>
    </Row>
  );
}
