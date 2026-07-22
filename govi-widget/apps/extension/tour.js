/**
 * Tour giới thiệu tính năng — chạy NGAY TRÊN CỔNG THẬT, không có trang Govi nào.
 *
 * Vấn đề nó giải: cài extension xong, mọi thứ Govi chèn vào trang trông như thể
 * cổng vốn có sẵn. Đó là mục tiêu thiết kế (xem CLAUDE.md §hướng đã chốt), nhưng
 * hệ quả là người mới không nhận ra cái gì là Govi. Tour chỉ vào đúng những chỗ
 * Govi thêm vào, một lần duy nhất.
 *
 * ── Vì sao lưu theo BỀ MẶT chứ không theo số thứ tự bước ──────────────────────
 *
 * Govi có 3 bề mặt, khớp đúng 3 nhóm content_scripts trong manifest:
 *
 *   detail  (content.js) — nút kê khai + form + soát lỗi, trên trang chi tiết
 *   search  (search.js)  — tìm kiếm thông minh, trên trang kết quả
 *   radar   (radar.js)   — chuông nhắc việc, trên mọi trang cổng
 *
 * Không ai kiểm soát được thứ tự người dùng đi qua 3 trang đó. Nếu lưu một con
 * trỏ tuyến tính ("đang ở bước 4/9") thì người mở thẳng trang kết quả tìm kiếm
 * sẽ thấy sai bước, hoặc tour kẹt chờ một trang họ chưa vào. Nên state là một
 * TẬP CỜ ĐÃ XEM, mỗi bề mặt tự lo phần mình, vào theo thứ tự nào cũng đúng.
 *
 * Trong một bề mặt thì tour chạy trọn rồi mới đánh dấu (`onDestroyed`) — bỏ dở
 * giữa chừng thì lần sau xem lại từ đầu bề mặt đó. Cố ý: lưu tiếp giữa chừng
 * phức tạp hơn nhiều mà chẳng đổi lấy gì.
 *
 * ── Vì sao `chrome.storage.local` chứ không `localStorage` ────────────────────
 *
 * Trong content script, `localStorage` là kho của TRANG, không phải của extension.
 * Cổng cũ (`vpcp.dichvucong.gov.vn`) và cổng mới (`dichvucong.gov.vn`) là hai
 * origin khác nhau → xem tour ở cổng này xong sang cổng kia lại hiện từ đầu. Chưa
 * kể cổng đọc/xoá được. `chrome.storage.local` dùng chung toàn extension.
 */
