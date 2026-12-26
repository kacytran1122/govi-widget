#!/usr/bin/env node
/**
 * Trích catalog từ apps/extension/forms.js → packages/shared/src/forms-catalog.json
 *
 * Chạy từ thư mục govi-widget/:
 *   node scripts/sync-forms-catalog.mjs
 *
 * CI/test so sánh số lượng — tránh drift im lặng giữa extension và shared.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(fileURLToPath(new URL(".", import.meta.url)), "..");
const FORMS_JS = path.join(ROOT, "apps/extension/forms.js");
const OUT = path.join(ROOT, "packages/shared/src/forms-catalog.json");

const code = fs.readFileSync(FORMS_JS, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox);
const forms = sandbox.window.GOVI?.forms;
if (!forms) {
  console.error("Không đọc được window.GOVI.forms từ forms.js");
  process.exit(1);
}

const procedures = Object.entries(forms)
  .map(([id, def]) => {
    const fields = (def.sections || []).flatMap((s) => s.fields || []);
    const uploads = def.uploads || [];
    const fieldCitationCount = fields.filter((f) => f.citation?.text).length;
    const uploadCitationCount = uploads.filter((u) => u.citation?.text).length;
    return {
      id,
      code: def.code || id,
      procedure: def.procedure || "",
      explicitLegalBasis: Boolean(def.legalBasis?.length),
      fieldCitationCount,
      uploadCitationCount,
      fieldIds: fields.map((f) => f.id),
      uploadIds: uploads.map((u) => u.id),
      requiredWhenUploads: uploads.filter((u) => u.requiredWhen).map((u) => ({
        id: u.id,
        requiredWhen: u.requiredWhen,
      })),
    };
  })
  .sort((a, b) => a.id.localeCompare(b.id));

const catalog = {
  generatedAt: new Date().toISOString().slice(0, 10),
  count: procedures.length,
  procedures,
};

fs.writeFileSync(OUT, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
console.log(`Đã ghi ${catalog.count} thủ tục → ${path.relative(ROOT, OUT)}`);
