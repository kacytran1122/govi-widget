import { AntdRegistry } from "@ant-design/nextjs-registry";
import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { AntdProvider } from "@/components/providers/antd-provider";

import "./globals.css";

/** Inter — đúng font trong Figma; subset `vietnamese` để đủ dấu. */
const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
});

const SITE_URL = "https://portal.vietnamaichallenge-govi.team";
const DESCRIPTION =
  "Theo dõi thủ tục, hồ sơ kê khai và sức khoẻ biểu mẫu của người dân trên Cổng Dịch vụ công.";

/**
 * Favicon và ảnh chia sẻ KHÔNG khai ở đây — Next tự sinh thẻ `<link>`/`<meta>`
 * từ các file quy ước cạnh file này: `icon.png`, `apple-icon.png`,
 * `favicon.ico`, `opengraph-image.png`, `twitter-image.png`.
 *
 * Nhưng `metadataBase` thì BẮT BUỘC: thiếu nó, `og:image` ra đường dẫn tương
 * đối và Facebook/Zalo/Slack không tải được ảnh (chúng đòi URL tuyệt đối).
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Govi Portal - Cổng quản trị dịch vụ công",
    template: "%s - Govi Portal",
  },
  description: DESCRIPTION,
  applicationName: "Govi Portal",
  openGraph: {
    type: "website",
    siteName: "Govi Portal",
    locale: "vi_VN",
    url: SITE_URL,
    title: "Govi - AI đồng hành, dịch vụ công trong tầm tay",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Govi - AI đồng hành, dịch vụ công trong tầm tay",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={sans.variable}>
      <body>
        {/* AntdRegistry gom CSS-in-JS của antd vào SSR → không nháy style khi tải. */}
        <AntdRegistry>
          <AntdProvider>{children}</AntdProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
