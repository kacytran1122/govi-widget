/**
 * Kiểm chứng luồng NỘP HỒ SƠ của extension (`GOVI_SUBMIT` → /intake/submissions).
 *
 * Extension buildless nên không có test runner — chạy thẳng bằng node, từ THƯ MỤC
 * GỐC monorepo (jsdom nằm ở devDependencies của workspace):
 *
 *     node apps/extension/tests/submit.test.mjs
 *
 * Điều quan trọng nhất phải khẳng định: giấy tờ của người dân KHÔNG rời khỏi máy
 * họ trừ khi họ chủ động bấm "Nộp hồ sơ". Soát bằng AI là soát thử, không gửi đi.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXT = fileURLToPath(new URL("../", import.meta.url));
const FILES = ["forms.js", "legal-basis.generated.js", "citations.js", "validate.js", "ui.js", "telemetry.js", "insights.js", "content.js"];
const PROC = "1.004194";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function setup({ reply } = {}) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${PROC}`,
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  const { window } = dom;
  const sent = [];

  window.chrome = {
    runtime: {
      lastError: null,
      sendMessage(msg, cb) {
        sent.push(msg);
        if (msg.type === "GOVI_PING") {
          cb({ ok: true, data: { pong: true, backend: "http://x/api/v1", health: { status: "ok" } } });
        } else if (msg.type === "GOVI_SUBMIT") {
          const r = reply || {
            id: "11111111-1111-1111-1111-111111111111",
            status: "validated",
            issues: [],
            ready: true,
            aiScanned: true,
          };
          if (r instanceof Error) cb({ ok: false, error: r.message });
          else cb({ ok: true, data: r });
        } else if (msg.type === "GOVI_INSIGHTS") {
          cb({ ok: true, data: { insights: [] } });
        } else cb && cb({ ok: true, data: {} });
      },
    },
    storage: {
      local: { get: (_keys, cb) => cb({}), set: () => {} },
      session: { set: async () => {}, remove: async () => {} },
    },
  };
  window.Element.prototype.scrollIntoView = function () {};
  window.FileReader = class {
    readAsDataURL() {
      this.result = "data:image/png;base64,QUJD";
      setTimeout(() => this.onload && this.onload(), 0);
    }
  };
  for (const f of FILES) window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
  return { window, G: window.GOVI, sent };
}

/** Dựng form đã điền đủ ô bắt buộc + gắn file giả vào mọi ô upload. */
function mountFilledForm(window, G) {
  const def = G.forms[PROC];
  G.ui.injectStyles();
  const card = G.ui.buildForm(def);
  window.document.body.appendChild(card);
  G.content.wireForm(card, def);

  for (const inp of card.querySelectorAll("[data-govi-field]")) {
    if (inp.type === "file") {
      const file = new window.File(["abc"], "cccd.png", { type: "image/png" });
      Object.defineProperty(inp, "files", { value: [file], configurable: true });
      inp.dispatchEvent(new window.Event("change", { bubbles: true }));
    } else if (inp.tagName === "SELECT") {
      const opt = Array.from(inp.options).find((o) => o.value);
      if (opt) inp.value = opt.value;
    } else if (inp.type === "date") {
      inp.value = "1990-03-12";
    } else if (inp.type === "email") {
      inp.value = "a@b.vn";
    } else if (inp.type === "tel") {
      inp.value = "0912345678";
    } else if (/dinh_danh/.test(inp.getAttribute("data-govi-field") || "")) {
      // Ô số định danh là type=number + luật 12 chữ số ở validate.js. Gán chuỗi
      // chữ vào input number thì trình duyệt nhả ra "" và tầng soát thuần chặn
      // ngay, không bao giờ tới được bước nộp.
      inp.value = "025205002439";
    } else if (inp.type === "number") {
      inp.value = "12";
    } else {
      inp.value = "Nguyễn Văn A";
    }
  }
  return { card, def };
}

const results = [];
const check = (name, cond, extra = "") => results.push({ name, ok: !!cond, extra });

async function main() {
  // 1. Bấm "Kiểm tra bằng AI" KHÔNG được nộp hồ sơ đi.
  {
    const { window, G, sent } = setup();
    const { card } = mountFilledForm(window, G);
    card.querySelector("[data-govi-ai-check]").click();
    await sleep(60);
    check(
      "soát bằng AI không gửi GOVI_SUBMIT",
      !sent.some((m) => m.type === "GOVI_SUBMIT"),
      `đã gửi: ${sent.map((m) => m.type).join(", ")}`,
    );
  }

  // 2. Bấm "Nộp hồ sơ" → gửi GOVI_SUBMIT đúng thủ tục, kèm file.
  {
    const { window, G, sent } = setup();
    const { card } = mountFilledForm(window, G);
    card.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(80);
    const msg = sent.find((m) => m.type === "GOVI_SUBMIT");
    check("bấm Nộp → gửi GOVI_SUBMIT", !!msg);
    check("gửi đúng mã thủ tục", msg?.payload?.procedureId === PROC, msg?.payload?.procedureId);
    check("kèm giấy tờ đã chọn", (msg?.files || []).length > 0, `files=${(msg?.files || []).length}`);
    check(
      "giấy tờ có fieldId + base64",
      msg?.files?.[0]?.fieldId && msg?.files?.[0]?.base64,
      JSON.stringify(msg?.files?.[0] || {}).slice(0, 80),
    );
    check("báo đã nộp cho người dân", /Đã nộp hồ sơ/.test(card.textContent), "");
  }

  // 3. AI soát hỏng (aiScanned:false) → phải NÓI THẬT, không được để người dân
  //    tưởng hồ sơ đã được đọc và sạch.
  {
    const { window, G } = setup({
      reply: { id: "x", status: "submitted", issues: [], ready: false, aiScanned: false },
    });
    const { card } = mountFilledForm(window, G);
    card.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(80);
    check(
      "AI hỏng → nói rõ cán bộ sẽ soát thủ công",
      /chưa đọc được giấy tờ bằng AI/.test(card.textContent),
      card.querySelector(".gv-done")?.textContent || "(không có .gv-done)",
    );
  }

  // 4. Backend từ chối → hiện lỗi, KHÔNG báo "đã nộp".
  {
    const { window, G } = setup({ reply: new Error("Giấy tờ ở ô «file_cccd» nặng 12.0MB, vượt mức 10MB") });
    const { card } = mountFilledForm(window, G);
    card.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(80);
    check("lỗi backend → không báo đã nộp", !/Đã nộp hồ sơ/.test(card.textContent));
    check("lỗi backend → hiện lý do", /vượt mức/.test(card.textContent), "");
  }

  // 5. Hồ sơ thiếu ô bắt buộc → chặn tại chỗ, không tốn vòng mạng.
  {
    const { window, G, sent } = setup();
    const def = G.forms[PROC];
    G.ui.injectStyles();
    const card = G.ui.buildForm(def);
    window.document.body.appendChild(card);
    G.content.wireForm(card, def);
    card.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(60);
    check(
      "form trống → không gửi lên backend",
      !sent.some((m) => m.type === "GOVI_SUBMIT"),
      `đã gửi: ${sent.map((m) => m.type).join(", ")}`,
    );
  }

  const failed = results.filter((r) => !r.ok);
  for (const r of results) {
    console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok || !r.extra ? "" : `\n    → ${r.extra}`}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} đạt`);
  process.exit(failed.length ? 1 : 0);
}

main();
