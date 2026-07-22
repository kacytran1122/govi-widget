#!/usr/bin/env node
/**
 * Sinh legal-basis.generated.js — một căn cứ pháp lý baseline cho mọi thủ tục trong forms.js.
 *
 * Chạy từ govi-widget/:
 *   node scripts/sync-legal-basis.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(fileURLToPath(new URL(".", import.meta.url)), "..");
const FORMS_JS = path.join(ROOT, "apps/extension/forms.js");
const OUT = path.join(ROOT, "apps/extension/legal-basis.generated.js");

const code = fs.readFileSync(FORMS_JS, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox);
const forms = sandbox.window.GOVI?.forms;
if (!forms) {
  console.error("Không đọc được window.GOVI.forms từ forms.js");
  process.exit(1);
}

function portalUrl(ma) {
  return `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${ma}`;
}

const entries = Object.entries(forms)
  .map(([, def]) => {
    const code = def.code || "";
    const procedure = def.procedure || "";
    return [
      code,
      [
        {
          text: `${procedure} (mã ${code}) — Cổng Dịch vụ công quốc gia`,
          url: portalUrl(code),
        },
      ],
    ];
  })
  .filter(([code]) => code)
  .sort(([a], [b]) => a.localeCompare(b));

const body = entries
  .map(([code, basis]) => `  ${JSON.stringify(code)}: ${JSON.stringify(basis, null, 2).replace(/\n/g, "\n  ")},`)
  .join("\n");

const out = `/** AUTO-GENERATED — chạy \`pnpm sync:legal-basis\` sau khi sửa forms.js */
(() => {
  const G = (window.GOVI = window.GOVI || {});
  G.legalBasisByCode = {
${body}
  };
})();
`;

fs.writeFileSync(OUT, out, "utf8");
console.log(`Đã ghi ${entries.length} căn cứ baseline → ${path.relative(ROOT, OUT)}`);
