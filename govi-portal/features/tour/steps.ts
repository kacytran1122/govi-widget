import type { DriveStep } from "driver.js";

import { ARROW_RIGHT } from "./arrow";

/**
 * ─── KỊCH BẢN TOUR ──────────────────────────────────────────────────────────
 *
 * Người xem đích là BAN GIÁM KHẢO mở portal lần đầu, không phải cán bộ dùng
 * hằng ngày. Nên tour kể một CÂU CHUYỆN có mở–thân–kết chứ không đọc tên từng
 * nút: vấn đề của người dân → extension giải quyết thế nào → portal đóng vòng
 * lặp cải tiến ra sao → vì sao tích hợp được thật.
 *
 * Bước không có `element` sẽ hiện giữa màn hình như một modal — dùng cho phần
 * kể chuyện. Bước có `element` trỏ vào `[data-tour="..."]` gắn trong
 * `components/layout/sidebar.tsx`.
 *
 * ⚠️ `description` được driver.js đổ thẳng vào `innerHTML`. Chỉ để chuỗi TĨNH
 * viết tay ở file này; đừng bao giờ nối dữ liệu từ API vào đây.
 *
 * `data.mascot: "hero"` = linh vật cỡ lớn (bước kể chuyện); mặc định cỡ nhỏ
 * nằm cạnh tiêu đề (bước trỏ vào giao diện). Xem `product-tour.tsx`.
 */

/** Bọc một đoạn nhấn mạnh — dùng lại cho đồng nhất, khỏi rải style lẻ. */
const em = (text: string) => `<strong class="gv-tour-em">${text}</strong>`;

