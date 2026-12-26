"use client";

import { Button } from "@/components/ui";
import { IconInsight } from "@/components/ui/icons";

import { startTour } from "./start-tour";

/**
 * Nút mở lại tour — đặt ở góc phải tiêu đề trang Giới thiệu sản phẩm.
 *
 * Là client component riêng (nhỏ nhất có thể) để trang giới thiệu vẫn là Server
 * Component tĩnh: chỉ đúng cái nút này đi xuống trình duyệt.
 */
export function ReplayTourButton() {
  return (
    <Button type="primary" icon={<IconInsight />} onClick={startTour}>
      Xem tour giới thiệu
    </Button>
  );
}
