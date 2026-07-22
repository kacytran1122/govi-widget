import type { CSSProperties } from "react";

import { IconInsight, IconWarning } from "@/components/ui/icons";
import { brand, radius } from "@/lib/theme";

import styles from "./diagrams.module.css";

/**
 * ─── HÌNH VẼ CHO TRANG GIỚI THIỆU SẢN PHẨM ──────────────────────────────────
 *
 * Ban giám khảo đọc trang này một lượt rồi đi — chữ mô tả luồng bao giờ cũng
 * chậm hơn một hình vẽ đúng. Nên mấy khối nặng nhất của trang (Govi chèn vào
 * đâu, hồ sơ đi qua những tầng nào, ba mảnh nối với nhau ra sao) đều có hình.
 *
 * TOÀN BỘ LÀ SERVER COMPONENT: không state, không sự kiện, không thư viện vẽ.
 * Hình dựng bằng HTML + CSS, riêng cái phễu dùng SVG inline vì hình thang không
 * vẽ được bằng box. Trang giới thiệu phải mở được cả khi backend đang chết, nên
 * nó không được kéo theo JS nào xuống trình duyệt.
 *
 * Màu đi qua biến CSS `--gv-*` (khai ở `VARS` bên dưới) vì `.module.css` không
 * đọc được TS — cách này giữ `lib/theme.ts` làm nguồn màu duy nhất, không phải
 * chép mã màu sang CSS rồi để hai bên trôi lệch nhau.
 */

const VARS = {
  "--gv-accent": brand.accent,
  "--gv-accent-soft": brand.accentSoft,
  "--gv-accent-muted": brand.accentMuted,
  "--gv-ink": brand.ink,
  "--gv-ink-body": brand.inkBody,
  "--gv-ink-muted": brand.inkMuted,
  "--gv-ink-faint": brand.inkFaint,
  "--gv-surface": brand.surface,
  "--gv-sunken": brand.sunken,
  "--gv-border": brand.border,
  "--gv-danger": brand.danger,
  "--gv-danger-soft": brand.dangerSoft,
  "--gv-radius-card": `${radius.card}px`,
  "--gv-radius-chip": `${radius.chip}px`,
  "--gv-radius-control": `${radius.control}px`,
} as CSSProperties;

/* ── Mảnh dựng chung ──────────────────────────────────────────────────────── */

/** Mũi tên nối hai ô. Nằm ngang; CSS xoay 90° khi rail xếp dọc. */
function Arrow() {
  return (
    <svg className={styles.arrow} width="20" height="10" viewBox="0 0 20 10" aria-hidden="true">
      <path
        d="M0 5h13"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M13 1.5 19 5l-6 3.5z" fill="currentColor" />
    </svg>
  );
}

function Node({
  step,
  title,
  hint,
  tone = "plain",
}: {
  /** Số thứ tự trong chuỗi — bỏ trống nếu ô không thuộc một trình tự. */
  step?: number;
  title: string;
  hint?: string;
  tone?: "plain" | "accent" | "ghost";
}) {
  const toneClass =
    tone === "accent" ? styles.nodeAccent : tone === "ghost" ? styles.nodeGhost : "";

  return (
    <div className={`${styles.node} ${toneClass}`}>
      <div className={styles.nodeTitle}>
        {step !== undefined && <span className={styles.badge}>{step}</span>}
        <span>{title}</span>
      </div>
      {hint && <div className={styles.nodeHint}>{hint}</div>}
    </div>
  );
}

/** Đoạn nối dọc giữa hai ô của sơ đồ kiến trúc, kèm chú thích đường đi. */
function Link({ label }: { label: string }) {
  return (
    <div className={styles.link}>
      <span className={styles.linkLine} />
      <span className={styles.linkLabel}>{label}</span>
    </div>
  );
}

/* ── 1. Govi chèn vào đâu ─────────────────────────────────────────────────── */

