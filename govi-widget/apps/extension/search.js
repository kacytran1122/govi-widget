/**
 * Tìm kiếm thông minh trên TRANG KẾT QUẢ của cổng (dvc-ket-qua-thu-tuc.html).
 *
 * Cổng render danh sách kết quả vào <ul id="ulProcedures" class="list-document">
 * (khớp chữ cứng, không xếp theo ngữ cảnh). Govi chèn NGAY DƯỚI danh sách đó một
 * mục "Kết quả thông minh từ Govi": gửi từ khoá + hồ sơ người dùng sang backend,
 * nhận danh sách đã hiểu ý định + cá nhân hoá, kèm lý do vì sao đẩy lên — để
 * giám khảo thấy rõ khác biệt so với kết quả gốc phía trên.
 *
 * Buildless, tự chứa (không phụ thuộc ui.js của form). Gọi backend qua service
 * worker (background.js) để tránh CSP của cổng. Khi đang gọi API hiển thị
 * skeleton. Lõi AI thật do đội AI làm sau — chỉ cần backend trả đúng
 * SmartSearchResponse, file này không đổi. Có mock FE dự phòng khi backend tắt.
 */
(() => {
  "use strict";
  const G = (window.GOVI = window.GOVI || {});
  const esc = (G.util && G.util.esc) || ((s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

  const A = "#ce7a58", AD = "#b25f3d";
  const PANEL_ID = "gv-smart-search";

  const params = () => new URLSearchParams(location.search);
  const province = () => (params().get("tinh_thanh") || "").trim();

  /** Từ khoá thật: ưu tiên ô tìm kiếm / tiêu đề cổng đã render, fallback URL. */
  function keyword() {
    const disp = document.getElementById("keySearchProcedures");
    if (disp && disp.textContent.trim()) return disp.textContent.trim();
    const inp = document.getElementById("tuKhoa");
    if (inp && inp.value && inp.value.trim()) return inp.value.trim();
    return (params().get("tukhoa") || "").trim();
  }

  /** Số kết quả cổng tìm được (để đối chiếu "cổng X — Govi lọc & xếp lại"). */
  function portalCount() {
    const el = document.getElementById("cntProcedures");
    const n = el ? parseInt(el.textContent.replace(/\D/g, ""), 10) : NaN;
    return Number.isFinite(n) ? n : null;
  }

  const ICON_SEARCH =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>';
  // Bóng đèn = "vì sao Govi gợi ý" (lý do/insight). Trước dùng icon tia sáng nhưng
  // trông giống spinner loading nên đổi.
  const ICON_BULB =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.5.5 1 1.2 1 2.5h6c0-1.3.5-2 1-2.5A6 6 0 0 0 12 3Z"/></svg>';
  const ICON_ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  const STYLES = `
  #${PANEL_ID}{--a:${A};box-sizing:border-box;margin:24px 0 22px;background:#fff;
    border:1px solid #ece3dd;border-radius:14px;overflow:hidden;color:#2b3138;
    box-shadow:0 10px 30px rgba(60,40,30,.08);font-family:inherit;animation:gvSsIn .22s ease}
  @keyframes gvSsIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  #${PANEL_ID} *{box-sizing:border-box}
  #${PANEL_ID} .gv-ss-head{padding:16px 20px;background:linear-gradient(135deg,#fbf4f0,#f7ece5);
    border-bottom:1px solid #f0e4dc}
  #${PANEL_ID} .gv-ss-brand{display:flex;align-items:center;gap:10px}
  #${PANEL_ID} .gv-ss-logo{width:30px;height:30px;border-radius:8px;flex:0 0 auto;display:grid;place-items:center;
    color:#fff;background:linear-gradient(135deg,${A},${AD});box-shadow:0 3px 10px rgba(178,95,61,.3)}
  #${PANEL_ID} .gv-ss-logo svg{width:17px;height:17px}
  #${PANEL_ID} .gv-ss-brand h2{margin:0;font:700 17px/1.25 inherit;color:#8a4b30}
  #${PANEL_ID} .gv-ss-brand small{display:block;font:500 12.5px/1.4 inherit;color:#9c8578;margin-top:1px}
  #${PANEL_ID} .gv-ss-note{margin:10px 0 0;font-size:13px;line-height:1.5;color:#7d6b61}
  #${PANEL_ID} .gv-ss-note b{color:#8a4b30}

  #${PANEL_ID} .gv-ss-profile{display:flex;align-items:center;gap:9px;flex-wrap:wrap;
    padding:10px 20px;background:#fdfaf8;border-bottom:1px solid #f0e6e0;font-size:12.5px;color:#6b5d54}
  #${PANEL_ID} .gv-ss-profile .gv-ss-plabel{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#5f5149}
  #${PANEL_ID} .gv-ss-profile .gv-ss-plabel svg{width:14px;height:14px;color:var(--a)}
  #${PANEL_ID} .gv-ss-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:20px;
    background:#f5ebe4;color:#8a4b30;font-weight:600;font-size:12px}
  #${PANEL_ID} .gv-ss-chip .gv-ss-cdot{width:6px;height:6px;border-radius:50%;background:var(--a)}
  #${PANEL_ID} .gv-ss-pname{color:#3b424a;font-weight:700}
  #${PANEL_ID} .gv-ss-profile .gv-ss-phint{opacity:.7}

  #${PANEL_ID} .gv-ss-body{padding:8px 12px 14px}
  #${PANEL_ID} .gv-ss-item{display:flex;gap:13px;padding:13px 12px;border-radius:11px;text-decoration:none;
    color:inherit;transition:background .12s}
  #${PANEL_ID} .gv-ss-item:hover{background:#faf5f2}
  #${PANEL_ID} .gv-ss-item+.gv-ss-item{border-top:1px solid #f4ece7}
  #${PANEL_ID} .gv-ss-rank{flex:0 0 auto;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;
    font:700 13px/1 inherit;color:#a8968b;background:#f3ece7;margin-top:2px}
  #${PANEL_ID} .gv-ss-main{flex:1;min-width:0}
  #${PANEL_ID} .gv-ss-name{font:600 15px/1.35 inherit;color:#243b53;display:flex;align-items:center;gap:8px}
  #${PANEL_ID} .gv-ss-item:hover .gv-ss-name{color:${AD}}
  #${PANEL_ID} .gv-ss-name .gv-ss-go{width:16px;height:16px;flex:0 0 auto;opacity:0;transform:translateX(-4px);
    transition:all .14s;color:var(--a)}
  #${PANEL_ID} .gv-ss-item:hover .gv-ss-go{opacity:1;transform:none}
  #${PANEL_ID} .gv-ss-meta{margin-top:4px;font-size:12px;color:#8a8079;display:flex;flex-wrap:wrap;gap:4px 10px}
  #${PANEL_ID} .gv-ss-reason{margin-top:7px;display:flex;align-items:flex-start;gap:7px;font-size:12.5px;
    line-height:1.5;color:#6b5d54}
  #${PANEL_ID} .gv-ss-reason svg{width:14px;height:14px;flex:0 0 auto;margin-top:2px;color:var(--a)}
  #${PANEL_ID} .gv-ss-tag{display:inline-block;font:600 10.5px/1 inherit;letter-spacing:.3px;text-transform:uppercase;
    padding:4px 8px;border-radius:20px;white-space:nowrap;flex:0 0 auto;align-self:flex-start;margin-top:2px}
  #${PANEL_ID} .gv-ss-tag.-profile{background:#f7e9e2;color:#a1512e}
  #${PANEL_ID} .gv-ss-tag.-intent{background:#efe6f7;color:#6b3fa0}
  #${PANEL_ID} .gv-ss-tag.-keyword{background:#e9f0f7;color:#33628f}
  #${PANEL_ID} .gv-ss-tag.-related{background:#eef3ec;color:#4a7a44}

  #${PANEL_ID} .gv-ss-state{padding:20px;text-align:center;color:#8a8079;font-size:13.5px;line-height:1.6}

  /* Từ chối CÓ LÝ DO — khác hẳn "không tìm thấy". Người dân cần biết vì sao. */
  #${PANEL_ID} .gv-ss-refuse{margin:16px 20px;padding:15px 17px;border-radius:12px;
    background:#fdf7ec;border:1px solid #efdcb3;color:#7a5a18;font-size:13.5px;line-height:1.6}
  #${PANEL_ID} .gv-ss-refuse b{display:block;margin-bottom:5px;color:#8a5d16}
  #${PANEL_ID} .gv-ss-refuse a{color:#8a4b30;font-weight:600}

  /* Hỏi lại thay vì đoán bừa giữa hai biến thể dễ nhầm. */
  #${PANEL_ID} .gv-ss-ask{margin:16px 20px 6px;padding:15px 17px;border-radius:12px;
    background:#eef4fb;border:1px solid #cfe0f2;color:#2f5a86;font-size:13.5px;line-height:1.6}
  #${PANEL_ID} .gv-ss-ask b{display:block;margin-bottom:4px;font-size:14px}

  /* Văn bản pháp lý + quy trình: phần "có căn cứ", khác hẳn tìm kiếm thường. */
  #${PANEL_ID} .gv-ss-extra{margin-top:9px;padding-top:9px;border-top:1px dashed #f0e4dc}
  #${PANEL_ID} .gv-ss-extra summary{cursor:pointer;font:600 12px/1.5 inherit;color:#8a4b30;list-style:none}
  #${PANEL_ID} .gv-ss-extra summary::-webkit-details-marker{display:none}
  #${PANEL_ID} .gv-ss-extra summary::before{content:"▸ ";font-size:11px}
  #${PANEL_ID} .gv-ss-extra[open] summary::before{content:"▾ "}
  #${PANEL_ID} .gv-ss-extra p{margin:8px 0 0;font-size:12.5px;line-height:1.65;color:#6b6058;white-space:pre-wrap}
  #${PANEL_ID} .gv-ss-cites{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}
  #${PANEL_ID} .gv-ss-cites li{font-size:12px;line-height:1.5;color:#6b6058}
  #${PANEL_ID} .gv-ss-cites a{color:#8a4b30;text-decoration:none}
  #${PANEL_ID} .gv-ss-cites a:hover{text-decoration:underline}
  #${PANEL_ID} .gv-ss-blocked{margin:8px 0 0;font-size:12px;line-height:1.6;color:#8a5d16;
    background:#fdf7ec;border-radius:8px;padding:8px 10px}
  #${PANEL_ID} .gv-ss-noapply{display:inline-block;margin-left:6px;font:600 10px/1 inherit;
    text-transform:uppercase;letter-spacing:.3px;padding:3px 6px;border-radius:5px;
    background:#fdf1ef;color:#a23824;border:1px solid #f2cdc5}
  #${PANEL_ID} .gv-ss-foot{padding:11px 20px;border-top:1px solid #f4ece7;font-size:11.5px;color:#a89c93;
    display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #${PANEL_ID} .gv-ss-foot .gv-ss-src{margin-left:auto}

  /* Skeleton khi đang gọi API — shimmer, cùng nhịp bố cục với item thật */
  #${PANEL_ID} .gv-ss-sk{display:flex;gap:13px;padding:13px 12px}
  #${PANEL_ID} .gv-ss-sk+.gv-ss-sk{border-top:1px solid #f4ece7}
  #${PANEL_ID} .gv-ss-sk .gv-sk-rank{flex:0 0 auto;width:26px;height:26px;border-radius:8px;margin-top:2px}
  #${PANEL_ID} .gv-ss-sk .gv-sk-lines{flex:1;min-width:0}
  #${PANEL_ID} .gv-sk-bar{height:12px;border-radius:6px;margin-bottom:8px}
  #${PANEL_ID} .gv-sk-bar.-w70{width:70%}#${PANEL_ID} .gv-sk-bar.-w40{width:40%}
  #${PANEL_ID} .gv-sk-bar.-w90{width:90%;height:10px}
  #${PANEL_ID} .gv-sk-rank,#${PANEL_ID} .gv-sk-bar{position:relative;overflow:hidden;
    background:#efe7e1}
  #${PANEL_ID} .gv-sk-rank::after,#${PANEL_ID} .gv-sk-bar::after{content:"";position:absolute;inset:0;
    transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent);
    animation:gvShimmer 1.3s ease-in-out infinite}
  @keyframes gvShimmer{100%{transform:translateX(100%)}}

  @media(max-width:620px){#${PANEL_ID} .gv-ss-tag{display:none}}
  `;

  function injectStyles() {
    if (document.getElementById("gv-ss-style")) return;
    const s = document.createElement("style");
    s.id = "gv-ss-style";
    s.textContent = STYLES;
    (document.head || document.documentElement).appendChild(s);
  }

  const TAG_LABEL = {
    profile: "Ưu tiên theo hồ sơ",
    intent: "Hiểu ý bạn",
    keyword: "Khớp từ khoá",
    related: "Gợi ý kèm",
  };

  /**
   * Khối "căn cứ": văn bản pháp lý, quy trình, hoặc lý do vì sao chưa có quy
   * trình. Đây là thứ phân biệt Govi với tìm kiếm khớp chữ — mọi khẳng định
   * đều dẫn được về văn bản gốc.
   *
   * Đặt trong <details> để không lấn chỗ: người chỉ cần tìm đúng thủ tục thì
   * lướt qua, người cần kiểm chứng thì mở ra.
   */
  function evidenceHtml(r) {
    const parts = [];
    if (r.process) parts.push(`<p>${esc(r.process)}</p>`);
    if (r.processUnavailableReason)
      parts.push(`<div class="gv-ss-blocked">${esc(r.processUnavailableReason)}</div>`);
    if (r.replacement) parts.push(`<p>${esc(r.replacement)}</p>`);
    if (r.citations && r.citations.length) {
      const items = r.citations.map((c) => {
        const text = esc(c.text || "");
        return `<li>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${text}</a>` : text}</li>`;
      }).join("");
      parts.push(`<ul class="gv-ss-cites">${items}</ul>`);
    }
    if (!parts.length) return "";
    const n = (r.citations || []).length;
    const label = n ? `Căn cứ pháp lý (${n}) và hướng dẫn` : "Hướng dẫn chi tiết";
    return `<details class="gv-ss-extra"><summary>${label}</summary>${parts.join("")}</details>`;
  }

  function itemHtml(r, i) {
    const type = TAG_LABEL[r.matchType] ? r.matchType : "keyword";
    const meta = [r.agency, r.field, r.level].filter(Boolean)
      .map((m) => `<span>${esc(m)}</span>`).join("");
    // Thủ tục đã bãi bỏ / mới ở mức thông tin: nói rõ ngay cạnh tên, đừng để
    // người dân bấm vào rồi mới biết không nộp được.
    const noApply = r.canApply === false
      ? `<span class="gv-ss-noapply">${r.actionMode === "explain_and_redirect" ? "đã bãi bỏ" : "chưa hỗ trợ nộp"}</span>`
      : "";
    return `<div class="gv-ss-item">
      <span class="gv-ss-rank">${i + 1}</span>
      <span class="gv-ss-main">
        <a class="gv-ss-name" href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}${noApply}<span class="gv-ss-go">${ICON_ARROW}</span></a>
        <span class="gv-ss-meta">${meta}</span>
        <span class="gv-ss-reason">${ICON_BULB}<span>${esc(r.reason || "")}</span></span>
        ${evidenceHtml(r)}
      </span>
      <span class="gv-ss-tag -${type}">${esc(TAG_LABEL[type])}</span>
    </div>`;
  }

  const SKELETON = Array.from({ length: 3 }, () => `
    <div class="gv-ss-sk">
      <div class="gv-sk-rank"></div>
      <div class="gv-sk-lines">
        <div class="gv-sk-bar -w70"></div>
        <div class="gv-sk-bar -w40"></div>
        <div class="gv-sk-bar -w90"></div>
      </div>
    </div>`).join("");

  const ICON_USER =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/></svg>';

  /**
   * Thanh hồ sơ CHỈ-ĐỌC: kết quả luôn cá nhân hoá theo hồ sơ (lấy từ CSDL quốc
   * gia về dân cư qua VNeID) — không toggle. Ưu tiên hiển thị hồ sơ đầy đủ; nếu
   * chưa có (backend chưa trả) thì rơi về các cờ rút gọn.
   */
  function profileBarHtml() {
    const full = G.profile.getFull && G.profile.getFull();
    const chips = [];
    let name = "";
    if (full) {
      name = full.fullName ? `<b class="gv-ss-pname">${esc(full.fullName)}</b>` : "";
      if (full.nationality) chips.push(esc(full.nationality));
      if (full.maritalStatus) chips.push(esc(full.maritalStatus));
      if (full.province) chips.push(esc(full.province));
      if (full.hasBusiness) chips.push("Chủ hộ kinh doanh");
    } else {
      const p = G.profile.get();
      if (p.isForeigner)
        chips.push(`Người nước ngoài${p.nationality ? ` · ${esc(p.nationality)}` : ""}`);
      if (p.hasBusiness) chips.push("Có hoạt động kinh doanh");
      if (p.province) chips.push(esc(p.province));
      if (!chips.length) chips.push("Công dân Việt Nam");
    }
    const chipHtml = chips
      .map((c) => `<span class="gv-ss-chip"><span class="gv-ss-cdot"></span>${c}</span>`)
      .join("");
    const src = G.profile.meta && G.profile.meta();
    const srcHint = src && src.source ? esc(src.source) : "hồ sơ của bạn";
    return `<div class="gv-ss-profile">
      <span class="gv-ss-plabel">${ICON_USER}Cá nhân hoá theo</span>
      ${name}
      ${chipHtml}
      <span class="gv-ss-phint" title="Nguồn: ${srcHint}">— Govi tự xếp kết quả phù hợp với bạn.</span>
    </div>`;
  }

  function render(panel, state) {
    const kw = keyword();
    let bodyHtml, foot, note;
    if (state.loading) {
      bodyHtml = SKELETON;
      const cnt = portalCount();
      note = `Govi đang đọc ${cnt != null ? `${cnt} ` : ""}kết quả của cổng và xếp lại theo ý bạn cho từ khoá <b>“${esc(kw)}”</b>…`;
      foot = "";
    } else if (state.error) {
      bodyHtml = `<div class="gv-ss-state">Chưa kết nối được tới Govi backend.<br>
        Bật backend (uvicorn app.main:app) rồi tải lại trang để xem tìm kiếm thông minh.</div>`;
      note = `Từ khoá <b>“${esc(kw)}”</b>.`;
      foot = "";
    } else {
      const res = state.data.results || [];
      const cnt = portalCount();
      const outcome = state.data.outcome || (res.length ? "result" : "out_of_scope");

      if (outcome === "out_of_scope") {
        // KHÔNG dùng câu chung "thử từ khoá khác". Backend đã nói rõ vì sao —
        // vd "thủ tục này chỉ dành cho mô tô và xe gắn máy". Nuốt lý do đó là
        // bỏ mất phần giá trị nhất: người dân biết mình tra sai chỗ nào.
        note = `Từ khoá <b>“${esc(kw)}”</b>.`;
        bodyHtml = `<div class="gv-ss-refuse">
          <b>Govi chưa hỗ trợ thủ tục này</b>
          ${esc(state.data.note || "")}
        </div>`;
      } else if (outcome === "clarification") {
        // Hỏi lại thay vì đoán bừa. `note` là CÂU HỎI, `results` là các lựa chọn.
        note = `Từ khoá <b>“${esc(kw)}”</b> có thể là một trong hai thủ tục.`;
        bodyHtml = `<div class="gv-ss-ask">
            <b>Govi hỏi thêm cho chắc</b>${esc(state.data.note || "")}
          </div>` + res.map(itemHtml).join("");
      } else {
        let lead = "";
        if (cnt === 0)
          lead = `Cổng không tìm được kết quả nào — Govi vẫn hiểu ý và tìm ra <b>${res.length}</b> thủ tục phù hợp. `;
        else if (cnt != null)
          lead = `Cổng trả về <b>${cnt}</b> kết quả — Govi lọc & xếp lại còn <b>${res.length}</b> đáng chú ý. `;
        note = lead + esc(state.data.note);
        bodyHtml = res.length
          ? res.map(itemHtml).join("")
          : `<div class="gv-ss-state">Không có kết quả gợi ý.</div>`;
      }
      foot = `<span>Bấm một thủ tục để xem chi tiết và kê khai cùng Govi.</span>
        <span class="gv-ss-src">${state.mock ? "Nguồn: mock demo (chưa nối backend)" : "Nguồn: Govi smart search"}</span>`;
    }

    panel.innerHTML = `
      <div class="gv-ss-head">
        <div class="gv-ss-brand">
          <span class="gv-ss-logo">${ICON_SEARCH}</span>
          <div><h2>Kết quả thông minh từ Govi</h2><small>Hiểu ý bạn và hồ sơ của bạn — không chỉ khớp chữ như tìm kiếm thường</small></div>
        </div>
        <p class="gv-ss-note">${note}</p>
      </div>
      ${state.data && state.data.profileApplied ? profileBarHtml() : ""}
      <div class="gv-ss-body">${bodyHtml}</div>
      ${foot ? `<div class="gv-ss-foot">${foot}</div>` : ""}`;
  }

  // Mock FE dự phòng — chỉ dùng khi backend chưa bật, để demo không "trắng".
  // Backend mới là đường chính; mock này cố tình sơ sài.
  function mockSearch(kw, p) {
    const nn = !!p.isForeigner;
    const q = kw.toLowerCase();
    const detail = (id) =>
      `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${id}`;

    // Hiểu ý (mock): câu nói theo nhu cầu -> thủ tục, cả khi không gõ tên thủ tục.
    const BIZ = /cafe|cà phê|ca phe|quán|quan |cửa hàng|cua hang|kinh doanh|bán hàng|ban hang|khởi nghiệp|mở tiệm|shop/;
    if (BIZ.test(q)) {
      return {
        keyword: kw,
        note: "Govi hiểu ý bạn và gợi ý đúng thủ tục cần làm — dù bạn không gõ tên thủ tục.",
        profileApplied: false,
        results: [
          { procedureId: "1.001612", name: "Đăng ký hộ kinh doanh", agency: "Ủy ban nhân dân cấp xã", field: "Thành lập hộ kinh doanh", level: "Cấp xã", matchType: "intent", reason: "Bạn muốn mở cơ sở kinh doanh (quán, cửa hàng) → thủ tục đầu tiên là đăng ký hộ kinh doanh.", url: detail("1.001612") },
          { procedureId: "1.004194", name: "Đăng ký tạm trú", agency: "Công an cấp xã", field: "Cư trú", level: "Cấp xã", matchType: "related", reason: "Người dân làm thủ tục trên thường cần thêm thủ tục này.", url: detail("1.004194") },
        ],
      };
    }

    const base = [
      { procedureId: "2.001023", name: "Đăng ký khai sinh", agency: "UBND cấp xã", field: "Hộ tịch", level: "Cấp xã", matchType: "keyword", reason: `Khớp với “${kw}”.` },
      { procedureId: "2.000528", name: "Đăng ký khai sinh có yếu tố nước ngoài", agency: "UBND cấp xã", field: "Hộ tịch có yếu tố nước ngoài", level: "Cấp xã", matchType: nn ? "profile" : "keyword", reason: nn ? "Bạn khai là người nước ngoài nên Govi ưu tiên thủ tục có yếu tố nước ngoài." : `Khớp với “${kw}”.` },
    ];
    if (nn) base.sort((a) => (a.matchType === "profile" ? -1 : 1));
    base.forEach((r) => (r.url = detail(r.procedureId)));
    return { keyword: kw, note: nn ? "Govi đã ưu tiên kết quả phù hợp với hồ sơ của bạn." : "Govi đã sắp xếp theo mức độ liên quan.", results: base, profileApplied: nn };
  }

  let reqSeq = 0;
  function run(panel) {
    const kw = keyword();
    if (!kw) {
      render(panel, { data: { results: [], note: "" } });
      return;
    }
    const payload = { keyword: kw, province: province() || null, profile: G.profile.get() };
    render(panel, { loading: true });
    const seq = ++reqSeq;

    let answered = false;
    const fallback = () => {
      if (answered || seq !== reqSeq) return;
      answered = true;
      render(panel, { data: mockSearch(kw, G.profile.get()), mock: true });
    };
    // Nếu background/khởi động chậm > 4s, rơi về mock để demo không kẹt.
    const timer = setTimeout(fallback, 4000);

    try {
      chrome.runtime.sendMessage({ type: "GOVI_SMART_SEARCH", payload }, (resp) => {
        clearTimeout(timer);
        if (answered || seq !== reqSeq) return;
        answered = true;
        if (chrome.runtime.lastError || !resp) return fallback();
        if (resp.ok) render(panel, { data: resp.data });
        else fallback();
      });
    } catch (_) {
      clearTimeout(timer);
      fallback();
    }
  }

  /**
   * Chèn NGAY DƯỚI danh sách kết quả của cổng để giám khảo so sánh trên/dưới.
   * Cổng render vào <ul id="ulProcedures">; ta chèn sau nó (và sau khối phân
   * trang nếu có) như một mục riêng. Fallback về vùng nội dung nếu chưa render.
   */
  function anchor() {
    const ul = document.getElementById("ulProcedures");
    if (ul && ul.parentElement) {
      let after = ul;
      // Nhảy qua khối phân trang liền kề để Govi nằm dưới cùng cụm kết quả cổng.
      let sib = ul.nextElementSibling;
      while (sib && /pagination/i.test(sib.className || "")) {
        after = sib;
        sib = sib.nextElementSibling;
      }
      return { parent: after.parentElement, before: after.nextElementSibling };
    }
    // Chưa render danh sách: bám tiêu đề kết quả, rồi tới vùng nội dung.
    const title = document.getElementById("mainTitle");
    if (title && title.parentElement) {
      return { parent: title.parentElement, before: title.nextElementSibling };
    }
    const main =
      document.querySelector(".section-body, main, #main, .main-content, .content, .container");
    if (main) return { parent: main, before: null };
    return { parent: document.body, before: null };
  }

  function ensure() {
    if (!keyword()) return;
    injectStyles();
    let panel = document.getElementById(PANEL_ID);
    if (panel && document.body.contains(panel)) return; // đã có, để nguyên
    panel = document.createElement("div");
    panel.id = PANEL_ID;
    const a = anchor();
    a.parent.insertBefore(panel, a.before || null);
    run(panel);
    maybeTour();
  }

  // Tour bề mặt "search" — một lần duy nhất, xem tour.js.
  let tourTried = false;
  function maybeTour() {
    if (tourTried || !G.tour) return;
    tourTried = true;
    G.tour.start({
      surface: "search",
      steps: [
        {
          element: `#${PANEL_ID}`,
          popover: {
            title: "Tìm kiếm thông minh",
            description:
              "Cổng khớp kết quả theo từ khoá bạn gõ. Govi đọc câu hỏi theo nghĩa và " +
              "đối chiếu với hồ sơ của bạn, nên trả về đúng thủ tục bạn cần làm — " +
              "kể cả khi bạn không biết nó tên là gì.",
          },
        },
      ],
    });
  }

  // Hồ sơ backend về (hoặc đổi persona) → cá nhân hoá lại kết quả đang hiển thị.
  if (G.profile && G.profile.onUpdate) {
    G.profile.onUpdate(() => {
      const panel = document.getElementById(PANEL_ID);
      if (panel && document.body.contains(panel)) run(panel);
    });
  }

  // SPA: đổi từ khoá → dựng lại. Poll + observer để chèn đúng lúc DOM sẵn sàng.
  let currentKw = keyword();
  let scheduled = false;
  function tick() {
    const kw = keyword();
    if (kw !== currentKw) {
      currentKw = kw;
      document.getElementById(PANEL_ID)?.remove();
    }
    ensure();
  }
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      tick();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  const iv = setInterval(tick, 700);
  setTimeout(() => clearInterval(iv), 30000);
  tick();
})();
