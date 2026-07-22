/**
 * Thẻ Radar dẫn đi đâu — `radar.js:procedureUrl` + nút trên thẻ.
 *
 * Chạy từ THƯ MỤC GỐC monorepo:
 *
 *     node apps/extension/tests/radar-link.test.mjs
 *
 * Bối cảnh: trước đây backend nhét sẵn URL đầy đủ vào từng tín hiệu, và 9/9 luật
 * hardcode đều trỏ `https://dichvucong.gov.vn` TRẦN — đúng tên miền nhưng là
 * trang chủ, bấm vào rồi tự đi tìm thủ tục. Nay backend chỉ gửi `maThuTuc`, còn
 * extension ghép đường dẫn, vì chỉ nó mới biết người dân đang mở giao diện cổng
 * nào. Bộ này chốt hợp đồng đó.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const EXT = fileURLToPath(new URL("../", import.meta.url));

function setup() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/abc",
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  const { window } = dom;
  window.chrome = {
    runtime: { sendMessage(_m, cb) { cb && cb({ ok: false, error: "offline" }); }, lastError: null },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  };
  window.eval(fs.readFileSync(EXT + "radar.js", "utf8"));
  return { window, radar: window.GOVI.radar };
}

const { window, radar } = setup();
const { procedureUrl } = radar;

// ── Ghép từ mã ──────────────────────────────────────────────────────────
{
  const url = procedureUrl({ maThuTuc: "1.002755", label: "Gia hạn tạm trú" });
  assert.ok(url.startsWith("https://dichvucong.gov.vn/"), `phải trỏ cổng chính: ${url}`);
  assert.ok(url.includes("ma_thu_tuc=1.002755"), `phải mang mã: ${url}`);
  // Cổng cũ vpcp là địa chỉ dùng để DEV test, không được lọt vào tay người dùng.
  assert.ok(!url.includes("vpcp."), `không được trỏ vpcp: ${url}`);
}

// ── Mã thắng url: backend cũ còn gửi kèm url thì vẫn phải ưu tiên mã ────
{
  // Đây là ca thật: bản ghi chính sách trong DB đang mang sẵn một URL vpcp.
  // Có mã thì phải bỏ qua URL đó, nếu không người dân vẫn bị đá sang vpcp.
  const url = procedureUrl({
    maThuTuc: "1.004194",
    label: "Đăng ký tạm trú",
    url: "https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194",
  });
  assert.ok(!url.includes("vpcp."), `mã phải thắng url cũ: ${url}`);
  assert.ok(url.includes("ma_thu_tuc=1.004194"));
}

// ── Không mã: dùng url thô (chính sách trỏ ngoài phạm vi 135 form) ──────
{
  const url = procedureUrl({ label: "Nộp hồ sơ", url: "https://x.gov.vn/abc" });
  assert.equal(url, "https://x.gov.vn/abc");
}

// ── Không có gì: KHÔNG dựng link ────────────────────────────────────────
{
  assert.equal(procedureUrl(null), "");
  assert.equal(procedureUrl(undefined), "");
  assert.equal(procedureUrl({ label: "Chỉ có nhãn" }), "");
  assert.equal(procedureUrl({ maThuTuc: "   ", url: "  " }), "", "chuỗi trắng không tính");
}

// ── Mã lạ phải được escape, không nối thô vào query ─────────────────────
{
  const url = procedureUrl({ maThuTuc: "1.00 4&x=1", label: "x" });
  assert.ok(!url.includes("&x=1"), `phải escape, không cho chèn thêm tham số: ${url}`);
}

// ── Thẻ KHÔNG có procedure thì không được vẽ nút ────────────────────────
{
  const sig = {
    slug: "su_kien:chua_co_the_can_cuoc",
    kind: "su_kien_doi",
    urgency: "thong_tin",
    title: "Bạn đã đủ tuổi làm thẻ căn cước",
    detail: "Làm thủ tục cấp thẻ căn cước.",
    why: ["bạn 22 tuổi và hồ sơ chưa ghi nhận thẻ căn cước"],
    procedure: null, // chưa có form khớp -> backend cố ý để trống
  };
  const panel = radar.renderPanel([sig], 1);
  const labels = [...panel.querySelectorAll(".gvr-btn")].map((b) => b.textContent);
  assert.equal(labels.length, 0, `không có mã thì không được hứa nút: ${labels}`);
  // Nhưng vẫn phải còn "Bỏ qua" — thẻ không nút không có nghĩa là thẻ chết.
  assert.ok(panel.querySelector(".gvr-skip"), "vẫn phải có nút Bỏ qua");
}

// ── Thẻ CÓ mã thì vẽ nút, và nút mang neo #govi-radar ──────────────────
{
  const sig = {
    slug: "han:the_tam_tru:2026-09-10",
    kind: "han_giay_to",
    urgency: "khan",
    title: "Thẻ tạm trú của bạn sắp hết hạn",
    detail: "Làm thủ tục gia hạn thẻ tạm trú.",
    why: ["Thẻ tạm trú hết hạn ngày 10/09/2026"],
    procedure: { maThuTuc: "1.002755", label: "Làm thủ tục gia hạn thẻ tạm trú." },
  };
  const panel = radar.renderPanel([sig], 1);
  const btn = panel.querySelector(".gvr-btn");
  assert.ok(btn, "có mã thì phải có nút");

  let opened = "";
  window.open = (u) => { opened = u; };
  btn.click();
  assert.ok(opened.includes("ma_thu_tuc=1.002755"), opened);
  assert.ok(!opened.includes("vpcp."), `không được sang vpcp: ${opened}`);
  // content.js đọc neo này để tự mở form kê khai khi trang đích tải xong.
  assert.ok(
    opened.includes("#govi-radar=han%3Athe_tam_tru%3A2026-09-10"),
    `thiếu/sai neo mở form: ${opened}`,
  );
}

window.close();
console.log("radar-link.test.mjs — OK");
