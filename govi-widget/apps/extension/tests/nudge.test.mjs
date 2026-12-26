/**
 * Kiểm chứng hành vi gợi ý tại chỗ (docs/insight-spec.md §3) bằng jsdom.
 *
 * Extension là buildless nên không có test runner — file này chạy thẳng bằng node,
 * từ THƯ MỤC GỐC monorepo (jsdom nằm ở devDependencies của workspace):
 *
 *     node apps/extension/tests/nudge.test.mjs
 *
 * Nó dựng form thật từ forms.js, giả lập chrome.runtime/chrome.storage, rồi kiểm
 * đủ 5 chốt chặn phiền + nhóm holdout + đường backend chết.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXT = fileURLToPath(new URL("../", import.meta.url));
const FILES = [
  "forms.js",
  "legal-basis.generated.js",
  "citations.js",
  "validate.js",
  "ui.js",
  "telemetry.js",
  "insights.js",
];

const INSIGHT = {
  fieldId: "quan_he_chu_ho",
  statPrefix: "41% người dân sửa lại ô này ít nhất 2 lần",
  body: "Ghi đúng quan hệ thực tế với người đứng tên hộ khẩu nơi bạn ở.",
  examples: ["Người thuê nhà", "Con"],
  warning: "Nếu ghi 'Người thuê nhà', cần thêm giấy tờ chứng minh chỗ ở.",
  relatedFieldId: "file_cho_o",
  citation: { text: "Luật Cư trú 2020, Điều 27" },
  triggerIdleMs: 60, // rút ngắn để test chạy nhanh
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function setup({ insights = [INSIGHT], seen = {}, holdout = false } = {}) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://vpcp.dichvucong.gov.vn/",
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  const { window } = dom;
  const events = [];
  const stored = { ...seen };

  window.chrome = {
    runtime: {
      lastError: null,
      sendMessage(msg, cb) {
        if (msg.type === "GOVI_INSIGHTS") cb({ ok: true, data: { insights } });
        else if (msg.type === "GOVI_TELEMETRY") {
          events.push(...msg.events);
          cb && cb({ ok: true });
        } else cb && cb({ ok: false });
      },
    },
    storage: {
      local: {
        get(keys, cb) {
          const out = {};
          for (const k of keys) if (stored[k]) out[k] = stored[k];
          cb(out);
        },
        set(obj) {
          Object.assign(stored, obj);
        },
      },
    },
  };
  // Ép quyết định holdout để test tất định.
  window.Math.random = () => (holdout ? 0.01 : 0.99);

  // jsdom không cài đặt scrollIntoView — stub để không ném trong handler.
  window.Element.prototype.scrollIntoView = function () {};
  for (const f of FILES) {
    window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
  }
  const G = window.GOVI;
  // Tỉ lệ holdout của bản ship đổi theo hoàn cảnh (0 lúc demo, 0.1 lúc chạy
  // thật). Test kiểm CƠ CHẾ, nên tự ghim tỉ lệ thay vì đọc ké hằng số — bằng
  // không, hạ tỉ lệ cho demo sẽ làm 3 test dưới đây im lặng biến mất.
  G.insights.configure({ holdoutRate: holdout ? 0.1 : 0 });
  const def = G.forms["1.004194"];
  G.ui.injectStyles();
  const card = G.ui.buildForm(def);
  window.document.body.appendChild(card);
  const tele = G.telemetry.attach(card, "1.004194");
  const nudge = G.insights.attach(card, def, tele);
  return { window, card, G, tele, nudge, events, stored };
}

const el = (card, id) => card.querySelector(`[data-govi-field="${id}"]`);
const nudgeBox = (card) => card.querySelector(".gv-nudge");

function focus(window, card, id) {
  const node = el(card, id);
  node.focus();
  node.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
  return node;
}

function type(window, node, value) {
  node.value = value;
  node.dispatchEvent(new window.InputEvent("input", { bubbles: true }));
}

// ─────────────────────────────── Test ───────────────────────────────
const results = [];
const check = (name, cond, extra = "") =>
  results.push({ name, ok: !!cond, extra });

async function main() {
  // 1. Ngập ngừng đủ lâu → callout hiện, đúng nội dung, neo đúng ô
  {
    const { window, card } = setup();
    await sleep(10); // chờ fetchInsights resolve
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    const box = nudgeBox(card);
    check("hiện callout khi ngập ngừng", box);
    check("có dòng thống kê do SQL sinh", box && box.textContent.includes("41%"));
    check("có ví dụ", box && box.textContent.includes("Người thuê nhà"));
    check("có cảnh báo ràng buộc chéo", box && box.textContent.includes("giấy tờ chứng minh"));
    check("có trích dẫn", box && box.textContent.includes("Luật Cư trú"));
    check(
      "neo đúng dưới ô quan_he_chu_ho",
      box && box.closest(".gv-field") === el(card, "quan_he_chu_ho").closest(".gv-field"),
    );
  }

  // 2. Đang gõ → đồng hồ chạy lại, KHÔNG làm phiền
  {
    const { window, card } = setup();
    await sleep(10);
    const node = focus(window, card, "quan_he_chu_ho");
    for (let i = 0; i < 4; i++) {
      await sleep(40);
      type(window, node, "Người thu" + "ê".repeat(i));
    }
    check("đang gõ liên tục thì không hiện", !nudgeBox(card));
  }

  // 3. Ô đã có giá trị → không hiện
  {
    const { window, card } = setup();
    await sleep(10);
    const node = el(card, "quan_he_chu_ho");
    node.value = "Người thuê nhà";
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    check("ô đã điền thì không hiện", !nudgeBox(card));
  }

  // 4. Rời ô trước khi hết giờ → không hiện
  {
    const { window, card } = setup();
    await sleep(10);
    const node = focus(window, card, "quan_he_chu_ho");
    await sleep(30);
    node.dispatchEvent(new window.FocusEvent("focusout", { bubbles: true }));
    await sleep(120);
    check("rời ô sớm thì không hiện", !nudgeBox(card));
  }

  // 5. Ô không có insight → không hiện
  {
    const { window, card } = setup();
    await sleep(10);
    focus(window, card, "ho_ten");
    await sleep(120);
    check("ô không có gợi ý thì im lặng", !nudgeBox(card));
  }

  // 6. Đóng → nhớ, và nháy sáng ô liên quan
  {
    const { window, card, events, stored } = setup();
    await sleep(10);
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    nudgeBox(card).querySelector(".gv-close").dispatchEvent(
      new window.MouseEvent("click", { bubbles: true }),
    );
    await sleep(1100); // telemetry gom buffer 1s rồi mới flush
    check("đóng thì callout biến mất", !nudgeBox(card));
    check(
      "ghi nhớ đã đóng vào storage",
      stored["gv_nudge_seen:1.004194:quan_he_chu_ho"],
    );
    const related = el(card, "file_cho_o").closest(".gv-up");
    check("nháy sáng ô liên quan (file_cho_o)", related && related.classList.contains("-hl"));
    check("có bắn nudge_dismissed", events.some((e) => e.type === "nudge_dismissed"));
  }

  // 7. Lần sau (đã nhớ) → không hiện lại
  {
    const { window, card } = setup({
      seen: { "gv_nudge_seen:1.004194:quan_he_chu_ho": 1 },
    });
    await sleep(10);
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    check("đã đóng trước đây thì không hiện lại", !nudgeBox(card));
  }

  // 8. Holdout → KHÔNG vẽ nhưng VẪN đo
  {
    const { window, card, events } = setup({ holdout: true });
    await sleep(10);
    focus(window, card, "quan_he_chu_ho");
    await sleep(1200); // chờ flush buffer telemetry
    const shown = events.filter((e) => e.type === "nudge_shown");
    check("holdout: không vẽ gì", !nudgeBox(card));
    check("holdout: vẫn bắn nudge_shown", shown.length === 1);
    check("holdout: đánh dấu meta.holdout=true", shown[0] && shown[0].meta.holdout === true);
  }

  // 9. Tối đa 1 callout mỗi phiên
  {
    const second = { ...INSIGHT, fieldId: "ho_ten_chu_ho", relatedFieldId: null };
    const { window, card } = setup({ insights: [INSIGHT, second] });
    await sleep(10);
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    const first = nudgeBox(card);
    focus(window, card, "ho_ten_chu_ho");
    await sleep(120);
    check("tối đa 1 callout mỗi phiên", nudgeBox(card) === first);
  }

  // 10. Đã bấm soát → thôi gợi ý chủ động
  {
    const { window, card, nudge } = setup();
    await sleep(10);
    nudge.validated();
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    check("đã soát rồi thì không gợi ý nữa", !nudgeBox(card));
  }

  // 11. Backend chết → form vẫn chạy, không ném
  {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {
      url: "https://vpcp.dichvucong.gov.vn/",
      runScripts: "outside-only",
    });
    const { window } = dom;
    let threw = null;
    window.chrome = {
      runtime: {
        lastError: { message: "backend chết" },
        sendMessage(msg, cb) {
          cb(undefined); // SW không trả gì
        },
      },
      storage: { local: { get: (k, cb) => cb({}), set() {} } },
    };
    window.onerror = (e) => (threw = e);
    try {
      for (const f of FILES) window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
      const G = window.GOVI;
      const def = G.forms["1.004194"];
      G.ui.injectStyles();
      const card = G.ui.buildForm(def);
      window.document.body.appendChild(card);
      G.insights.attach(card, def, G.telemetry.attach(card, "1.004194"));
      await sleep(60);
      focus(window, card, "quan_he_chu_ho");
      await sleep(120);
      check("backend chết: form vẫn dựng được", !!card.querySelector("form"));
      check("backend chết: không callout, không lỗi", !nudgeBox(card) && !threw);
    } catch (e) {
      check("backend chết: không ném", false, String(e));
    }
  }

  // 12. clearIssues KHÔNG xoá nudge
  {
    const { window, card, G } = setup();
    await sleep(10);
    focus(window, card, "quan_he_chu_ho");
    await sleep(120);
    G.ui.clearIssues(card);
    check("bấm soát không làm mất gợi ý đang đọc", !!nudgeBox(card));
  }

  const pass = results.filter((r) => r.ok).length;
  for (const r of results) {
    console.log(`${r.ok ? "✅" : "❌"} ${r.name}${r.extra ? " — " + r.extra : ""}`);
  }
  console.log(`\n${pass}/${results.length} đạt`);
  process.exit(pass === results.length ? 0 : 1);
}

main();