window.GOVI = window.GOVI || {};
(function () {
  const G = window.GOVI;
  // tour.js được khai ở CẢ 3 nhóm content_scripts (xem manifest.json), mà các
  // nhóm dùng chung một isolated world → trên trang khớp nhiều nhóm, file này
  // chạy nhiều lần. Chốt ở đây cho lần đầu thắng.
  if (G.tour) return;

  const STORE_KEY = "goviTourSeen";

  /** Có tour đang chiếm màn hình hay không — xem ghi chú trong `start()`. */
  let active = false;

  /**
   * Thứ tự trong mảng là thứ tự KỂ CHUYỆN (câu "còn N tính năng nữa" liệt kê
   * theo đây), không phải thứ tự bắt buộc phải đi.
   */
  const SURFACES = [
    { id: "detail", label: "kê khai & soát lỗi ngay trên cổng" },
    { id: "search", label: "tìm kiếm thông minh theo hồ sơ của bạn" },
    { id: "radar", label: "radar nhắc việc sắp đến hạn" },
  ];

  // ── State ───────────────────────────────────────────────────────────────

  function store() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        return chrome.storage.local;
      }
    } catch (_) {
      /* jsdom / trang không có chrome */
    }
    return null;
  }

  /** Luôn trả object — không có storage thì coi như chưa xem gì (tour vẫn chạy). */
  async function readSeen() {
    const s = store();
    if (!s) return {};
    try {
      const got = await s.get(STORE_KEY);
      const seen = got && got[STORE_KEY];
      return seen && typeof seen === "object" ? seen : {};
    } catch (_) {
      return {};
    }
  }

  async function markSeen(id) {
    const s = store();
    if (!s) return;
    try {
      const seen = await readSeen();
      seen[id] = true;
      await s.set({ [STORE_KEY]: seen });
    } catch (_) {
      /* mất cờ thì cùng lắm tour hiện lại — không đáng để vỡ luồng */
    }
  }

  async function reset() {
    const s = store();
    if (!s) return;
    try {
      await s.set({ [STORE_KEY]: {} });
    } catch (_) {
      /* nút "xem lại hướng dẫn" không chạy được thì thôi, không phá gì */
    }
  }

  /** Tiến độ cho popup: `{ done, total, remaining: [surface] }`. */
  function progress(seen) {
    const remaining = SURFACES.filter((s) => !seen[s.id]);
    return { done: SURFACES.length - remaining.length, total: SURFACES.length, remaining };
  }

  /**
   * Câu đuôi ở bước cuối mỗi bề mặt — thứ khâu 3 bề mặt rời thành một tour.
   * `current` được coi như VỪA xem xong (cờ chỉ ghi lúc `onDestroyed`).
   */
  function remainingText(seen, current) {
    const left = SURFACES.filter((s) => s.id !== current && !seen[s.id]);
    if (!left.length) return "";
    const labels = left.map((s) => s.label).join("; ");
    return `Còn ${left.length} tính năng nữa của Govi: ${labels}.`;
  }

  // ── Chờ DOM ─────────────────────────────────────────────────────────────

  /**
   * Cổng là SPA, phần tử đích có thể chưa render (hoặc vừa bị render lại). Chờ
   * theo ĐIỀU KIỆN + hạn giờ, không giả định gì về nhịp render của cổng.
   */
  function waitFor(selector, timeoutMs = 8000) {
    return new Promise((resolve) => {
      const found = document.querySelector(selector);
      if (found) return resolve(found);
      let done = false;
      const finish = (el) => {
        if (done) return;
        done = true;
        obs.disconnect();
        clearTimeout(timer);
        resolve(el);
      };
      const obs = new MutationObserver(() => {
        const el = document.querySelector(selector);
        if (el) finish(el);
      });
      obs.observe(document.documentElement, { childList: true, subtree: true });
      const timer = setTimeout(() => finish(null), timeoutMs);
    });
  }

  // ── Giao diện ───────────────────────────────────────────────────────────

  const STYLE_ID = "gv-tour-style";

  /**
   * Kéo popover của driver.js về đúng tông form Govi (= tông cổng mới).
   *
   * Token lấy từ `.gv-card` trong ui.js — cùng accent #ce7a58, cùng bo 14px,
   * cùng viền #ece3dd — để tour và form trông như một sản phẩm, không phải một
   * thư viện ngoài dán lên.
   *
   * ⚠️ BA CÁI BẪY của driver.css, sai cái nào cũng ra popover vỡ:
   *
   * 1. MŨI TÊN vẽ bằng thủ thuật border: `.driver-popover-arrow` đặt border 4
   *    cạnh cùng màu, rồi mỗi lớp `-side-*` bôi TRONG SUỐT 3 cạnh để còn lại
   *    đúng một tam giác. Đặt `border-color` gộp ở đây là tô lại cả 4 cạnh →
   *    mũi tên biến thành Ô VUÔNG TRẮNG. Phải chỉnh theo từng cạnh một.
   * 2. `.driver-popover *{font-family:Helvetica Neue,...}` đè font MỌI phần tử
   *    con. Đặt `font-family` trên riêng `.gv-tour` không thắng được — phải có
   *    luật `*` của mình. Còn `.driver-popover-title` dùng shorthand `font:` nên
   *    tự reset family của chính nó, phải khai riêng.
   * 3. Nút footer bị `all:unset` + `text-shadow:1px 1px 0 #fff` — không gỡ
   *    text-shadow thì chữ trắng trên nền cam bị viền trắng, nhoè.
   */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = `
    .driver-popover.gv-tour{
      --gv-a:#ce7a58;
      box-sizing:border-box;max-width:372px;min-width:288px;
      padding:0;background:#fff;border:1px solid #ece3dd;border-radius:14px;
      box-shadow:0 16px 40px rgba(60,40,30,.18),0 2px 8px rgba(60,40,30,.06);
      color:#2b3138}
    /* Thắng luật \`*\` của driver.css; kế thừa font của cổng như .gv-card làm. */
    .driver-popover.gv-tour,
    .driver-popover.gv-tour *{font-family:inherit;box-sizing:border-box}

    /* Đầu popover: cùng dải gradient với .gv-card .gv-head */
    .driver-popover.gv-tour .driver-popover-title{
      display:block;margin:0;padding:16px 46px 12px 18px;
      font:700 16.5px/1.4 inherit;color:#8a4b30;
      background:linear-gradient(135deg,#fbf4f0,#f7ece5);
      border-bottom:1px solid #f0e4dc;border-radius:13px 13px 0 0}
    /* Vạch accent bên trái tiêu đề — chữ ký thị giác của .gv-sec-title */
    .driver-popover.gv-tour .driver-popover-title::before{
      content:"";position:absolute;left:0;top:16px;width:4px;height:22px;
      border-radius:0 3px 3px 0;background:var(--gv-a)}

    .driver-popover.gv-tour .driver-popover-description{
      margin:0;padding:14px 18px 2px;
      font:400 13.8px/1.62 inherit;color:#4a3a32}

    /* Câu "còn N tính năng nữa" — phụ, không tranh chỗ với nội dung chính */
    .driver-popover.gv-tour .gv-tour-more{
      display:block;margin-top:12px;padding-top:11px;
      border-top:1px dashed rgba(206,122,88,.32);
      font-size:12.5px;line-height:1.5;color:#8a6a5c}

    .driver-popover.gv-tour .driver-popover-footer{
      margin:0;padding:13px 18px 15px;gap:12px}
    .driver-popover.gv-tour .driver-popover-progress-text{
      font:600 11.5px/1 inherit;letter-spacing:.4px;color:#a4897b}

    .driver-popover.gv-tour .driver-popover-navigation-btns button{
      padding:8px 17px;border:0;border-radius:9px;
      background:linear-gradient(135deg,#ce7a58,#b25f3d);color:#fff;
      font:600 13.5px/1.35 inherit;text-shadow:none;cursor:pointer;
      box-shadow:0 4px 12px rgba(178,95,61,.26);
      transition:transform .12s ease,box-shadow .12s ease}
    .driver-popover.gv-tour .driver-popover-navigation-btns button:hover{
      background:linear-gradient(135deg,#d8875f,#a8552f);
      transform:translateY(-1px);box-shadow:0 7px 16px rgba(178,95,61,.32)}
    .driver-popover.gv-tour .driver-popover-navigation-btns button:active{
      transform:translateY(0)}
    .driver-popover.gv-tour .driver-popover-navigation-btns button:focus-visible{
      outline:3px solid rgba(206,122,88,.45);outline-offset:2px}
    /* Nút "Quay lại" là phụ — không được hút mắt ngang nút đi tiếp */
    .driver-popover.gv-tour .driver-popover-prev-btn{
      background:rgba(138,75,48,.08)!important;color:#8a4b30!important;
      box-shadow:none!important}
    .driver-popover.gv-tour .driver-popover-prev-btn:hover{
      background:rgba(138,75,48,.15)!important}

    .driver-popover.gv-tour .driver-popover-close-btn{
      top:9px;right:9px;width:30px;height:30px;border-radius:8px;
      background:rgba(138,75,48,.08);color:#8a4b30;
      font-size:19px;line-height:30px;text-align:center;
      transition:background .12s}
    .driver-popover.gv-tour .driver-popover-close-btn:hover,
    .driver-popover.gv-tour .driver-popover-close-btn:focus{
      background:rgba(138,75,48,.18);color:#6d3a24}

    /* Mũi tên: TỪNG CẠNH một (xem bẫy 1 ở ghi chú trên). To hơn mặc định 5px→7px
       cho cân với bo góc 14px, và đẩy mép ra 20px để không đâm vào góc bo. */
    .driver-popover.gv-tour .driver-popover-arrow{border-width:7px}
    .driver-popover.gv-tour .driver-popover-arrow-side-left{border-left-color:#fff}
    .driver-popover.gv-tour .driver-popover-arrow-side-right{border-right-color:#fff}
    .driver-popover.gv-tour .driver-popover-arrow-side-bottom{border-bottom-color:#fff}
    /* Mũi tên chỉ LÊN nằm trên dải gradient của tiêu đề, nên phải lấy màu đó
       chứ không phải #fff — lấy trắng là thấy một gờ sáng cắt ngang. */
    .driver-popover.gv-tour .driver-popover-arrow-side-top{border-top-color:#fbf4f0}
    .driver-popover.gv-tour .driver-popover-arrow-side-left.driver-popover-arrow-align-start,
    .driver-popover.gv-tour .driver-popover-arrow-side-right.driver-popover-arrow-align-start{top:20px}
    .driver-popover.gv-tour .driver-popover-arrow-side-top.driver-popover-arrow-align-start,
    .driver-popover.gv-tour .driver-popover-arrow-side-bottom.driver-popover-arrow-align-start{left:20px}
    .driver-popover.gv-tour .driver-popover-arrow-align-end.driver-popover-arrow-side-left,
    .driver-popover.gv-tour .driver-popover-arrow-align-end.driver-popover-arrow-side-right{bottom:20px}
    .driver-popover.gv-tour .driver-popover-arrow-side-top.driver-popover-arrow-align-end,
    .driver-popover.gv-tour .driver-popover-arrow-side-bottom.driver-popover-arrow-align-end{right:20px}
    .driver-popover.gv-tour .driver-popover-arrow-side-left.driver-popover-arrow-align-center,
    .driver-popover.gv-tour .driver-popover-arrow-side-right.driver-popover-arrow-align-center{margin-top:-7px}
    .driver-popover.gv-tour .driver-popover-arrow-side-top.driver-popover-arrow-align-center,
    .driver-popover.gv-tour .driver-popover-arrow-side-bottom.driver-popover-arrow-align-center{margin-left:-7px}

    /* driver.css có luật \`:not(body):has(>.driver-active-element){overflow:hidden!important}\`.
       Trên cổng, cha của #gv-launch là chính khối tiêu đề thủ tục (.pull-left ở
       cổng cũ, hàng flex ở cổng mới) — ép overflow:hidden lên đó là CẮT CỤT layout
       của cổng trong suốt thời gian tour chạy, đúng cái "vỡ và lệch" nhìn thấy.
       Các phần tử Govi neo vào đều nằm trong luồng thường, không phải khung cuộn,
       nên trả lại overflow:visible là an toàn. */
    .driver-active :not(body):has(> .driver-active-element){overflow:visible!important}

    /* Màn hẹp: popover không được tràn mép, và không được rộng hơn màn hình */
    @media (max-width:480px){
      .driver-popover.gv-tour{max-width:calc(100vw - 28px);min-width:0}
      .driver-popover.gv-tour .driver-popover-title{padding-right:44px}
    }
    @media (prefers-reduced-motion:reduce){
      .driver-popover.gv-tour .driver-popover-navigation-btns button{transition:none}
      .driver-popover.gv-tour .driver-popover-navigation-btns button:hover{transform:none}
    }`;
    (document.head || document.documentElement).appendChild(s);
  }

  function driverFactory() {
    try {
      return window.driver && window.driver.js && window.driver.js.driver;
    } catch (_) {
      return null;
    }
  }

  // ── Điều phối ───────────────────────────────────────────────────────────

  /**
   * Chạy tour cho một bề mặt, nếu chưa xem bao giờ.
   *
   * @param {object} cfg
   * @param {string} cfg.surface  id trong SURFACES
   * @param {() => Promise<Array>|Array} cfg.steps  step driver.js; hàm để dựng
   *        muộn (chờ phần tử render xong rồi mới đọc selector)
   * @returns {Promise<boolean>} đã chạy hay không
   */
  async function start(cfg) {
    const { surface, steps } = cfg || {};
    if (!surface) return false;

    const factory = driverFactory();
    if (!factory) return false; // vendor chưa nạp — im lặng, không phá trang

    // radar.js khớp MỌI trang cổng, nên trên trang chi tiết thủ tục nó chạy cùng
    // lúc với content.js và hai tour có thể đòi màn hình một lượt. Bề mặt đến sau
    // rút lui và KHÔNG đánh dấu đã xem — lần vào trang sau nó được lượt.
    if (active) return false;
    active = true;
    // Mọi đường thoát trước khi driver.drive() phải nhả cờ, nếu không bề mặt kia
    // bị khoá vĩnh viễn trên trang này.
    const giveUp = () => {
      active = false;
      return false;
    };

    const seen = await readSeen();
    if (seen[surface]) return giveUp();

    const list = typeof steps === "function" ? await steps() : steps;
    if (!Array.isArray(list) || !list.length) return giveUp();

    // Phần tử đích biến mất giữa lúc dựng (SPA render lại) → bỏ bước đó, và nếu
    // không còn bước nào thì bỏ luôn lượt này mà KHÔNG đánh dấu đã xem: lần sau
    // vào trang sẽ thử lại.
    //
    // `gvDeferred` là lối thoát cho bước mà phần tử CHƯA TỒN TẠI theo thiết kế —
    // ví dụ `#gv-form` chỉ có sau khi bước trước bấm nút mở form. Không có cờ này
    // thì mọi bước "mở ra ở bước sau" đều bị lọc mất ngay lúc dựng.
    const usable = list.filter(
      (s) => s.gvDeferred || !s.element || document.querySelector(s.element),
    );
    if (!usable.length || (usable[0].element && !document.querySelector(usable[0].element)))
      return giveUp();

    injectStyles();

    const tail = remainingText(seen, surface);
    if (tail) {
      const last = usable[usable.length - 1];
      last.popover = last.popover || {};
      last.popover.description =
        (last.popover.description || "") + `<span class="gv-tour-more">${tail}</span>`;
    }

    let obs = null;
    const drv = factory({
      steps: usable,
      popoverClass: "gv-tour",
      showProgress: usable.length > 1,
      progressText: "{{current}}/{{total}}",
      nextBtnText: "Tiếp",
      prevBtnText: "Quay lại",
      doneBtnText: "Đã hiểu",
      allowClose: true,
      overlayOpacity: 0.55,
      // Khung sáng là SVG cut-out chứ không phải viền của phần tử, nên bo góc
      // phải khai qua `stageRadius` — đặt `border-radius` bằng CSS lên
      // `.driver-active-element` không có tác dụng gì.
      stagePadding: 8,
      stageRadius: 10,
      smoothScroll: true,
      onDestroyed: () => {
        active = false;
        if (obs) obs.disconnect();
      },
    });

    // Cổng render lại → khung sáng lệch khỏi phần tử. driver.js tính lại vị trí
    // từ DOM hiện tại, nên chỉ cần gọi refresh; gộp nhịp để không tính mỗi mutation.
    //
    // Observer tự ngắt khi tour tắt, KHÔNG dùng setInterval canh: tour để mở mà
    // người dùng không bấm gì là chuyện thường, và một timer chạy mãi là cái giá
    // không ai thấy nhưng vẫn phải trả.
    let scheduled = false;
    obs = new MutationObserver(() => {
      if (!drv.isActive()) {
        obs.disconnect();
        active = false;
        return;
      }
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (drv.isActive()) drv.refresh();
      });
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });

    drv.drive();

    // Đánh dấu NGAY khi tour đã hiện, không đợi người dùng xem hết.
    //
    // Trước đây chỗ này nằm trong `onDestroyed`, và nó SAI: driver.js chỉ gọi
    // hook đó khi đã có phần tử đang được highlight (`p && c` trong dist). Đóng
    // tour trước lúc highlight kịp ổn định — bấm Esc nhanh, hoặc cổng render lại
    // đúng nhịp đó — là cờ không bao giờ được ghi, và tour hiện lại ở MỌI trang
    // thủ tục sau đó. Lỗi này im lặng: không ném, không log, chỉ phiền.
    //
    // Đánh dấu ở đây thì đánh đổi là bỏ dở giữa chừng vẫn tính đã xem. Chấp nhận:
    // hiện lại một hướng dẫn người ta vừa chủ động tắt còn khó chịu hơn nhiều so
    // với việc họ phải bấm "Xem lại hướng dẫn" trong popup.
    markSeen(surface);
    return true;
  }

  G.tour = {
    SURFACES,
    STORE_KEY,
    start,
    readSeen,
    markSeen,
    reset,
    progress,
    remainingText,
    waitFor,
  };
})();
