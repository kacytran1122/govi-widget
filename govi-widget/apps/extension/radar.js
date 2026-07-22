/**
 * Govi Radar — "luật đi tìm người".
 *
 * Nhắc "Việc của bạn" ngay trên Cổng Dịch vụ công: giấy tờ sắp hết hạn, mốc đời
 * người, và chính sách mới mà người dân có thể thuộc diện thụ hưởng.
 *
 * CÁCH HIỆN: một CHUÔNG nổi ở góc màn hình, có huy hiệu đếm số việc. Bấm mới bung
 * panel. Trước đây khối này chèn thẳng vào đầu <main> — nó đẩy nội dung cổng
 * xuống và tự nhận lấy chỗ đẹp nhất của trang trong khi người dân đang tìm việc
 * khác. Chuông thì chờ được: nó thông báo có việc, còn đọc lúc nào là quyền người
 * dân. Cũng nhờ vậy panel không phải chen vào layout của cổng nên không vỡ giao
 * diện ở hai cổng cũ/mới.
 *
 * ĐIỀU QUAN TRỌNG NHẤT VỀ KIẾN TRÚC: việc đối chiếu chạy Ở SERVER, và server chỉ
 * trả về THẺ — câu chữ đã chưng cất. Extension không bao giờ cầm hồ sơ công dân,
 * không bao giờ cầm điều kiện thụ hưởng. Xem docs/policy-radar-spec.md §7.1.
 *
 * Trang cổng là SPA nên dùng MutationObserver + poll như content.js, chờ nội
 * dung render xong rồi mới chèn.
 */