/**
 * Ảnh giả lập trang cổng có Govi chèn vào — hình quan trọng nhất trang này.
 *
 * Phần xám là nội dung gốc của cổng (cố ý để trống, không vẽ chữ thật), phần
 * viền đứt màu accent là những gì extension chèn thêm. Nhìn một cái là thấy ngay
 * Govi KHÔNG phải một trang riêng: nó nằm giữa trang của cổng.
 */
export function PortalMockup() {
  return (
    <div className={styles.frame} style={VARS}>
      <div className={styles.browser}>
        <div className={styles.browserBar}>
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.url}>dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8…</span>
        </div>

        <div className={styles.page}>
          <div className={styles.skeleton} style={{ width: "34%" }} />
          <div className={styles.portalTitle}>Cấp Giấy phép sản xuất rượu công nghiệp</div>

          <div className={styles.injected}>
            <span className={styles.injectedTag}>Govi chèn vào đây</span>

            <span className={styles.govBtn}>
              <IconInsight /> Kê khai &amp; nộp trực tuyến với Govi
            </span>

            <div className={styles.formCard}>
              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Tên tổ chức đề nghị cấp phép</span>
                  <span className={styles.fieldBox}>Công ty TNHH Rượu Bình Minh</span>
                </div>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>Số Giấy chứng nhận đăng ký doanh nghiệp</span>
                  <span className={`${styles.fieldBox} ${styles.fieldBoxBad}`}>010923471</span>
                </div>
              </div>

              <div className={styles.issue}>
                <IconWarning />
                <span>
                  Mã số doanh nghiệp có 9 chữ số, giấy tờ bạn tải lên ghi{" "}
                  <strong>0109234715</strong>.{" "}
                  <span className={styles.issueFix}>Sửa: nhập đủ 10 chữ số như trên giấy.</span>
                </span>
              </div>
            </div>
          </div>

          <div className={styles.skeleton} style={{ width: "88%" }} />
          <div className={styles.skeleton} style={{ width: "72%" }} />
        </div>
      </div>
    </div>
  );
}

/* ── 2. Luồng người dân ───────────────────────────────────────────────────── */

/** Năm bậc của người dân, thu lại thành một dải đọc trong ba giây. */
export function JourneyRail() {
  return (
    <div className={styles.frame} style={VARS}>
      <div className={styles.rail}>
        <Node step={1} title="Mở trang thủ tục" hint="Cổng cũ hay cổng mới đều nhận diện được" />
        <Arrow />
        <Node step={2} title="Bấm nút Govi" tone="accent" hint="Form hiện ngay trên trang" />
        <Arrow />
        <Node step={3} title="Điền & soát tại chỗ" hint="Luật tất định chạy trong trình duyệt" />
        <Arrow />
        <Node step={4} title="AI đọc giấy tờ" hint="OCR + đối chiếu điều kiện pháp lý" />
        <Arrow />
        <Node step={5} title="Sang hệ chuyên ngành nộp" tone="ghost" hint="Hồ sơ đã sạch lỗi" />
      </div>
    </div>
  );
}

/* ── 3. Phễu ba tầng soát ─────────────────────────────────────────────────── */

/**
 * Phễu lọc lỗi. Vẽ bằng SVG vì hình thang không dựng được bằng box; chữ để
 * ngắn vì bề ngang mỗi tầng hẹp dần theo đúng nghĩa của hình.
 */
