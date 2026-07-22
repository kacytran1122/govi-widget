/**
 * Kiểm chứng LƯỚI AN TOÀN chèn nút của content.js trên cổng SPA.
 *
 * Chạy từ THƯ MỤC GỐC monorepo (jsdom nằm ở devDependencies của workspace):
 *
 *     node apps/extension/tests/mount-poll.test.mjs
 *
 * Điều phải khẳng định: tiêu đề thủ tục render MUỘN — muộn hơn cả hạn 30s mà
 * bản cũ dùng để cắt poll — thì vẫn phải có nút. Bản cũ `setTimeout(clearInterval,
 * 30000)` làm mất nút vĩnh viễn trong tình huống này, và reload cũng không cứu
 * vì đồng hồ chạy lại từ đầu.
 *
 * Không chờ 30s thật: bơm Date.now() nhảy về tương lai để ép content.js vào
 * nhánh giãn nhịp (POLL_SLOW), rồi mới chèn tiêu đề.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";

const EXT = new URL("../", import.meta.url).pathname;
const FILES = ["forms.js", "validate.js", "ui.js", "telemetry.js", "insights.js", "content.js"];
const PROC = "1.004194";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  if (cond) {
    pass++;
    console.log("✓", name);
  } else {
    fail++;
    console.log("✗", name);
  }
};

function boot({ skewMs = 0 } = {}) {
  const dom = new JSDOM(
    `<!doctype html><html><body>
       <div class="section-cong-dan"><div class="head"><div class="pull-left"></div></div></div>
     </body></html>`,
    {
      url: `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${PROC}`,
      pretendToBeVisual: true,
      runScripts: "outside-only",
    },
  );
  const { window } = dom;

  // Cổng chưa render tiêu đề — đúng trạng thái lúc content script vừa chạy.
  window.chrome = {
    runtime: { sendMessage: async () => ({ ok: false }), lastError: null },
    storage: { session: { get: async () => ({}), set: async () => {}, remove: async () => {} } },
  };

  if (skewMs) {
    const real = window.Date.now.bind(window.Date);
    const t0 = real();
    window.Date.now = () => {
      const now = real();
      // Giữ nguyên tới khi content.js kịp ghi mốc chờ, rồi mới nhảy.
      return now - t0 < 300 ? now : now + skewMs;
    };
  }

  for (const f of FILES) window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
  return dom;
}

const launched = (w) =>
  !!(w.document.getElementById("gv-launch") || w.document.getElementById("gv-launch-wrap"));

function renderTitle(w) {
  const h1 = w.document.createElement("h1");
  h1.className = "main-title";
  h1.textContent = "Đăng ký tạm trú";
  w.document.querySelector(".head").prepend(h1);
}

// ── 1. Tiêu đề render muộn, SAU mốc 30s của bản cũ ────────────────────────────
{
  const dom = boot({ skewMs: 45000 });
  const w = dom.window;

  await sleep(400);
  ok(!launched(w), "chưa có tiêu đề → chưa chèn nút");

  // Bản cũ: tới đây poll đã bị clearInterval, nút không bao giờ xuất hiện.
  renderTitle(w);
  await sleep(3500); // đủ cho một nhịp POLL_SLOW (2500ms)

  ok(launched(w), "tiêu đề render sau mốc 30s cũ → VẪN chèn được nút");
}

// ── 2. Tiêu đề có sẵn → chèn ngay ─────────────────────────────────────────────
//
// Không khẳng định "poll đã dừng" ở đây: gỡ nút để thử cũng là một mutation nên
// MutationObserver dựng lại ngay, không cách nào phân biệt với timer. Việc dừng
// poll chỉ là tối ưu nhịp, không phải hành vi người dùng thấy được.
{
  const dom = boot();
  const w = dom.window;
  renderTitle(w);
  await sleep(900);
  ok(launched(w), "tiêu đề có sẵn → chèn nút ngay");
}

// ── 3. Đổi thủ tục giữa chừng → nút dựng lại cho mã mới ───────────────────────
{
  const dom = boot();
  const w = dom.window;
  renderTitle(w);
  await sleep(900);
  ok(launched(w), "mã ban đầu → có nút");

  w.history.replaceState(
    {},
    "",
    "/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004222",
  );
  // Kích một mutation để observer chạy tick() (SPA thật luôn đổi DOM khi đổi trang).
  w.document.body.appendChild(w.document.createElement("span"));
  await sleep(1200);

  ok(launched(w), "đổi thủ tục → nút được dựng lại cho mã mới");
}

console.log(`\n${pass}/${pass + fail} đạt`);
process.exit(fail ? 1 : 0);