(() => {
  const G = (window.GOVI = window.GOVI || {});
  if (G.radar) return;

  const A = "#ce7a58"; // accent, trùng màu primary của cổng mới
  const AD = "#b25f3d"; // accent đậm — dùng cho gradient/hover, khớp ui.js
  // Panel cuộn được nên chứa thoải mái hơn hồi còn chèn vào trang; vẫn cắt để
  // người dân không mở ra gặp một danh sách dài không biết bắt đầu từ đâu.
  const MAX_CARDS = 5;
  const DISMISS_KEY = "govi.radar.dismissed";
  const Z = 2147483000; // trên mọi thứ của cổng, dưới trần z-index

  // Bậc khẩn cấp -> nhãn + màu. Thứ tự đã do server xếp, đây chỉ là cách vẽ.
  const URGENCY = {
    qua_han: { label: "Đã quá hạn", bg: "#fdecea", fg: "#b3261e" },
    gap: { label: "Rất gấp", bg: "#fdecea", fg: "#b3261e" },
    khan: { label: "Sắp đến hạn", bg: "#fff4e5", fg: "#a15c07" },
    som: { label: "Nên làm sớm", bg: "#fff8f4", fg: "#8a4b2f" },
    thong_tin: { label: "Quyền lợi", bg: "#eaf5ee", fg: "#1e7c46" },
  };

  // Icon nội tuyến, nét mảnh, ăn currentColor — cùng ngôn ngữ với ui.js.
  // Emoji trông lạc lõng trên cổng nhà nước: mỗi hệ điều hành vẽ một kiểu, và
  // màu của chúng không chịu theo bậc khẩn cấp của thẻ.
  const SVG = (d) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    d +
    "</svg>";

  const KIND_ICON = {
    // đồng hồ — hạn giấy tờ
    han_giay_to: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>'),
    // cột mốc — sự kiện đời người
    su_kien_doi: SVG('<path d="M5 21V4"/><path d="M5 4h11l-2.2 3.2L16 10.5H5"/>'),
    // huy hiệu — quyền lợi
    quyen_loi: SVG(
      '<path d="M12 3l2.6 1.9 3.2-.1.9 3 2.6 1.8-1.1 3 1.1 3-2.6 1.8-.9 3-3.2-.1L12 21l-2.6-1.9-3.2.1-.9-3L2.7 14.4l1.1-3-1.1-3 2.6-1.8.9-3 3.2.1z"/>' +
        '<path d="M9.3 12.2l1.9 1.9 3.5-3.6"/>',
    ),
  };
  const KIND_ICON_FALLBACK = SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 8v4.5M12 16h.01"/>');

  // Ngôn ngữ thị giác lấy nguyên của .gv-card trong ui.js (gradient đầu thẻ
  // #fbf4f0→#f7ece5, tiêu đề #8a4b30, nút gradient accent, bo 10–14px) để form
  // kê khai và panel nhắc việc trông như hai phần của cùng một sản phẩm.
  const STYLES = `
@keyframes gvr-in{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
@keyframes gvr-ring{0%,86%,100%{transform:rotate(0)}88%{transform:rotate(13deg)}
  91%{transform:rotate(-11deg)}94%{transform:rotate(7deg)}97%{transform:rotate(-4deg)}}
@keyframes gvr-pop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}

#gv-radar-bell{position:fixed;right:24px;bottom:24px;z-index:${Z};width:56px;height:56px;
  border-radius:50%;border:0;padding:0;cursor:pointer;color:#fff;
  background:linear-gradient(135deg,${A},${AD});
  box-shadow:0 6px 20px rgba(178,95,61,.38),0 2px 6px rgba(60,40,30,.14);
  display:flex;align-items:center;justify-content:center;font-family:inherit;
  transition:transform .14s ease,box-shadow .14s ease}
#gv-radar-bell:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(178,95,61,.44)}
#gv-radar-bell:active{transform:translateY(0)}
#gv-radar-bell:focus-visible{outline:3px solid rgba(206,122,88,.45);outline-offset:3px}
#gv-radar-bell svg{width:25px;height:25px;animation:gvr-ring 7s ease-in-out infinite;
  transform-origin:50% 16%}
#gv-radar-bell[aria-expanded="true"] svg{animation:none}
/* Huy hiệu đếm số.
   Căn giữa bằng FLEX + line-height:1, KHÔNG bằng \`line-height\` bằng chiều cao:
   với box-sizing:border-box thì line-height phải khớp CONTENT box (22 - 2*2 = 18px),
   đặt bằng 22px là line box tràn ra và đẩy chữ số xuống dưới tâm ~2.5px.
   Bề ngang khoá cứng 22px chứ không min-width + padding: đếm tối đa là MAX_CARDS
   (5) nên luôn một chữ số, mà min-width 22 + padding 12 + border cho ra ~24px —
   rộng hơn chiều cao, thành ô van thay vì tròn.
   Border 2px chẵn, không 2.5px: viền lẻ nửa pixel làm mép răng cưa lệch một bên. */
#gv-radar-bell .gvr-badge{position:absolute;top:-2px;right:-2px;
  box-sizing:border-box;width:22px;height:22px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;
  background:#d4553f;color:#fff;font:700 11.5px/1 inherit;
  font-variant-numeric:tabular-nums;border:2px solid #fff;
  box-shadow:0 2px 6px rgba(212,85,63,.4);animation:gvr-pop .22s ease-out}
#gv-radar-bell .gvr-badge[hidden]{display:none}

#gv-radar{position:fixed;right:24px;bottom:92px;z-index:${Z};box-sizing:border-box;
  width:min(400px,calc(100vw - 32px));max-height:min(74vh,640px);
  display:flex;flex-direction:column;overflow:hidden;
  background:#fff;border:1px solid #ece3dd;border-radius:14px;
  box-shadow:0 18px 48px rgba(60,40,30,.18),0 3px 10px rgba(60,40,30,.08);
  font-family:inherit;color:#2b3138;animation:gvr-in .18s ease-out;
  -webkit-font-smoothing:antialiased}
#gv-radar[hidden]{display:none}
#gv-radar *{box-sizing:border-box}

/* Đầu panel bám trên, chân panel bám dưới, chỉ ruột cuộn — cuộn tới thẻ thứ tư
   mà mất luôn tiêu đề thì người dân không còn biết mình đang xem cái gì. */
#gv-radar .gvr-head{position:relative;flex:0 0 auto;padding:17px 20px 15px;
  background:linear-gradient(135deg,#fbf4f0,#f7ece5);border-bottom:1px solid #f0e4dc}
#gv-radar .gvr-title{display:block;margin:0;font:700 17px/1.3 inherit;color:#8a4b30;
  padding-right:34px}
#gv-radar .gvr-sub{display:block;margin-top:5px;font-size:13px;line-height:1.5;color:#7d6b61;
  padding-right:34px}
#gv-radar .gvr-close{position:absolute;top:13px;right:13px;width:30px;height:30px;border:0;
  border-radius:8px;background:rgba(138,75,48,.08);color:#8a4b30;font-size:19px;line-height:1;
  cursor:pointer;display:grid;place-items:center;transition:background .12s;font-family:inherit}
#gv-radar .gvr-close:hover{background:rgba(138,75,48,.16)}

#gv-radar .gvr-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;
  padding:14px 16px;background:#fdfbfa;
  display:flex;flex-direction:column;gap:11px}
#gv-radar .gvr-body::-webkit-scrollbar{width:9px}
#gv-radar .gvr-body::-webkit-scrollbar-thumb{background:#e2d5cc;border-radius:9px;
  border:3px solid #fdfbfa}
#gv-radar .gvr-body::-webkit-scrollbar-thumb:hover{background:#d3c0b3}

#gv-radar .gvr-card{position:relative;border:1px solid #ece3dd;border-radius:12px;background:#fff;
  padding:14px 15px 13px;box-shadow:0 1px 3px rgba(60,40,30,.05);
  transition:box-shadow .14s ease,border-color .14s ease}
#gv-radar .gvr-card:hover{box-shadow:0 6px 18px rgba(60,40,30,.09);border-color:#e2d5cc}
/* Vệt màu bậc khẩn cấp: đọc được mức gấp trước cả khi đọc chữ. */
#gv-radar .gvr-card::before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:3px;
  border-radius:0 3px 3px 0;background:var(--u,${A})}

#gv-radar .gvr-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px}
#gv-radar .gvr-chip{display:inline-flex;align-items:center;gap:5px;
  font:700 11px/1 inherit;letter-spacing:.3px;text-transform:uppercase;
  padding:5px 10px;border-radius:999px}
#gv-radar .gvr-chip::before{content:"";width:5px;height:5px;border-radius:50%;
  background:currentColor;opacity:.75}
#gv-radar .gvr-when{font:600 12px/1 inherit;color:#7d6b61;margin-left:auto;white-space:nowrap}
#gv-radar .gvr-when.-urgent{color:#b3261e}

#gv-radar .gvr-name{display:flex;align-items:flex-start;gap:9px;
  font:700 15px/1.45 inherit;color:#2b3138;margin:0}
#gv-radar .gvr-name .gvr-ico{flex:0 0 auto;display:grid;place-items:center;
  width:26px;height:26px;border-radius:8px;background:#fbf4f0;color:var(--u,${A})}
#gv-radar .gvr-name .gvr-ico svg{width:15px;height:15px}

#gv-radar .gvr-why{margin:9px 0 0;padding:10px 12px;background:#fbf7f5;border-radius:9px;
  border:1px solid #f2e9e3}
#gv-radar .gvr-why-label{font:600 11px/1 inherit;letter-spacing:.4px;text-transform:uppercase;
  color:#9a8578;margin-bottom:7px}
#gv-radar .gvr-why ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}
#gv-radar .gvr-why li{position:relative;padding-left:14px;font-size:12.5px;line-height:1.55;
  color:#5f5149}
#gv-radar .gvr-why li::before{content:"";position:absolute;left:3px;top:7px;width:4px;height:4px;
  border-radius:50%;background:${A};opacity:.6}

#gv-radar .gvr-detail{font-size:13px;color:#5a6069;line-height:1.6;margin:9px 0 0}
#gv-radar .gvr-cite{font-size:12px;line-height:1.5;color:#8f857e;margin-top:8px}
#gv-radar .gvr-cite a{color:${AD};text-decoration:none;border-bottom:1px solid rgba(178,95,61,.35)}
#gv-radar .gvr-cite a:hover{border-bottom-color:${AD}}
#gv-radar .gvr-note{font-size:11.5px;line-height:1.5;color:#8f857e;font-style:italic;margin-top:7px}

#gv-radar .gvr-actions{display:flex;gap:6px;align-items:center;margin-top:13px;
  padding-top:12px;border-top:1px solid #f3ece7;flex-wrap:wrap}
#gv-radar .gvr-btn{display:inline-flex;align-items:center;gap:7px;border:0;border-radius:9px;
  padding:9px 16px;cursor:pointer;font:600 13.5px/1 inherit;color:#fff;font-family:inherit;
  background:linear-gradient(135deg,${A},${AD});
  box-shadow:0 3px 10px rgba(178,95,61,.26);transition:transform .12s ease,box-shadow .12s ease}
#gv-radar .gvr-btn:hover{transform:translateY(-1px);box-shadow:0 6px 15px rgba(178,95,61,.32)}
#gv-radar .gvr-btn:active{transform:translateY(0)}
#gv-radar .gvr-btn svg{width:15px;height:15px;flex:0 0 auto}
#gv-radar .gvr-skip{margin-left:auto;background:none;border:0;border-radius:8px;padding:8px 10px;
  color:#8f857e;font:500 12.5px/1 inherit;font-family:inherit;cursor:pointer;
  transition:background .12s,color .12s}
#gv-radar .gvr-skip:hover{background:#f5efeb;color:#5f5149}

#gv-radar .gvr-more{font-size:12.5px;color:#8f857e;text-align:center;padding:2px 0 4px}
#gv-radar .gvr-empty{font-size:13px;color:#7d6b61;line-height:1.65;text-align:center;padding:26px 14px}
#gv-radar .gvr-empty b{display:block;font-size:14px;color:#2b3138;margin-bottom:5px}

#gv-radar .gvr-foot{flex:0 0 auto;padding:11px 18px 12px;background:#fff;
  border-top:1px solid #f0e4dc;font-size:11.5px;line-height:1.55;color:#8f857e}

@media (max-width:520px){
  #gv-radar{right:12px;left:12px;width:auto;bottom:84px;max-height:72vh}
  #gv-radar-bell{right:16px;bottom:16px;width:52px;height:52px}
}
@media (prefers-reduced-motion:reduce){
  #gv-radar,#gv-radar-bell svg,#gv-radar-bell .gvr-badge{animation:none}
  #gv-radar .gvr-btn:hover,#gv-radar-bell:hover{transform:none}
}
`;

  function injectStyles() {
    if (document.getElementById("gv-radar-style")) return;
    const s = document.createElement("style");
    s.id = "gv-radar-style";
    s.textContent = STYLES;
    document.head.appendChild(s);
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // ── Bỏ qua thẻ ────────────────────────────────────────────────────────
  // Dùng chrome.storage.local CHỨ KHÔNG localStorage: với content script,
  // localStorage chính là localStorage của trang cổng — script của cổng đọc
  // được. Danh sách thẻ đã hiện cũng nói lên hoàn cảnh của người dân.
  function loadDismissed() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(DISMISS_KEY, (o) => {
          if (chrome.runtime.lastError) return resolve([]);
          resolve((o && o[DISMISS_KEY]) || []);
        });
      } catch (_) {
        resolve([]);
      }
    });
  }

  function dismiss(slug) {
    loadDismissed().then((list) => {
      if (list.includes(slug)) return;
      try {
        chrome.storage.local.set({ [DISMISS_KEY]: [...list, slug].slice(-200) });
      } catch (_) {}
    });
  }

  // ── Gọi backend qua service worker (CSP của trang chặn fetch trực tiếp) ──
  function fetchSignals(params) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: "GOVI_RADAR_SIGNALS", params }, (res) => {
          if (chrome.runtime.lastError || !res || !res.ok) return resolve(null);
          resolve(res.data);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  // ── Vẽ ────────────────────────────────────────────────────────────────

  function renderCard(sig) {
    const card = el("div", "gvr-card");
    const u = URGENCY[sig.urgency] || URGENCY.thong_tin;
    card.style.setProperty("--u", u.fg);

    // Hàng đầu: bậc khẩn cấp bên trái, đếm ngày bên phải. Hai thông tin quyết
    // định "có phải làm ngay không" nằm cùng một tầm mắt, trước cả tên việc.
    const top = el("div", "gvr-top");
    const chip = el("span", "gvr-chip", u.label);
    chip.style.background = u.bg;
    chip.style.color = u.fg;
    top.appendChild(chip);

    if (sig.daysLeft != null) {
      const d = sig.daysLeft;
      const when =
        d < 0
          ? `Quá hạn ${-d} ngày`
          : d === 0
            ? "Hạn cuối hôm nay"
            : `Còn ${d} ngày`;
      const w = el("span", "gvr-when", when);
      if (d <= 0) w.classList.add("-urgent");
      top.appendChild(w);
    }
    card.appendChild(top);

    const name = el("p", "gvr-name");
    const ico = el("span", "gvr-ico");
    ico.innerHTML = KIND_ICON[sig.kind] || KIND_ICON_FALLBACK;
    name.appendChild(ico);
    name.appendChild(el("span", null, sig.title));
    card.appendChild(name);

    if (sig.why && sig.why.length) {
      const box = el("div", "gvr-why");
      box.appendChild(el("div", "gvr-why-label", "Vì sao bạn thấy thẻ này"));
      const ul = el("ul");
      sig.why.forEach((w) => ul.appendChild(el("li", null, w)));
      box.appendChild(ul);
      card.appendChild(box);
    }

    if (sig.detail) card.appendChild(el("div", "gvr-detail", sig.detail));

    (sig.citations || []).forEach((c) => {
      const line = el("div", "gvr-cite");
      line.appendChild(document.createTextNode("Căn cứ: "));
      if (c.url) {
        const a = el("a", null, c.text);
        a.href = c.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        line.appendChild(a);
      } else {
        line.appendChild(document.createTextNode(c.text));
      }
      card.appendChild(line);
    });

    if (sig.sourceCaveat) card.appendChild(el("div", "gvr-note", sig.sourceCaveat));

    const actions = el("div", "gvr-actions");
    const target = procedureUrl(sig.procedure);
    if (target) {
      const go = el("button", "gvr-btn");
      go.type = "button";
      go.innerHTML =
        SVG('<path d="M14 3v3.5a1 1 0 0 0 1 1h3.5"/>' +
          '<path d="M17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3H14l5 5v11.5A1.5 1.5 0 0 1 17.5 21Z"/>' +
          '<path d="M8.5 12.5h7M8.5 16h7"/>');
      go.appendChild(el("span", null, "Kê khai với Govi"));
      go.addEventListener("click", () => {
        // Neo #govi-radar để content.js tự mở form kê khai khi trang đích tải xong.
        const sep = target.includes("#") ? "" : "#";
        window.open(
          `${target}${sep}govi-radar=${encodeURIComponent(sig.slug)}`,
          "_blank",
          "noopener",
        );
      });
      actions.appendChild(go);
    }
    const skip = el("button", "gvr-skip", "Bỏ qua");
    skip.type = "button";
    skip.title = "Không hiện thẻ này nữa";
    skip.addEventListener("click", () => {
      dismiss(sig.slug);
      const box = card.parentNode;
      card.remove();
      if (box) afterCardRemoved(box);
    });
    actions.appendChild(skip);
    card.appendChild(actions);

    return card;
  }

  /** Bỏ hết thẻ thì panel phải nói gì đó, và chuông phải thôi báo số. */
  function afterCardRemoved(body) {
    const left = body.querySelectorAll(".gvr-card").length;
    setBadge(left);
    if (left) return;
    const more = body.querySelector(".gvr-more");
    if (more) more.remove();
    const empty = el("div", "gvr-empty");
    empty.appendChild(el("b", null, "Bạn đã xem hết"));
    empty.appendChild(
      document.createTextNode("Govi sẽ báo lại khi có việc mới đến hạn."),
    );
    body.appendChild(empty);
  }

  /**
   * Địa chỉ trang chi tiết thủ tục trên Cổng Dịch vụ công.
   *
   * ĐÂY LÀ CHỖ DUY NHẤT trong cả dự án quyết định "cổng nào" — backend cố ý
   * không gửi URL nữa, chỉ gửi `maThuTuc` (xem docstring `LinkedProcedure`).
   * Đổi cổng về sau = sửa đúng một hằng số này, không phải seed lại tín hiệu.
   *
   * Vì sao đường dẫn kiểu cũ chứ không phải `/thu-tuc-hanh-chinh/<uuid>` của
   * giao diện mới: uuid KHÔNG suy ra được từ mã thủ tục. Cả repo chỉ có đúng
   * một uuid (thủ tục demo), muốn dùng dạng đó phải crawl uuid cho từng thủ
   * tục trong 135 form rồi giữ cho bản đồ đó không lệch. Đường dẫn dưới đây
   * ghép thẳng từ mã, và `manifest.json` đã khai nó nên `content.js` vẫn chèn
   * form bình thường khi người dân đáp xuống.
   */
  const PORTAL_DETAIL =
    "https://dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=";

  /**
   * Ưu tiên `maThuTuc` (Govi có form -> mở được form kê khai). `url` chỉ là lối
   * thoát cho chính sách trong DB trỏ ra ngoài phạm vi 135 form. Không có cả
   * hai -> trả rỗng, thẻ không hiện nút: thà thiếu nút còn hơn nút đá người dân
   * ra trang chủ cổng rồi bỏ mặc.
   */
  function procedureUrl(proc) {
    if (!proc) return "";
    const ma = String(proc.maThuTuc || "").trim();
    if (ma) return PORTAL_DETAIL + encodeURIComponent(ma);
    return String(proc.url || "").trim();
  }

  function renderPanel(signals, total) {
    const box = el("div");
    box.id = "gv-radar";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Việc của bạn");

    const head = el("div", "gvr-head");
    const close = el("button", "gvr-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Đóng");
    close.addEventListener("click", () => togglePanel(false));
    head.appendChild(close);
    head.appendChild(el("h2", "gvr-title", "Việc của bạn"));
    head.appendChild(el("span", "gvr-sub", "Govi nhắc trước khi bạn phải đi tìm"));
    box.appendChild(head);

    // Chỉ ruột cuộn; head/foot đứng yên.
    const body = el("div", "gvr-body");
    signals.slice(0, MAX_CARDS).forEach((s) => body.appendChild(renderCard(s)));

    const hidden = total - Math.min(signals.length, MAX_CARDS);
    if (hidden > 0) body.appendChild(el("div", "gvr-more", `và ${hidden} việc khác`));
    box.appendChild(body);

    // KHÔNG BAO GIỜ khẳng định quyền lợi — Govi đối chiếu, cơ quan quyết định.
    // Một lần ở chân panel, không lặp ở từng thẻ: trong khung hẹp, câu miễn trừ
    // lặp ba lần đọc như chối bỏ trách nhiệm chứ không như minh bạch.
    box.appendChild(
      el(
        "div",
        "gvr-foot",
        "Govi đối chiếu dựa trên hồ sơ của bạn tại cơ sở dữ liệu quốc gia. " +
          "Quyết định cuối cùng thuộc cơ quan có thẩm quyền.",
      ),
    );

    return box;
  }

  // ── Chuông ────────────────────────────────────────────────────────────

  const BELL_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>' +
    '<path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';

  function renderBell(count) {
    const b = el("button");
    b.id = "gv-radar-bell";
    b.type = "button";
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-label", `Việc của bạn (${count})`);
    b.title = "Việc của bạn — Govi nhắc trước khi bạn phải đi tìm";
    b.innerHTML = BELL_SVG;
    const badge = el("span", "gvr-badge", String(count));
    b.appendChild(badge);
    b.addEventListener("click", () => togglePanel());
    return b;
  }

  function setBadge(count) {
    const bell = document.getElementById("gv-radar-bell");
    if (!bell) return;
    const badge = bell.querySelector(".gvr-badge");
    if (!badge) return;
    badge.textContent = String(count);
    badge.hidden = count <= 0;
    bell.setAttribute("aria-label", `Việc của bạn (${count})`);
  }

  function togglePanel(force) {
    const panel = document.getElementById("gv-radar");
    const bell = document.getElementById("gv-radar-bell");
    if (!panel || !bell) return;
    const open = force == null ? panel.hidden : force;
    panel.hidden = !open;
    bell.setAttribute("aria-expanded", String(open));
    if (open) panel.focus({ preventScroll: true });
  }

  /** Bấm ra ngoài / Esc thì đóng — hành vi ai cũng đã quen ở chuông thông báo. */
  function bindOutsideClose() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") togglePanel(false);
    });
    document.addEventListener(
      "click",
      (e) => {
        const panel = document.getElementById("gv-radar");
        if (!panel || panel.hidden) return;
        const bell = document.getElementById("gv-radar-bell");
        const t = e.target;
        if (panel.contains(t) || (bell && bell.contains(t))) return;
        togglePanel(false);
      },
      true,
    );
  }

  // ── Chèn vào trang ────────────────────────────────────────────────────

  let mounted = false;
  let cache = null;
  let mounting = false;

  /**
   * Gắn chuông + panel (đóng sẵn) vào <body>.
   *
   * Không còn phải chờ <main> của SPA render xong như bản chèn-vào-trang: cả hai
   * đều position:fixed nên chỉ cần <body> là đủ, và chuông hiện ngay khi có dữ
   * liệu thay vì đợi cổng vẽ xong.
   */
  async function mount() {
    if (mounted || mounting) return;
    if (!document.body) return;
    mounting = true;
    try {
      if (!cache) {
        const data = await fetchSignals({});
        if (!data || !data.signals) return; // backend chưa bật -> im lặng, không phá trang
        const dismissed = await loadDismissed();
        cache = {
          signals: data.signals.filter((s) => !dismissed.includes(s.slug)),
          total: data.total || 0,
        };
      }
      if (!cache.signals.length) return; // không có việc gì -> không treo chuông rỗng
      if (document.getElementById("gv-radar-bell")) return;

      injectStyles();
      const panel = renderPanel(cache.signals, cache.total);
      panel.hidden = true; // mặc định đóng: chuông báo, người dân quyết định lúc đọc
      panel.tabIndex = -1;
      document.body.appendChild(panel);
      document.body.appendChild(
        renderBell(Math.min(cache.signals.length, MAX_CARDS)),
      );
      bindOutsideClose();
      mounted = true;
      maybeTour();
    } finally {
      mounting = false;
    }
  }

  /**
   * Tour bề mặt "radar" — một lần duy nhất, xem tour.js.
   *
   * Bước 2 trỏ vào panel, mà panel dựng sẵn nhưng `hidden` — driver.js không
   * highlight được phần tử ẩn, nên bước 1 tự mở panel rồi mới đi tiếp.
   */
  let tourTried = false;
  function maybeTour() {
    if (tourTried || !G.tour) return;
    tourTried = true;
    G.tour.start({
      surface: "radar",
      steps: [
        {
          element: "#gv-radar-bell",
          popover: {
            title: "Radar — luật đi tìm người",
            description:
              "Govi treo chuông này trên mọi trang cổng. Nó đối chiếu hồ sơ của bạn với " +
              "giấy tờ sắp hết hạn và chính sách mới, rồi báo trước — thay vì đợi bạn " +
              "biết mà đi tìm.",
            nextBtnText: "Mở xem",
            showButtons: ["next", "close"],
            onNextClick: (_el, _step, { driver }) => {
              togglePanel(true);
              driver.moveNext();
            },
          },
        },
        {
          element: "#gv-radar",
          gvDeferred: true,
          popover: {
            title: "Việc của bạn",
            description:
              "Mỗi thẻ là một việc, kèm hạn và đường dẫn thẳng tới form kê khai đã mở sẵn " +
              "đúng thủ tục. Việc đối chiếu chạy ở server — extension không bao giờ cầm " +
              "hồ sơ công dân.",
          },
        },
      ],
    });
  }

  function start() {
    if (document.body) mount();
    // SPA có thể thay cả cây DOM; nếu chuông bị quét mất thì gắn lại (cache còn
    // nên không gọi backend lần nữa).
    const obs = new MutationObserver(() => {
      if (mounted && !document.getElementById("gv-radar-bell")) mounted = false;
      mount();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    const timer = setInterval(mount, 800);
    setTimeout(() => {
      obs.disconnect();
      clearInterval(timer);
    }, 30000);
  }

  G.radar = { start, renderPanel, renderBell, mount, togglePanel, procedureUrl };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
