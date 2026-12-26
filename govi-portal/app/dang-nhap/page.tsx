import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";

import { LoginForm } from "@/features/auth/login-form";
import { getSession } from "@/lib/session";
import { NEXT_PARAM } from "@/lib/session-cookies";
import { brand, radius, shadow } from "@/lib/theme";

import styles from "./login.module.css";

// Layout gốc đã đặt template "%s — Govi Portal", nên ở đây chỉ cần vế trái.
export const metadata: Metadata = {
  title: "Đăng nhập",
};

/**
 * Trang đăng nhập nằm NGOÀI route group `(dashboard)`: nó không có sidebar,
 * không có topbar, và quan trọng hơn là không đi qua `requireSession()` của
 * layout kia — nếu không sẽ thành vòng lặp chuyển hướng vô tận.
 */
export const dynamic = "force-dynamic";

/**
 * Cầu nối token → CSS: `login.module.css` cần media query nên không dùng được
 * `style` inline, mà CSS lại không import được `lib/theme.ts`. Bơm token xuống
 * dưới dạng biến để `theme.ts` vẫn là chỗ duy nhất định nghĩa màu.
 */
const themeVars = {
  "--gv-accent": brand.accent,
  "--gv-accent-strong": brand.accentStrong,
  "--gv-ink": brand.ink,
  "--gv-ink-muted": brand.inkMuted,
  "--gv-ink-faint": brand.inkFaint,
  "--gv-surface": brand.surface,
  "--gv-canvas": brand.canvas,
  "--gv-border": brand.border,
  "--gv-radius-card": `${radius.card}px`,
  "--gv-radius-pill": `${radius.pill}px`,
  "--gv-shadow": shadow.raised,
} as CSSProperties;

const POINTS = [
  "Kê khai ngay trên Cổng Dịch vụ công",
  "Soát lỗi trước khi nộp",
  "Theo dõi sức khoẻ biểu mẫu",
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Đang đăng nhập rồi mà mở /dang-nhap thì đi thẳng vào trong, đừng bắt gõ lại.
  if (await getSession()) redirect("/");

  const params = await searchParams;
  const raw = params[NEXT_PARAM];
  const next = Array.isArray(raw) ? raw[0] : raw;

  return (
    <main className={styles.page} style={themeVars}>
      <section className={styles.brand}>
        <div className={styles.halo} aria-hidden />

        {/* Linh vật là ảnh trang trí — người đọc màn hình bỏ qua, alt rỗng. */}
        <Image
          src="/govi.png"
          alt=""
          width={1254}
          height={1254}
          priority
          className={styles.mascot}
        />

        <h2 className={styles.headline}>
          Nộp đúng
          <br />
          ngay lần đầu.
        </h2>

        <p className={styles.lede}>
          Govi đồng hành cùng người dân trong mọi thủ tục hành chính. Đây là cổng quản trị
          dành cho cán bộ: chính sách, hồ sơ và chất lượng biểu mẫu ở cùng một chỗ.
        </p>

        <ul className={styles.points}>
          {POINTS.map((point) => (
            <li key={point}>
              <span className={styles.dot} aria-hidden />
              {point}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.formSide}>
        <div className={styles.card}>
          <div className={styles.markRow}>
            <Image
              src="/govi-mark.png"
              alt=""
              width={256}
              height={256}
              priority
              className={styles.mark}
            />
            <div>
              <h1 className={styles.wordmark}>Govi Portal</h1>
              <p className={styles.kicker}>Cổng quản trị dịch vụ công</p>
            </div>
          </div>

          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>Đăng nhập</h2>
            <p className={styles.panelLede}>Dùng tài khoản cán bộ để vào cổng quản trị.</p>

            <LoginForm next={next} />
          </div>

          <p className={styles.legal}>
            Hệ thống dành cho cán bộ được cấp quyền. Mọi thao tác đều được ghi nhật ký.
          </p>
        </div>
      </section>
    </main>
  );
}
