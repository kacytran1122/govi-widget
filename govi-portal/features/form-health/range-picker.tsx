"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Segmented } from "@/components/ui";

import { RANGES, type RangeKey } from "./types";

const OPTIONS = Object.entries(RANGES).map(([value, { label }]) => ({ value, label }));

/**
 * Chọn khoảng thời gian. Đẩy lựa chọn lên URL (`?range=30d`) chứ không giữ trong
 * state — để link chia sẻ được, F5 không mất, và server component tự đọc lại được.
 */
export function RangePicker({ value }: { value: RangeKey }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function onChange(next: string | number) {
    const params = new URLSearchParams(searchParams);
    params.set("range", String(next));
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  }

  return (
    <Segmented
      value={value}
      options={OPTIONS}
      onChange={onChange}
      disabled={pending}
      aria-label="Khoảng thời gian"
    />
  );
}
