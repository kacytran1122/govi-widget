/**
 * Catalog phải khớp forms.js — chạy sau khi sửa forms:
 *   node scripts/sync-forms-catalog.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(fileURLToPath(new URL("../../..", import.meta.url)));
const FORMS_JS = path.join(ROOT, "apps/extension/forms.js");
const CATALOG = path.join(ROOT, "packages/shared/src/forms-catalog.json");

function loadFormsCount() {
  const code = fs.readFileSync(FORMS_JS, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  return Object.keys(sandbox.window.GOVI.forms).length;
}

const live = loadFormsCount();
const saved = JSON.parse(fs.readFileSync(CATALOG, "utf8"));

const results = [];
const check = (name, ok, extra = "") => results.push({ name, ok, extra });

check("catalog tồn tại", saved.count > 0);
check("count khớp forms.js", saved.count === live, `catalog=${saved.count} live=${live}`);
check(
  "mỗi entry có fieldIds + uploadIds",
  saved.procedures.every((p) => Array.isArray(p.fieldIds) && Array.isArray(p.uploadIds)),
);

const hkd = saved.procedures.find((p) => p.id === "1.001612");
check(
  "HKD 1.001612 có requiredWhen upload",
  hkd?.requiredWhenUploads?.some((u) => u.id === "file_uy_quyen_ho_gia_dinh"),
);

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok || !r.extra ? "" : ` → ${r.extra}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} đạt`);
process.exit(failed.length ? 1 : 0);
