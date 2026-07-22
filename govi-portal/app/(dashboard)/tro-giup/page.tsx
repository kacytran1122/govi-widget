import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Col, PageHeader, Pill, Row, SectionCard } from "@/components/ui";
import {
  IconAnalytics,
  IconArrowRight,
  IconCompleted,
  IconDryRun,
  IconInsight,
  IconList,
  IconPolicy,
  IconProcedure,
  IconSearch,
  IconWarning,
} from "@/components/ui/icons";
import { ReplayTourButton } from "@/features/tour/replay-button";
import { brand, radius, typo } from "@/lib/theme";

import {
  ArchitectureDiagram,
  ImpactLoop,
  JourneyRail,
  PortalMockup,
  ValidationFunnel,
} from "./diagrams";

/**
 * Trang giới thiệu sản phẩm — người đọc đích là BAN GIÁM KHẢO, không phải cán
 * bộ dùng hằng ngày. Vào đây đọc một lượt là hiểu Govi làm gì, chạy ở đâu, và
 * phần nào của hệ thống ứng với tiêu chí nào của đề.
 *
 * TĨNH HOÀN TOÀN: không truy vấn, không phụ thuộc dữ liệu. Trang này phải mở
 * được kể cả khi backend đang chết — lúc đi thi mà trang giới thiệu trắng vì
 * hết token thì mất nhiều hơn được.
 *
 * ⚠️ Đây là Server Component nên chỉ được RENDER component từ `@/components/ui`,
 * không destructure (`Typography.Paragraph` → undefined). Mọi đoạn chữ dài dùng
 * thẻ HTML thường + token trong `lib/theme`.
 */

const PORTAL_DEMO_OLD =
  "https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194";
const PORTAL_DEMO_NEW =
  "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8-42e3-7208-be06-b276fc806cda";

/* ── Mảnh dựng dùng lại trong trang ───────────────────────────────────────── */

function Prose({ children }: { children: ReactNode }) {
  return (
    <p style={{ ...typo.body, color: brand.inkBody, margin: 0, maxWidth: 780 }}>{children}</p>
  );
}

/** Ô icon vuông bo góc — cùng dáng với ô icon trong `StatCard`. */
function IconTile({ icon, tone = brand.accent, soft = brand.accentSoft }: {
  icon: ReactNode;
  tone?: string;
  soft?: string;
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 40,
        height: 40,
        flexShrink: 0,
        borderRadius: radius.control,
        background: soft,
        color: tone,
        fontSize: 18,
      }}
    >
      {icon}
    </span>
  );
}

/** Một tính năng: icon, tên, một đoạn giải thích ngắn. */
function Feature({
  icon,
  title,
  children,
  tone,
  soft,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  tone?: string;
  soft?: string;
}) {
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
      <IconTile icon={icon} tone={tone} soft={soft} />
      <div style={{ minWidth: 0 }}>
        <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 2 }}>{title}</div>
        <div style={{ ...typo.body, color: brand.inkBody }}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Một bậc trong luồng người dân. Số thứ tự nằm trong vòng tròn, có đường kẻ dọc
 * nối xuống bậc sau — dựng bằng `::before` thì không chèn được inline style,
 * nên vẽ thẳng bằng một `div` mảnh.
 */
function Step({
  index,
  title,
  children,
  last = false,
}: {
  index: number;
  title: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "stretch" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 28 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 28,
            height: 28,
            flexShrink: 0,
            borderRadius: radius.pill,
            background: brand.accent,
            color: brand.surface,
            ...typo.caption,
            fontWeight: 600,
          }}
        >
          {index}
        </span>
        {!last && <div style={{ flex: 1, width: 2, background: brand.border, marginTop: 4 }} />}
      </div>
      <div style={{ paddingBottom: last ? 0 : 20, minWidth: 0 }}>
        <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 2 }}>{title}</div>
        <div style={{ ...typo.body, color: brand.inkBody, maxWidth: 720 }}>{children}</div>
      </div>
    </div>
  );
}

