/**
 * Mũi tên cho tour, dạng CHUỖI HTML.
 *
 * driver.js dựng popover bằng DOM thuần và đổ `nextBtnText`/`description` qua
 * `innerHTML`, nên không chèn được component React vào đó — phải tự viết SVG.
 *
 * Nét vẽ lấy đúng `ArrowRightOutlined` / `ArrowLeftOutlined` của Ant Design (bộ
 * icon cả portal đang dùng qua `components/ui/icons.tsx`), để mũi tên trong tour
 * và mũi tên trong giao diện là CÙNG MỘT hình, không phải hai thứ na ná nhau.
 *
 * ⚠️ Chuỗi này đi thẳng vào `innerHTML` — chỉ được là hằng tĩnh viết tay ở đây,
 * đừng bao giờ nối dữ liệu ngoài vào.
 */

const RIGHT_PATH =
  "M869 487.8L491.2 159.9c-2.9-2.5-6.6-3.9-10.5-3.9h-88.5c-7.4 0-10.8 9.2-5.2 14l350.2 304H152c-4.4 0-8 3.6-8 8v60c0 4.4 3.6 8 8 8h585.1L386.9 854c-5.6 4.9-2.2 14 5.2 14h91.5c1.9 0 3.8-.7 5.2-2L869 536.2a32.07 32.07 0 000-48.4z";

const LEFT_PATH =
  "M872 474H286.9l350.2-304c5.6-4.9 2.2-14-5.2-14h-88.5c-3.9 0-7.6 1.4-10.5 3.9L155 487.8a31.96 31.96 0 000 48.3L535.1 866c1.5 1.3 3.3 2 5.2 2h91.5c7.4 0 10.8-9.2 5.2-14L286.9 550H872c4.4 0 8-3.6 8-8v-60c0-4.4-3.6-8-8-8z";

/** `aria-hidden`: mũi tên chỉ là trang trí, chữ cạnh nó đã nói đủ nghĩa. */
const svg = (path: string) =>
  `<svg class="gv-tour-arrow" viewBox="64 64 896 896" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;

export const ARROW_RIGHT = svg(RIGHT_PATH);
export const ARROW_LEFT = svg(LEFT_PATH);