export const TOUR_STEPS: DriveStep[] = [
  {
    popover: {
      title: "Xin chào, tôi là Govi!",
      description: `
        <p>Mỗi năm hàng triệu hồ sơ dịch vụ công bị trả lại - phần lớn không phải
        vì người dân không hiểu luật, mà vì ${em("không ai nói cho họ biết đang sai ở đâu")}
        cho tới khi hồ sơ bị trả về sau vài tuần.</p>
        <p>Tôi sinh ra để cắt đứt vòng lặp đó. Cho tôi 60 giây để dẫn bạn đi một
        vòng nhé!</p>
      `,
      nextBtnText: `Bắt đầu ${ARROW_RIGHT}`,
      // Bước đầu không có gì để quay lại — driver.js chỉ làm mờ nút chứ không
      // giấu, mà một nút chết ngay dưới lời chào trông như giao diện hỏng.
      showButtons: ["next", "close"],
    },
    data: { mascot: "hero" },
  },

  {
    popover: {
      title: "Lõi sản phẩm: extension chèn thẳng vào cổng thật",
      description: `
        <p>Govi ${em("không dựng lại một cổng dịch vụ công thứ hai")}. Khi người dân
        mở trang thủ tục trên chính Cổng Dịch vụ công quốc gia, extension nhận diện
        thủ tục và chèn nút <em>“Kê khai &amp; nộp trực tuyến với Govi”</em> ngay
        dưới tên thủ tục - form kê khai hiện ra tại chỗ, khớp giao diện cổng.</p>
        <p>Người dân ${em("không rời trang, không cài app, không đổi thói quen")}.</p>
      `,
    },
    data: { mascot: "hero" },
  },

  {
    popover: {
      title: "Vì sao lại là extension?",
      description: `
        <p>Extension là ${em("đường ngắn nhất để chứng minh giải pháp chạy được trên cổng đang vận hành thật")}
        - hôm nay, không cần cổng sửa một dòng code, không cần chờ một kỳ nâng cấp hệ thống.</p>
        <p>Nhưng nó là ${em("bản demo của thứ lớn hơn")}: toàn bộ phần lõi được viết
        như một widget độc lập. Khi cơ quan chủ quản đồng ý, chỉ cần nhúng thẳng
        widget đó vào <code>dichvucong.gov.vn</code> - ${em("mọi người dân có ngay, không phải cài gì cả")}.
        Đó chính là điều đề bài yêu cầu về khả năng tích hợp.</p>
      `,
    },
    data: { mascot: "hero" },
  },

  {
    popover: {
      title: "Ba tầng soát lỗi trước khi nộp",
      description: `
        <p><strong>1. Luật tất định</strong> chạy ngay trong trình duyệt - bắt lỗi
        hình thức tức thì, không tốn một lượt gọi mạng nào.</p>
        <p><strong>2. OCR giấy tờ</strong> bóc chữ từ ảnh CCCD, sổ đỏ, hợp đồng…
        rồi đối chiếu ngược với dữ liệu người dân tự khai.</p>
        <p><strong>3. Claude soát ngữ nghĩa</strong> đối chiếu hồ sơ với điều kiện
        pháp lý của thủ tục, neo cảnh báo ${em("ngay tại ô gây lỗi")} kèm cách sửa và căn cứ.</p>
        <p>Tầng AI hỏng hay hết khoá thì tầng luật vẫn chạy - sản phẩm
        ${em("không bao giờ chết trắng")} trước mặt người dân.</p>
      `,
    },
    data: { mascot: "hero" },
  },

  {
    element: '[data-tour="nav-overview"]',
    popover: {
      title: "Còn đây là mặt sau",
      description: `
        <p>Mỗi lần người dân điền form, extension gửi về ${em("metadata tương tác")} -
        ô nào bị sửa đi sửa lại, ô nào bỏ dở, lỗi nào lặp nhiều. Không có nội dung
        riêng tư, chỉ có <em>hình dạng của khó khăn</em>.</p>
        <p>Màn Tổng quan biến dữ liệu đó thành câu trả lời cho một câu hỏi:
        <em>hôm nay nên sửa gì trước?</em></p>
      `,
      side: "right",
      align: "start",
    },
  },

  {
    element: '[data-tour="nav-form-health"]',
    popover: {
      title: "Đo được thì sửa được",
      description: `
        <p>Chấm điểm rắc rối tới ${em("từng ô nhập của từng thủ tục")}. Ô nào nhiều
        người mắc kẹt nhất chính là ô đáng viết lại nhãn nhất.</p>
        <p>Trước Govi, không ai có con số này - cơ quan quản lý chỉ thấy hồ sơ bị
        trả, không thấy người dân vấp ở chữ nào.</p>
      `,
      side: "right",
      align: "start",
    },
  },

  {
    element: '[data-tour="nav-insights"]',
    popover: {
      title: "AI đề xuất, con người quyết định",
      description: `
        <p>AI đọc dữ liệu vấp váp rồi tự viết lại câu hướng dẫn cho ô đang gây rối.
        Nhưng gợi ý ${em("phải qua cán bộ duyệt")} mới tới tay người dân.</p>
        <p>Với dữ liệu hành chính, ${em("người vẫn là người ký")} - đó là ranh giới
        chúng tôi cố ý không vượt.</p>
      `,
      side: "right",
      align: "start",
    },
  },

  {
    element: '[data-tour="nav-policies"]',
    popover: {
      title: "Điều kiện pháp lý - chạy thử trước khi ban hành",
      description: `
        <p>Điều kiện trong nghị định, thông tư được viết thành quy tắc máy chạy được.
        Trước khi xuất bản, cán bộ ${em("chạy thử trên hồ sơ mẫu")} để xem quy tắc mới
        sẽ chặn ai, cho qua ai - và thu hồi được nếu sai.</p>
        <p>Đây là chỗ giữ độ chính xác, tiêu chí quan trọng nhất của đề.</p>
      `,
      side: "right",
      align: "start",
    },
  },

  {
    element: '[data-tour="nav-help"]',
    popover: {
      title: "Muốn đọc kỹ hơn?",
      description: `
        <p>Trang <em>Giới thiệu sản phẩm</em> có đầy đủ: luồng người dân, kiến trúc
        hệ thống, đối chiếu từng tiêu chí chấm, và ${em("link tới hai trang thủ tục thật")}
        để bạn tự bấm thử extension.</p>
      `,
      side: "right",
      align: "start",
    },
  },

  {
    popover: {
      title: "Vòng lặp khép kín",
      description: `
        <p>Người dân vấp ${ARROW_RIGHT} portal đo được ${ARROW_RIGHT} cán bộ sửa hướng dẫn
        ${ARROW_RIGHT} người sau bớt vấp.</p>
        <p>Đó là điều khiến Govi khác một biểu mẫu điện tử thông thường:
        ${em("sản phẩm tốt lên theo thời gian")} thay vì đứng yên chờ đợt nâng cấp sau.</p>
        <p>Cảm ơn bạn đã dành thời gian. Bấm vào linh vật ở góc trên sidebar bất cứ
        lúc nào để xem lại vòng giới thiệu này nhé!</p>
      `,
      doneBtnText: "Bắt đầu khám phá",
    },
    data: { mascot: "hero" },
  },
];