/** Hàng "tiêu chí chấm → chỗ đáp ứng trong sản phẩm". */
function Criterion({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "12px 14px",
        background: brand.sunken,
        borderRadius: radius.chip,
      }}
    >
      <span style={{ color: brand.success, fontSize: 16, lineHeight: "22px" }}>
        <IconCompleted />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...typo.bodyStrong, color: brand.ink }}>{name}</div>
        <div style={{ ...typo.body, color: brand.inkBody }}>{children}</div>
      </div>
    </div>
  );
}

/** Một dòng trong bảng "portal này có gì" — bấm được, sang thẳng trang đó. */
function NavCard({ href, icon, title, children }: {
  href: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      style={{
        display: "flex",
        gap: 14,
        alignItems: "flex-start",
        padding: 14,
        height: "100%",
        border: `1px solid ${brand.border}`,
        borderRadius: radius.chip,
        color: "inherit",
      }}
    >
      <IconTile icon={icon} tone={brand.purple} soft={brand.infoSoft} />
      <div style={{ minWidth: 0 }}>
        <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 2 }}>{title}</div>
        <div style={{ ...typo.body, color: brand.inkBody }}>{children}</div>
      </div>
    </Link>
  );
}

/* ── Trang ────────────────────────────────────────────────────────────────── */

export const metadata: Metadata = { title: "Giới thiệu sản phẩm" };

