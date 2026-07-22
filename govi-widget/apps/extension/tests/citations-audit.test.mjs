/**
 * Citation pháp lý — mọi form có legalBasis; form demo có trích dẫn chi tiết.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(fileURLToPath(new URL("../../..", import.meta.url)));
const EXT = path.join(ROOT, "apps/extension");

function loadExtension(window) {
  for (const file of [
    "forms.js",
    "legal-basis.generated.js",
    "citations.js",
    "validate.js",
    "ui.js",
  ]) {
    window.eval(fs.readFileSync(path.join(EXT, file), "utf8"));
  }
  return window.GOVI;
}

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
  url: "https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194",
  pretendToBeVisual: true,
  runScripts: "outside-only",
});
const { window } = dom;
window.chrome = { runtime: { getURL: (p) => p } };
window.Element.prototype.scrollIntoView = function () {};
const G = loadExtension(window);
const forms = G.forms;
const results = [];
const check = (name, ok, extra = "") => results.push({ name, ok, extra });

check("citations module", !!G.citations?.resolveLegalBasis);
check("legalBasisByCode sinh đủ", Object.keys(G.legalBasisByCode || {}).length === Object.keys(forms).length);

check("mọi form có legalBasis", Object.entries(forms).every(([, def]) => G.citations.resolveLegalBasis(def).length >= 1));

const demoIds = ["1.004194", "1.001612", "2.001646"];
for (const id of demoIds) {
  const def = forms[id];
  check(`${id} explicit legalBasis`, Boolean(def.legalBasis?.length));
  const fields = (def.sections || []).flatMap((s) => s.fields || []);
  const uploads = def.uploads || [];
  const citeCount =
    fields.filter((f) => f.citation?.text).length + uploads.filter((u) => u.citation?.text).length;
  check(`${id} ≥3 field/upload citations`, citeCount >= 3, `count=${citeCount}`);
}

const tamTru = forms["1.004194"];
const issues = G.validate.local(tamTru, {});
const cccdIssue = issues.find((i) => i.fieldId === "so_dinh_danh" && i.code === "required_missing");
check(
  "validate gắn citation vào issue",
  Boolean(cccdIssue?.citation?.text?.includes("Luật Cư trú")),
);

const card = G.ui.buildForm(tamTru);
window.document.body.appendChild(card);
check("UI hiện khối căn cứ pháp lý", !!card.querySelector(".gv-legal-basis"));
check(
  "UI hiện cite dưới ô field",
  !!card.querySelector('[data-govi-field="so_dinh_danh"]')?.closest(".gv-field")?.querySelector(".gv-cite"),
);
check(
  "UI hiện cite trên field issue",
  (() => {
    G.ui.renderIssues(card, issues);
    return !!card.querySelector(".gv-field.-err .gv-cite");
  })(),
);

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok || !r.extra ? "" : ` → ${r.extra}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} đạt`);
process.exit(failed.length ? 1 : 0);
