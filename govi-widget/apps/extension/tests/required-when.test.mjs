/**
 * Kiểm chứng requiredWhen trên upload — checklist thích ứng theo lựa chọn select.
 *
 *     node apps/extension/tests/required-when.test.mjs
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXT = fileURLToPath(new URL("../", import.meta.url));
const PROC = "1.001612";

function load() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://dichvucong.gov.vn/",
    runScripts: "outside-only",
  });
  const { window } = dom;
  for (const f of ["forms.js", "legal-basis.generated.js", "citations.js", "validate.js", "ui.js"]) {
    window.eval(fs.readFileSync(path.join(EXT, f), "utf8"));
  }
  return { window, G: window.GOVI };
}

function readValues(card) {
  const v = {};
  card.querySelectorAll("[data-govi-field]").forEach((el) => {
    if (el.type === "file") return;
    v[el.getAttribute("data-govi-field")] = (el.value || "").trim();
  });
  return v;
}

const results = [];
const check = (name, cond, extra = "") => results.push({ name, ok: !!cond, extra });

function main() {
  const { window, G } = load();
  const def = G.forms[PROC];
  G.ui.injectStyles();
  const card = G.ui.buildForm(def);
  window.document.body.appendChild(card);

  const uyQuyenRow = () => card.querySelector('[data-up="file_uy_quyen_ho_gia_dinh"]');
  const loaiSel = card.querySelector('[data-govi-field="loai_hinh_thanh_lap"]');

  G.ui.syncUploads(card, def, readValues(card));
  check("mặc định: ẩn giấy ủy quyền hộ gia đình", uyQuyenRow()?.hidden === true);

  loaiSel.value = "Các thành viên hộ gia đình đăng ký thành lập";
  loaiSel.dispatchEvent(new window.Event("change", { bubbles: true }));
  const values = readValues(card);
  G.ui.syncUploads(card, def, values);
  check("chọn hộ gia đình → hiện upload", uyQuyenRow()?.hidden === false);
  check("chọn hộ gia đình → upload bắt buộc", G.validate.isUploadRequired(def.uploads[1], values));

  const issues = G.validate.uploads(card, def, values);
  check("thiếu file → báo lỗi upload", issues.some((i) => i.fieldId === "file_uy_quyen_ho_gia_dinh"));

  loaiSel.value = "Cá nhân đăng ký thành lập";
  G.ui.syncUploads(card, def, readValues(card));
  check("chọn cá nhân → ẩn lại", uyQuyenRow()?.hidden === true);
  check(
    "chọn cá nhân → không bắt buộc",
    !G.validate.isUploadRequired(def.uploads[1], readValues(card)),
  );

  const failed = results.filter((r) => !r.ok);
  for (const r of results) {
    console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok || !r.extra ? "" : `\n    → ${r.extra}`}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} đạt`);
  process.exit(failed.length ? 1 : 0);
}

main();
