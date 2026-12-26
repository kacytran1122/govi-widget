/**
 * Kiểm state của tour giới thiệu (tour.js) bằng jsdom.
 *
 * Chạy từ THƯ MỤC GỐC monorepo:
 *
 *     node apps/extension/tests/tour.test.mjs
 *
 * Trọng tâm KHÔNG phải driver.js (thư viện ngoài, đã có test của nó) mà là 4
 * quyết định thiết kế riêng của Govi, cái nào hỏng cũng làm giám khảo xem tour
 * hai lần hoặc không xem được lần nào:
 *
 *   1. cờ lưu THEO BỀ MẶT, vào theo thứ tự nào cũng đúng;
 *   2. đánh dấu đã xem ngay khi tour hiện ra, KHÔNG treo vào hook `onDestroyed`
 *      của driver.js (ca 9 giải thích vì sao — đây là một lỗi thật đã xảy ra);
 *   3. hai bề mặt không tranh màn hình (radar.js khớp cả trang chi tiết);
 *   4. `gvDeferred` giữ được bước trỏ vào phần tử chưa render.
 *
 * Ca 1–8 dùng driver giả cho nhanh; ca 9 chạy đúng file trong `vendor/`.
 */
import { JSDOM } from "jsdom";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const EXT = fileURLToPath(new URL("../", import.meta.url));
const SRC = fs.readFileSync(EXT + "tour.js", "utf8");

const tick = () => new Promise((r) => setTimeout(r, 0));

function setup({ seen = {}, withDriver = true, html = "" } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/abc",
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  const { window } = dom;

  const stored = { goviTourSeen: { ...seen } };
  window.chrome = {
    storage: {
      local: {
        async get(key) {
          return key in stored ? { [key]: stored[key] } : {};
        },
        async set(obj) {
          Object.assign(stored, obj);
        },
      },
    },
  };

  const built = [];
  if (withDriver) {
    window.driver = {
      js: {
        driver(cfg) {
          const inst = {
            cfg,
            _on: false,
            drive() {
              inst._on = true;
              built.push(inst);
            },
            isActive: () => inst._on,
            refresh() {},
            moveNext() {},
            destroy() {
              inst._on = false;
              cfg.onDestroyed && cfg.onDestroyed();
            },
          };
          return inst;
        },
      },
    };
  }

  window.eval(SRC);
  return { window, tour: window.GOVI.tour, stored, built };
}

const steps = (sel = "#a") => [
  { element: sel, popover: { title: "T", description: "D" } },
];

// ── 1. Chạy lần đầu, đánh dấu ngay khi tour đã hiện ──────────────────────
{
  const { tour, stored, built } = setup({ html: '<div id="a"></div>' });

  assert.equal(await tour.start({ surface: "detail", steps: steps() }), true);
  assert.equal(built.length, 1, "phải dựng và chạy tour");
  await tick();
  // KHÔNG đợi `onDestroyed`: driver.js chỉ gọi hook đó khi đã có phần tử đang
  // được highlight, nên đóng sớm là mất cờ. Xem ghi chú trong tour.js.
  assert.deepEqual({ ...stored.goviTourSeen }, { detail: true }, "hiện ra là đánh dấu");
}

// ── 2. Đã xem thì không hiện lại ─────────────────────────────────────────
{
  const { tour, built } = setup({ seen: { detail: true }, html: '<div id="a"></div>' });
  assert.equal(await tour.start({ surface: "detail", steps: steps() }), false);
  assert.equal(built.length, 0);
}

// ── 3. Vào theo thứ tự nào cũng đúng, và câu "còn N tính năng" khớp ──────
{
  // Giám khảo mở thẳng trang kết quả tìm kiếm trước — bề mặt "search" phải chạy
  // được ngay, không chờ "detail". Đây chính là ca mà con trỏ tuyến tính hỏng.
  const { tour, stored, built } = setup({ html: '<div id="a"></div>' });
  assert.equal(await tour.start({ surface: "search", steps: steps() }), true);

  const desc = built[0].cfg.steps[0].popover.description;
  assert.match(desc, /Còn 2 tính năng nữa/);
  assert.match(desc, /kê khai/);
  assert.match(desc, /radar/i);
  assert.ok(!/tìm kiếm thông minh/.test(desc), "không tự nhắc chính bề mặt đang xem");

  await tick();
  assert.deepEqual({ ...stored.goviTourSeen }, { search: true });
}
{
  // Bề mặt cuối cùng thì không còn gì để nhắc.
  const { tour, built } = setup({
    seen: { detail: true, search: true },
    html: '<div id="a"></div>',
  });
  await tour.start({ surface: "radar", steps: steps() });
  assert.ok(
    !/Còn \d+ tính năng/.test(built[0].cfg.steps[0].popover.description),
    "hết bề mặt thì bỏ câu đuôi",
  );
}

// ── 4. Hai bề mặt không tranh màn hình ───────────────────────────────────
{
  // radar.js khớp MỌI trang cổng nên trên trang chi tiết nó chạy cùng content.js.
  const { tour, stored, built } = setup({ html: '<div id="a"></div><div id="b"></div>' });

  assert.equal(await tour.start({ surface: "detail", steps: steps("#a") }), true);
  assert.equal(await tour.start({ surface: "radar", steps: steps("#b") }), false);
  assert.equal(built.length, 1, "chỉ một tour chiếm màn hình");
  await tick();
  assert.ok(!stored.goviTourSeen.radar, "bề mặt rút lui KHÔNG bị coi là đã xem");

  // Tour trước đóng → bề mặt kia được lượt (lần vào trang sau).
  built[0].destroy();
  await tick();
  assert.equal(await tour.start({ surface: "radar", steps: steps("#b") }), true);
  assert.equal(built.length, 2);
}

