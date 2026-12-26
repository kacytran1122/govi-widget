"use client";

import {
  IconAnalytics,
  IconFolder,
  IconHelp,
  IconHome,
  IconInsight,
  IconList,
  IconPolicy,
  IconSettings,
} from "@/components/ui/icons";

import type { ReactNode } from "react";

/** Ánh xạ tên icon trong `nav.ts` → element. Đổi bộ icon thì sửa đúng chỗ này. */
const ICONS: Record<string, ReactNode> = {
  home: <IconHome />,
  folder: <IconFolder />,
  chart: <IconAnalytics />,
  insight: <IconInsight />,
  list: <IconList />,
  policy: <IconPolicy />,
  settings: <IconSettings />,
  help: <IconHelp />,
};

export function NavIcon({ name }: { name: string }) {
  return <>{ICONS[name] ?? <IconHome />}</>;
}