export function ValidationFunnel() {
  const label = { fontSize: 12, fontWeight: 600, fill: brand.ink } as const;
  const sub = { fontSize: 11, fill: brand.inkBody } as const;

  return (
    <div className={styles.frame} style={VARS}>
      <div className={styles.funnelCaption}>
        <span>Hồ sơ vừa khai</span>
        <span>Lỗi bị chặn ở tầng gần nhất</span>
      </div>

      <svg
        className={styles.funnel}
        viewBox="0 0 320 224"
        role="img"
        aria-label="Phễu ba tầng: luật tất định, OCR giấy tờ, Claude soát ngữ nghĩa - còn lại là hồ sơ sạch lỗi."
        fontFamily="var(--font-sans), system-ui, sans-serif"
      >
        <polygon
          points="6,2 314,2 276,58 44,58"
          fill={brand.accentSoft}
          stroke={brand.accentMuted}
        />
        <text x="160" y="24" textAnchor="middle" {...label}>
          Tầng 1 · Luật tất định
        </text>
        <text x="160" y="42" textAnchor="middle" {...sub}>
          Thiếu ô, sai định dạng, ngày vô lý
        </text>

        <polygon
          points="48,66 272,66 242,122 78,122"
          fill={brand.warningSoft}
          stroke={brand.warning}
        />
        <text x="160" y="88" textAnchor="middle" {...label}>
          Tầng 2 · OCR giấy tờ
        </text>
        <text x="160" y="106" textAnchor="middle" {...sub}>
          Khai một đằng, giấy tờ một nẻo
        </text>

        <polygon
          points="82,130 238,130 212,186 108,186"
          fill={brand.infoSoft}
          stroke={brand.purple}
        />
        <text x="160" y="152" textAnchor="middle" {...label}>
          Tầng 3 · Claude
        </text>
        <text x="160" y="170" textAnchor="middle" {...sub}>
          Chưa đủ điều kiện
        </text>

        <rect
          x="102"
          y="196"
          width="116"
          height="26"
          rx="13"
          fill={brand.successSoft}
          stroke={brand.success}
        />
        <text
          x="160"
          y="213"
          textAnchor="middle"
          fontSize="12"
          fontWeight="600"
          fill={brand.success}
        >
          Hồ sơ sạch lỗi
        </text>
      </svg>
    </div>
  );
}

/* ── 4. Ba mảnh của hệ thống ──────────────────────────────────────────────── */

/**
 * Kiến trúc theo chiều hồ sơ chảy, không theo sơ đồ hộp thông thường: cổng ở
 * trên (nét đứt — không thuộc về ta, không sửa gì), rồi extension, backend,
 * portal. Đọc dọc xuống là hiểu vì sao tích hợp được mà cổng không phải đụng
 * vào một dòng code nào.
 */
export function ArchitectureDiagram() {
  return (
    <div className={styles.frame} style={VARS}>
      <div className={styles.stack}>
        <Node
          tone="ghost"
          title="Cổng Dịch vụ công - trang thật"
          hint="Không sửa một dòng code, không biết Govi tồn tại"
        />
        <Link label="extension chèn nút & form vào DOM" />
        <Node
          tone="accent"
          title="Extension · JS thuần, không cần build"
          hint="Nhận diện thủ tục, dựng form, soát tầng tất định ngay tại trình duyệt"
        />
        <Link label="dữ liệu khai + ảnh giấy tờ" />
        <Node
          title="Backend · FastAPI + Postgres"
          hint="OCR bóc chữ, Claude đối chiếu điều kiện pháp lý, gom số liệu tương tác"
        />
        <Link label="số liệu tổng hợp, không có nội dung riêng tư" />
        <Node title="Portal · Next.js" hint="Mặt quản trị bạn đang xem" />
      </div>
    </div>
  );
}

/* ── 5. Vòng lặp tác động ─────────────────────────────────────────────────── */

/** Vì sao sản phẩm tốt lên theo thời gian chứ không đứng yên. */
export function ImpactLoop() {
  return (
    <div className={styles.frame} style={VARS}>
      <div className={styles.rail}>
        <Node title="Người dân vấp" hint="Sửa đi sửa lại một ô, bỏ dở giữa chừng" />
        <Arrow />
        <Node title="Portal đo được" hint="Ô nào rắc rối nhất, thủ tục nào nặng nhất" />
        <Arrow />
        <Node title="AI đề xuất câu mới" hint="Cán bộ duyệt trước khi tới tay dân" />
        <Arrow />
        <Node title="Người sau bớt vấp" tone="accent" hint="Hướng dẫn tốt lên sau mỗi lượt" />
      </div>

      <div className={styles.loopBack}>
        <svg className={styles.loopTip} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M5 0 9 7H1z" fill="currentColor" />
        </svg>
        <span className={styles.loopLabel}>vòng lặp khép kín</span>
      </div>
    </div>
  );
}
