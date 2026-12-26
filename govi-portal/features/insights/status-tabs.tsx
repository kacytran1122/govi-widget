"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Segmented } from "@/components/ui";

import { INSIGHT_STATUSES, STATUS_LABELS, type InsightStatus } from "./types";

const OPTIONS = INSIGHT_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));

/**
 * Lọc theo trạng thái. Đẩy lên URL (`?status=draft`) chứ không giữ state — để
 * link chia sẻ được, F5 không mất, và server component tự đọc lại được.
 * Cùng khuôn `form-health/range-picker.tsx`.
 */
export function StatusTabs({ value }: { value: InsightStatus }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function onChange(next: string | number) {
    const params = new URLSearchParams(searchParams);
    params.set("status", String(next));
    // Về trang 1: đang ở trang 3 của "Chờ duyệt" mà nhảy sang "Đã gỡ" (chỉ có 4
    // dòng) thì giữ nguyên `page=3` sẽ ra một bảng trống, đọc như là mất dữ liệu.
    params.delete("page");
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  }

  return (
    <div style={{ padding: "0 20px 14px" }}>
      <Segmented
        value={value}
        options={OPTIONS}
        onChange={onChange}
        disabled={pending}
        aria-label="Trạng thái gợi ý"
      />
    </div>
  );
}
