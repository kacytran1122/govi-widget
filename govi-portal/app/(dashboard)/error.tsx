"use client";

import { useEffect } from "react";

import { Button, Result } from "@/components/ui";

/**
 * Bắt lỗi render/truy vấn của cả nhánh `(dashboard)`.
 * KHÔNG hiện `error.message` ra màn hình — thông báo từ DB có thể lộ cấu trúc nội bộ.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard]", error);
  }, [error]);

  return (
    <Result
      status="warning"
      title="Không tải được dữ liệu"
      subTitle={
        error.digest
          ? `Vui lòng thử lại. Mã lỗi: ${error.digest}`
          : "Vui lòng thử lại sau ít phút."
      }
      extra={
        <Button type="primary" onClick={reset}>
          Thử lại
        </Button>
      }
    />
  );
}
