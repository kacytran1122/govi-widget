"use client";

/**
 * Mở lại tour giới thiệu.
 *
 * Tên sự kiện và hàm bắn ở ĐÂY chứ không trong `product-tour.tsx`: chỗ gọi (logo
 * sidebar, nút trong trang Giới thiệu sản phẩm) chỉ cần bắn một event, không cần
 * kéo theo cả driver.js lẫn CSS của nó vào bundle. Thư viện đi vào app qua đúng
 * một cửa: `<ProductTour />` trong `AppShell`.
 */

/** Nghe ở `ProductTour`. Dùng `window` event thay vì React context vì chỗ gọi
 *  nằm rải rác và không có quan hệ cha–con với component nghe. */
export const START_TOUR_EVENT = "govi:start-tour";

export function startTour() {
  window.dispatchEvent(new Event(START_TOUR_EVENT));
}
