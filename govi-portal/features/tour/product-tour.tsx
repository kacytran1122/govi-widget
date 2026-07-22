"use client";

import { driver, type Driver, type DriveStep, type PopoverDOM } from "driver.js";
import { useEffect } from "react";

import "driver.js/dist/driver.css";
import "./tour.css";

import { ARROW_LEFT, ARROW_RIGHT } from "./arrow";
import { START_TOUR_EVENT } from "./start-tour";
import { TOUR_STEPS } from "./steps";

/**
 * ─── TOUR GIỚI THIỆU SẢN PHẨM ───────────────────────────────────────────────
 *
 * Chạy MỘT LẦN cho mỗi trình duyệt: xem xong ghi cờ vào `localStorage`, lần sau
 * vào portal không bị chặn đường nữa. Cán bộ dùng hằng ngày mà lần nào mở cũng
 * phải bấm qua 10 bước thì tour thành phiền chứ không còn là giới thiệu.
 *
 * Muốn xem lại: bấm linh vật ở đầu sidebar, hoặc nút trong trang Giới thiệu sản
 * phẩm — cả hai đều bắn `window` event `govi:start-tour` (xem `start-tour.ts`).
 *
 * Đặt trong `AppShell` nên có mặt ở mọi trang quản trị; nhưng chỉ TỰ CHẠY khi
 * các mốc neo trong sidebar đã có thật trên trang.
 */

/** Đổi số ở cuối khi kịch bản thay đổi nhiều — người đã xem bản cũ sẽ được xem lại. */
const SEEN_KEY = "govi-portal:tour-seen:v1";

const MASCOT_SRC = "/govi.png";

/**
 * Chèn linh vật vào popover.
 *
 * driver.js dựng popover bằng DOM thuần chứ không qua React, nên đây là chỗ duy
 * nhất chạm được vào nó. Ảnh đặt TRƯỚC tiêu đề trong `wrapper`, phần còn lại để
 * CSS lo (bước kể chuyện → ảnh lớn nằm giữa; bước trỏ giao diện → ảnh nhỏ góc trên).
 */
function renderMascot(popover: PopoverDOM, step: DriveStep | undefined) {
  const hero = step?.data?.mascot === "hero";

  popover.wrapper.classList.add("gv-tour");
  popover.wrapper.classList.toggle("gv-tour--hero", hero);

  const img = document.createElement("img");
  img.src = MASCOT_SRC;
  img.alt = "";
  img.className = "gv-tour__mascot";
  // `alt=""` + `aria-hidden`: linh vật là trang trí, đọc màn hình bỏ qua để
  // người dùng screen reader nghe thẳng vào nội dung bước.
  img.setAttribute("aria-hidden", "true");

  popover.wrapper.insertBefore(img, popover.wrapper.firstChild);
}

function createDriver(): Driver {
  return driver({
    steps: TOUR_STEPS,
    showProgress: true,
    progressText: "{{current}} / {{total}}",
    nextBtnText: `Tiếp ${ARROW_RIGHT}`,
    prevBtnText: `${ARROW_LEFT} Quay lại`,
    doneBtnText: "Xong",
    // Nền tối vừa đủ để phần được trỏ nổi lên mà chữ xung quanh vẫn đọc được.
    overlayColor: "#0D0D12",
    overlayOpacity: 0.62,
    stagePadding: 6,
    stageRadius: 10,
    smoothScroll: true,
    // Mốc neo nằm trong sidebar `position: fixed` — cho phép trang cuộn bình
    // thường, driver.js tự tính lại vị trí.
    allowClose: true,
    // Bước trỏ vào link sidebar: chặn bấm xuyên qua lớp phủ, nếu không người
    // xem lỡ tay bấm là chuyển trang giữa chừng và tour đứt.
    disableActiveInteraction: true,
    popoverClass: "gv-tour-popover",
    onPopoverRender: (popover, { state }) => renderMascot(popover, state.activeStep),
    // Ghi cờ khi tour KẾT THÚC bằng bất kỳ đường nào (xong, đóng, bấm nền) —
    // đặt ở `onDestroyed` chứ không ở nút "Xong": người đóng giữa chừng là người
    // không muốn xem, càng không nên dí họ lần sau.
    onDestroyed: () => {
      try {
        window.localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Chế độ riêng tư chặn localStorage — tour vẫn chạy được, chỉ là lần sau
        // hiện lại. Không đáng để làm đổ cả trang.
      }
    },
  });
}

function hasSeenTour(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    // Không đọc được cờ thì coi như ĐÃ xem: thà bỏ sót lời chào còn hơn ép một
    // người dùng thường xuyên xem lại tour mỗi lần vào portal.
    return true;
  }
}

export function ProductTour() {
  useEffect(() => {
    let instance: Driver | undefined;

    const start = () => {
      instance?.destroy();
      instance = createDriver();
      instance.drive();
    };

    const onRequest = () => start();
    window.addEventListener(START_TOUR_EVENT, onRequest);

    // Tự chạy lần đầu. Hoãn một nhịp để sidebar mount xong (mốc neo có thật) và
    // để trang kịp vẽ — bật tour lên một màn hình còn trắng trông như lỗi.
    let timer: number | undefined;
    if (!hasSeenTour()) {
      timer = window.setTimeout(start, 700);
    }

    return () => {
      window.removeEventListener(START_TOUR_EVENT, onRequest);
      if (timer) window.clearTimeout(timer);
      // Rời trang giữa chừng mà không dọn thì lớp phủ SVG của driver.js ở lại
      // trên DOM và khoá luôn thao tác của người dùng.
      instance?.destroy();
    };
  }, []);

  return null;
}