// ── 5. Phần tử đầu chưa có → bỏ lượt, không đánh dấu ─────────────────────
{
  const { tour, stored, built } = setup({ html: "" });
  assert.equal(await tour.start({ surface: "detail", steps: steps("#khong-co") }), false);
  assert.equal(built.length, 0);
  assert.deepEqual({ ...stored.goviTourSeen }, {}, "chưa xem được thì lần sau phải hiện lại");

  // Và cờ `active` phải đã nhả — nếu không bề mặt sau bị khoá vĩnh viễn.
  const { tour: t2, built: b2 } = setup({ html: '<div id="a"></div>' });
  await t2.start({ surface: "detail", steps: steps("#khong-co") });
  assert.equal(await t2.start({ surface: "radar", steps: steps("#a") }), true);
  assert.equal(b2.length, 1);
}

// ── 6. gvDeferred giữ được bước trỏ vào phần tử chưa render ──────────────
{
  // `#gv-form` chỉ tồn tại sau khi bước 1 bấm nút mở form. Không có cờ này thì
  // bước 2 bị lọc mất ngay lúc dựng và tour cụt còn đúng một bước.
  const { tour, built } = setup({ html: '<div id="gv-launch"></div>' });
  await tour.start({
    surface: "detail",
    steps: [
      { element: "#gv-launch", popover: { title: "1", description: "" } },
      { element: "#gv-form", gvDeferred: true, popover: { title: "2", description: "" } },
      { element: "#chua-co", popover: { title: "3", description: "" } },
    ],
  });
  const kept = built[0].cfg.steps.map((s) => s.element);
  assert.deepEqual(kept, ["#gv-launch", "#gv-form"], "giữ bước deferred, bỏ bước lạc");
}

// ── 7. Không có driver.js (vendor lỗi) → im lặng, không phá trang ────────
{
  const { tour, stored } = setup({ withDriver: false, html: '<div id="a"></div>' });
  assert.equal(await tour.start({ surface: "detail", steps: steps() }), false);
  assert.deepEqual({ ...stored.goviTourSeen }, {});
}

// ── 8. reset() cho demo lại ──────────────────────────────────────────────
{
  const { tour, stored } = setup({ seen: { detail: true, search: true } });
  assert.equal(tour.progress(await tour.readSeen()).done, 2);
  await tour.reset();
  // Object literal do tour.js tạo nên nằm ở realm của jsdom — deepEqual strict so
  // cả prototype nên sẽ trượt dù rỗng thật. So bằng số khoá.
  const after = await tour.readSeen();
  assert.equal(Object.keys(after).length, 0);
  assert.equal(tour.progress(after).done, 0);
  assert.equal(tour.progress(after).total, 3);
  assert.equal(Object.keys(stored.goviTourSeen).length, 0);
}

// ── 9. Chạy với driver.js THẬT ───────────────────────────────────────────
{
  // Bảy ca trên dùng driver giả, và driver giả từng nói dối: nó gọi `onDestroyed`
  // vô điều kiện, còn bản thật chỉ gọi khi đã có phần tử đang highlight. Vì tin
  // bản giả nên cờ "đã xem" từng không bao giờ được ghi khi người dùng đóng tour
  // sớm. Ca này chạy đúng file trong vendor/ để chốt lại hợp đồng thật.
  const dom = new JSDOM(
    '<!doctype html><html><body><button id="gv-launch">Kê khai</button></body></html>',
    { url: "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/abc", pretendToBeVisual: true, runScripts: "outside-only" },
  );
  const { window } = dom;
  const stored = {};
  window.chrome = { storage: { local: {
    async get(k) { return k in stored ? { [k]: stored[k] } : {}; },
    async set(o) { Object.assign(stored, o); },
  } } };
  window.eval(fs.readFileSync(EXT + "vendor/driver.js", "utf8"));
  window.eval(SRC);

  assert.equal(typeof window.driver?.js?.driver, "function", "vendor/driver.js phải lộ factory");

  let nextClicked = false;
  const ok = await window.GOVI.tour.start({
    surface: "detail",
    steps: [
      { element: "#gv-launch", popover: {
        title: "Đây là Govi", description: "Mô tả",
        nextBtnText: "Xem thử", showButtons: ["next", "close"],
        // Chữ ký hook của driver.js: (element, step, { config, state, driver })
        onNextClick: (_e, _s, { driver }) => {
          nextClicked = ["moveNext", "destroy", "refresh", "isActive"].every(
            (m) => typeof driver[m] === "function",
          );
        },
      } },
      { element: "#gv-form", gvDeferred: true, popover: { title: "2", description: "" } },
    ],
  });
  assert.equal(ok, true);
  await tick();
  // `stored.goviTourSeen` do tour.js tạo nên ở realm jsdom → deepEqual strict so cả
  // prototype và sẽ trượt dù nội dung đúng. So bằng nội dung.
  assert.deepEqual({ ...stored.goviTourSeen }, { detail: true }, "cờ ghi ngay, không đợi hook đóng");

  const pop = window.document.querySelector(".driver-popover");
  assert.ok(pop, "popover phải render");
  assert.ok(pop.classList.contains("gv-tour"), "phải mang class style của Govi");
  assert.equal(pop.querySelector(".driver-popover-title").textContent, "Đây là Govi");
  assert.equal(pop.querySelector(".driver-popover-next-btn").textContent, "Xem thử");
  assert.ok(window.document.getElementById("gv-tour-style"), "style Govi phải được chèn");

  pop.querySelector(".driver-popover-next-btn").click();
  await tick();
  assert.equal(nextClicked, true, "onNextClick nhận đúng bộ điều khiển driver");

  window.close();
}

console.log("tour.test.mjs — OK");