export default function Page() {
  return (
    <Row gutter={[20, 20]}>
      <Col span={24}>
        <PageHeader
          title="Govi - nộp đúng ngay lần đầu"
          description="Trợ lý AI đồng hành cùng người dân trong mọi thủ tục hành chính. Trang này giới thiệu toàn bộ sản phẩm: người dân thấy gì, cán bộ quản trị gì, và hệ thống chạy ra sao."
          actions={<ReplayTourButton />}
        />
      </Col>

      {/* ── Govi là gì ─────────────────────────────────────────────────────── */}
      <Col span={24}>
        <SectionCard
          title="Govi là gì"
          description="Một câu: extension chèn thẳng form kê khai có AI soát lỗi vào chính Cổng Dịch vụ công."
          extra={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Pill tone="info">Extension trình duyệt</Pill>
              <Pill tone="success">Không rời cổng</Pill>
              <Pill tone="neutral">Không cài app</Pill>
            </div>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Prose>
              Người dân trượt hồ sơ phần lớn không phải vì không biết luật, mà vì{" "}
              <strong>không biết mình điền sai ở đâu cho tới khi bị trả về</strong>. Vòng lặp
              &ldquo;nộp - chờ - bị trả - sửa - nộp lại&rdquo; mất hàng tuần cho một lỗi lẽ ra máy
              bắt được trong một giây.
            </Prose>
            <Prose>
              Govi cắt vòng lặp đó ngay tại chỗ người dân đang đứng. Khi họ mở trang chi tiết một
              thủ tục trên Cổng Dịch vụ công, extension nhận diện thủ tục và chèn nút{" "}
              <strong>&ldquo;Kê khai &amp; nộp trực tuyến với Govi&rdquo;</strong> ngay dưới tên
              thủ tục. Bấm vào là form kê khai hiện ra <em>trên chính trang đó</em>, khớp giao
              diện cổng, kèm AI soát từng ô và đọc giấy tờ đính kèm.
            </Prose>

            <PortalMockup />
            <div style={{ ...typo.caption, color: brand.inkMuted }}>
              Phần xám là trang gốc của cổng; phần viền đứt là những gì extension chèn thêm.
            </div>

            <div
              style={{
                display: "flex",
                gap: 12,
                alignItems: "flex-start",
                padding: 14,
                background: brand.accentSoft,
                border: `1px solid ${brand.accentMuted}`,
                borderRadius: radius.chip,
              }}
            >
              <span style={{ color: brand.accentStrong, fontSize: 16, lineHeight: "22px" }}>
                <IconInsight />
              </span>
              <div style={{ ...typo.body, color: brand.inkBody, minWidth: 0 }}>
                <strong style={{ color: brand.ink }}>Vì sao chèn form chứ không nộp thẳng.</strong>{" "}
                Trang chi tiết thủ tục là trang thông tin, không có form nộp - nút gốc đá người dân
                sang hệ thống chuyên ngành (Bộ Công an, đăng ký kinh doanh…) đòi VNeID và chữ ký
                số. Nên Govi làm đúng phần còn thiếu:{" "}
                <strong>chỗ soạn và soát trước khi nộp</strong>. Việc nộp thật để hệ chuyên ngành
                lo - đó cũng là lý do Govi tích hợp được ngay mà không cần cổng sửa một dòng code.
              </div>
            </div>
          </div>
        </SectionCard>
      </Col>

      {/* ── Luồng người dân ────────────────────────────────────────────────── */}
      <Col xs={24} xl={14}>
        <SectionCard
          title="Người dân dùng Govi thế nào"
          description="Toàn bộ luồng diễn ra trên một trang, không chuyển tab, không đăng nhập thêm."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <JourneyRail />

            <div style={{ display: "flex", flexDirection: "column" }}>
            <Step index={1} title="Mở trang thủ tục như thường lệ">
              Extension tự nhận diện <strong>cả hai giao diện cổng</strong> - cổng cũ (
              <code>vpcp.dichvucong.gov.vn</code>) lẫn cổng mới (<code>dichvucong.gov.vn</code>) -
              rồi đọc mã thủ tục từ URL hoặc từ bảng thông tin đã render. Cả hai đều là SPA nên
              extension chờ nội dung hiện xong mới chèn.
            </Step>
            <Step index={2} title="Bấm nút Govi, form kê khai hiện tại chỗ">
              Form dựng từ định nghĩa dữ liệu theo từng thủ tục: nhãn, gợi ý, giấy tờ cần nộp,
              biểu mẫu tải sẵn. Thêm một thủ tục mới chỉ là thêm dữ liệu, không đụng giao diện.
            </Step>
            <Step index={3} title="Điền tới đâu, soát tới đó">
              Tầng luật tất định chạy ngay trong trình duyệt chặn lỗi hình thức (thiếu ô bắt buộc,
              sai định dạng, ngày vô lý). Không chờ mạng, không tốn token.
            </Step>
            <Step index={4} title="Gửi giấy tờ cho AI đọc và đối chiếu">
              Ảnh/PDF giấy tờ được nhấc lên backend: OCR bóc chữ, rồi Claude đối chiếu ngược với
              dữ liệu đã khai và điều kiện pháp lý của thủ tục. Sai lệch được neo{" "}
              <strong>ngay tại ô gây lỗi</strong>, kèm cách sửa và căn cứ.
            </Step>
            <Step index={5} title="Sạch lỗi rồi mới sang hệ chuyên ngành nộp" last>
              Người dân đi tiếp bằng đường chính thống, nhưng mang theo một bộ hồ sơ đã được soát.
              Đó là toàn bộ lời hứa: <strong>nộp đúng ngay lần đầu</strong>.
            </Step>
            </div>
          </div>
        </SectionCard>
      </Col>

      {/* ── Bộ não soát lỗi ────────────────────────────────────────────────── */}
      <Col xs={24} xl={10}>
        <SectionCard
          title="Bộ não soát lỗi ba tầng"
          description="Nhanh và rẻ trước, thông minh và sâu sau - và tầng sau hỏng thì tầng trước vẫn chạy."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <ValidationFunnel />

            <Feature icon={<IconDryRun />} title="Tầng 1 - luật tất định">
              Chạy tại trình duyệt, sinh thẳng từ định nghĩa form. Bắt lỗi hình thức tức thì, không
              gọi mạng, kết quả luôn giống nhau với cùng đầu vào.
            </Feature>
            <Feature
              icon={<IconSearch />}
              title="Tầng 2 - OCR giấy tờ"
              tone={brand.warning}
              soft={brand.warningSoft}
            >
              Ảnh chụp CCCD, giấy tờ nhà đất, hợp đồng… được bóc chữ để đối chiếu với dữ liệu người
              dân tự khai - bắt được cả trường hợp gõ nhầm một chữ trong tên.
            </Feature>
            <Feature
              icon={<IconInsight />}
              title="Tầng 3 - Claude soát ngữ nghĩa"
              tone={brand.purple}
              soft={brand.infoSoft}
            >
              Đối chiếu hồ sơ với điều kiện pháp lý của thủ tục: đủ điều kiện chưa, thiếu giấy tờ
              nào, mâu thuẫn ở đâu. Trả về kèm căn cứ để người dân kiểm chứng.
            </Feature>
            <div
              style={{
                ...typo.caption,
                color: brand.inkMuted,
                paddingTop: 4,
                borderTop: `1px solid ${brand.border}`,
              }}
            >
              Hai tầng sau lỗi hay hết khoá API thì extension vẫn soát bằng tầng tất định - sản
              phẩm không bao giờ chết trắng.
            </div>
          </div>
        </SectionCard>
      </Col>

      {/* ── Portal quản trị ────────────────────────────────────────────────── */}
      <Col span={24}>
        <SectionCard
          title="Còn portal này để làm gì"
          description="Mặt sau của sản phẩm: nơi cơ quan quản lý nhìn thấy người dân đang vấp ở đâu và sửa được ngay."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Prose>
              Mỗi lần người dân điền form, extension gửi về <strong>metadata tương tác</strong> -
              ô nào bị sửa đi sửa lại, ô nào bỏ dở, lỗi nào lặp nhiều. Không có nội dung riêng tư,
              chỉ có hình dạng của khó khăn. Portal biến dữ liệu đó thành việc cần làm.
            </Prose>

            <ImpactLoop />

            <Row gutter={[12, 12]}>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/" icon={<IconAnalytics />} title="Tổng quan">
                  Bốn chỉ số sống, phễu chuyển đổi và bảng thủ tục cần xem lại - mở ra là biết hôm
                  nay nên sửa gì.
                </NavCard>
              </Col>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/suc-khoe-form" icon={<IconWarning />} title="Sức khoẻ biểu mẫu">
                  Chấm điểm rắc rối từng thủ tục, từng ô nhập. Ô nào nhiều người mắc kẹt nhất chính
                  là ô đáng viết lại nhãn nhất.
                </NavCard>
              </Col>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/goi-y" icon={<IconInsight />} title="Gợi ý trong form">
                  AI đọc dữ liệu vấp váp rồi đề xuất câu hướng dẫn mới. Cán bộ duyệt trước khi nó
                  tới tay người dân - <strong>người quyết định vẫn là người</strong>.
                </NavCard>
              </Col>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/thu-tuc" icon={<IconProcedure />} title="Thủ tục">
                  Danh mục thủ tục Govi đã hỗ trợ, kèm mức độ dùng thực tế.
                </NavCard>
              </Col>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/ho-so" icon={<IconList />} title="Hồ sơ kê khai">
                  Từng phiên kê khai và kết quả soát - dấu vết để tra ngược khi cần.
                </NavCard>
              </Col>
              <Col xs={24} md={12} xl={8}>
                <NavCard href="/chinh-sach" icon={<IconPolicy />} title="Chính sách">
                  Điều kiện pháp lý viết thành quy tắc máy chạy được, có{" "}
                  <strong>chạy thử trên hồ sơ mẫu</strong> trước khi xuất bản, và thu hồi được.
                </NavCard>
              </Col>
            </Row>
          </div>
        </SectionCard>
      </Col>

      {/* ── Kiến trúc ──────────────────────────────────────────────────────── */}
      <Col xs={24} xl={12}>
        <SectionCard
          title="Kiến trúc & vận hành"
          description="Không phải bản demo dựng tạm - hệ thống đang chạy thật, tự deploy, có quan trắc."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <ArchitectureDiagram />
            <Feature
              icon={<IconCompleted />}
              title="Push là deploy"
              tone={brand.success}
              soft={brand.successSoft}
            >
              GitHub Actions xác thực bằng Workload Identity (không có khoá service account nằm
              đâu đó), Cloud Build đóng image, Docker Swarm trên VM Singapore cuốn chiếu từng
              phiên bản - hỏng thì tự quay về bản cũ.
            </Feature>
            <Feature
              icon={<IconPolicy />}
              title="Bí mật không nằm trong repo"
              tone={brand.danger}
              soft={brand.dangerSoft}
            >
              Khoá thật ở Secret Manager, máy chỉ kéo về lúc chạy. Đăng nhập portal qua Keycloak
              nhưng người dùng không bao giờ thấy giao diện Keycloak; backend tự kiểm chữ ký RS256
              cho từng request.
            </Feature>
            <Feature
              icon={<IconAnalytics />}
              title="Quan trắc sẵn"
              tone={brand.purple}
              soft={brand.infoSoft}
            >
              OpenTelemetry gắn tự động ở tầng runtime - thêm API mới là tự có trace, log, metric
              trong SigNoz mà không phải viết thêm dòng nào.
            </Feature>
          </div>
        </SectionCard>
      </Col>

      {/* ── Tiêu chí chấm ──────────────────────────────────────────────────── */}
      <Col xs={24} xl={12}>
        <SectionCard
          title="Đối chiếu tiêu chí của đề"
          description="AI-guided public service procedures - Govi đáp ứng ở đâu."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Criterion name="Guided intake - hướng dẫn kê khai">
              Form theo từng thủ tục, gợi ý tại chỗ, biểu mẫu tải sẵn, hiện ngay trên trang thủ tục
              người dân đang đọc.
            </Criterion>
            <Criterion name="Pre-submission check - soát trước khi nộp">
              Ba tầng soát: luật tất định, OCR giấy tờ, Claude đối chiếu điều kiện pháp lý. Cảnh
              báo neo tại ô kèm cách sửa.
            </Criterion>
            <Criterion name="Accuracy - độ chính xác">
              Điều kiện pháp lý quản lý tập trung ở màn Chính sách, có chạy thử trên hồ sơ mẫu
              trước khi xuất bản; gợi ý AI phải qua cán bộ duyệt.
            </Criterion>
            <Criterion name="Feasibility of integration - khả năng tích hợp">
              Chạy trên chính cổng đang vận hành, không đòi cổng sửa code, không đòi người dân đổi
              thói quen. Tự nhận diện cả hai giao diện cổng hiện hành.
            </Criterion>
            <Criterion name="Impact - tác động">
              Vòng lặp khép kín: người dân vấp <IconArrowRight /> portal đo được{" "}
              <IconArrowRight /> cán bộ sửa hướng dẫn <IconArrowRight /> người sau bớt vấp. Sản phẩm
              tốt lên theo thời gian chứ không đứng yên.
            </Criterion>
          </div>
        </SectionCard>
      </Col>

      {/* ── Thử ngay ───────────────────────────────────────────────────────── */}
      <Col span={24}>
        <SectionCard
          title="Xem tận mắt"
          description="Cài extension ở chế độ Load unpacked, rồi mở một trong hai trang thủ tục thật bên dưới."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Prose>
              Nút &ldquo;Kê khai &amp; nộp trực tuyến với Govi&rdquo; sẽ tự hiện dưới tên thủ tục
              sau khi trang render xong. Đây là trang thật của Cổng Dịch vụ công, không phải bản
              sao dựng lại.
            </Prose>
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <a
                  href={PORTAL_DEMO_OLD}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "block",
                    padding: 14,
                    height: "100%",
                    border: `1px solid ${brand.border}`,
                    borderRadius: radius.chip,
                    color: "inherit",
                  }}
                >
                  <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 2 }}>
                    Cổng cũ · thủ tục 1.004194
                  </div>
                  <div style={{ ...typo.body, color: brand.inkBody }}>
                    Giao diện cũ, mã thủ tục nằm ngay trên URL.
                  </div>
                </a>
              </Col>
              <Col xs={24} md={12}>
                <a
                  href={PORTAL_DEMO_NEW}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "block",
                    padding: 14,
                    height: "100%",
                    border: `1px solid ${brand.border}`,
                    borderRadius: radius.chip,
                    color: "inherit",
                  }}
                >
                  <div style={{ ...typo.bodyStrong, color: brand.ink, marginBottom: 2 }}>
                    Cổng mới · thủ tục 2.001646
                  </div>
                  <div style={{ ...typo.body, color: brand.inkBody }}>
                    Cấp Giấy phép sản xuất rượu công nghiệp - URL chỉ có uuid, mã thủ tục đọc từ
                    bảng thông tin.
                  </div>
                </a>
              </Col>
            </Row>
          </div>
        </SectionCard>
      </Col>
    </Row>
  );
}
