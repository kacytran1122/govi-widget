/**
 * Kiểm chứng hai bất biến của việc vẽ cảnh báo lên form, bằng jsdom.
 *
 * Chạy từ THƯ MỤC GỐC monorepo (jsdom nằm ở devDependencies của workspace):
 *
 *     node apps/extension/tests/issue-source.test.mjs
 *
 * 1. PHÂN BIỆT NGUỒN. Cảnh báo do luật tất định nêu (có `code`) và cảnh báo do
 *    LLM nêu (không có `code`) KHÔNG được vẽ giống hệt nhau. "Số định danh phải
 *    có đúng 12 chữ số" là điều kiểm được; "trên giấy tờ ghi X" là AI đọc ảnh và
 *    có thể đọc nhầm. Trộn chung để người dân tự đoán cái nào tin được là điều
 *    một sản phẩm của nhà nước không được làm.
 *
 * 2. A11Y. Viền đỏ là tín hiệu THUẦN THỊ GIÁC. Người dùng trình đọc màn hình
 *    phải nghe được ô nào đang sai và sai vì sao, nếu không họ bấm nộp và gặp
 *    im lặng hoàn toàn. solution.md tự hứa phục vụ người khiếm thị — đây là chỗ
 *    lời hứa đó phải thành mã.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";

const EXT = new URL("../", import.meta.url).pathname;
const FILES = ["forms.js", "validate.js", "ui.js"];

let pass = 0;
let fail = 0;
const ok = (cond, label) => {
  if (cond) {
    pass++;
    console.log("✓", label);
  } else {
    fail++;
    console.error("✗", label);
  }
};

function setup() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://vpcp.dichvucong.gov.vn/",
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  const { window } = dom;
  // jsdom không cài scrollIntoView; renderIssues cuộn tới lỗi đầu tiên.
  window.Element.prototype.scrollIntoView = function () {};
  window.GOVI = {};
  for (const f of FILES) {
    window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
  }
  const G = window.GOVI;
  G.ui.injectStyles();

  // Thủ tục 1.004194 (đăng ký tạm trú) — thủ tục có dữ liệu đầy đủ nhất.
  const def = G.forms["1.004194"];
  const card = G.ui.buildForm(def);
  window.document.body.appendChild(card);
  return { window, G, card };
}

// ---------------------------------------------------------------- 1. nguồn

{
  const { G, card } = setup();

  G.ui.renderIssues(card, [
    // Luật tất định: có `code` ổn định.
    {
      fieldId: "so_dinh_danh",
      severity: "error",
      code: "cccd_length",
      message: "Số định danh phải có đúng 12 chữ số.",
    },
    // LLM nêu: không map được về luật nào nên `code` để trống.
    {
      fieldId: "ho_ten",
      severity: "warning",
      message: "Họ tên có vẻ không khớp với giấy tờ đính kèm.",
    },
  ]);

  const ruleRow = card
    .querySelector('[data-govi-field="so_dinh_danh"]')
    .closest(".gv-field")
    .querySelector(".gv-issue-row");
  const aiRow = card
    .querySelector('[data-govi-field="ho_ten"]')
    .closest(".gv-field")
    .querySelector(".gv-issue-row");

  ok(ruleRow && !ruleRow.querySelector(".gv-src-ai"), "luật tất định: KHÔNG gắn nhãn AI");
  ok(aiRow && aiRow.querySelector(".gv-src-ai"), "issue thiếu code: gắn nhãn AI");
  ok(
    aiRow.querySelector(".gv-src-ai").textContent.includes("AI"),
    "nhãn nói rõ đây là AI, không phải ký hiệu khó hiểu",
  );
}

// ---------------------------------------------------------------- 2. a11y

{
  const { G, card } = setup();

  G.ui.renderIssues(card, [
    {
      fieldId: "so_dinh_danh",
      severity: "error",
      code: "cccd_length",
      message: "Số định danh phải có đúng 12 chữ số.",
    },
  ]);

  const input = card.querySelector('[data-govi-field="so_dinh_danh"]');
  const describedBy = input.getAttribute("aria-describedby");

  ok(input.getAttribute("aria-invalid") === "true", "ô lỗi: aria-invalid=true");
  ok(!!describedBy, "ô lỗi: có aria-describedby");
  ok(
    !!card.querySelector(`#${describedBy}`),
    "aria-describedby trỏ tới phần tử CÓ THẬT trong DOM",
  );
  ok(
    card.querySelector(`#${describedBy}`).textContent.includes("12 chữ số"),
    "phần tử được trỏ tới chứa đúng nội dung lỗi",
  );

  const bar = card.querySelector(".gv-summary");
  ok(bar && bar.getAttribute("role") === "alert", "banner tổng: role=alert");
  ok(bar && bar.getAttribute("aria-live") === "assertive", "banner tổng: aria-live=assertive");

  // Soát lại và hết lỗi → dấu vết a11y phải được dọn, nếu không trình đọc màn
  // hình còn báo ô đang sai và trỏ tới một phần tử đã bị xoá khỏi DOM.
  G.ui.renderIssues(card, []);
  ok(!input.hasAttribute("aria-invalid"), "soát lại sạch: gỡ aria-invalid");
  ok(!input.hasAttribute("aria-describedby"), "soát lại sạch: gỡ aria-describedby");
}

console.log(`\n${pass}/${pass + fail} đạt`);
process.exit(fail ? 1 : 0);
