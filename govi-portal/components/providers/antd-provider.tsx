"use client";

import { App, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";

import { antdTheme } from "@/lib/theme";

dayjs.locale("vi");

/**
 * Gốc của mọi thứ liên quan antd: theme token + locale tiếng Việt + `App`
 * (cho `message`/`modal`/`notification` dùng đúng theme thay vì API tĩnh).
 */
export function AntdProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider theme={antdTheme} locale={viVN}>
      <App>{children}</App>
    </ConfigProvider>
  );
}
