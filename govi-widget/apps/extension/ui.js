/**
 * Component tái dùng cho form kê khai — render từ định nghĩa JSON (GOVI.forms).
 * Vanilla, không framework, dùng chung namespace GOVI với forms.js và content.js.
 *
 * Không dùng bootstrap của cổng để tránh cảm giác "nhựa" — mọi style là của
 * Govi, đóng khung trong .gv-* và tự vệ trước CSS theme bằng đặc tả đủ cao.
 */
(() => {
  const G = (window.GOVI = window.GOVI || {});

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  G.util = { esc };

  // Icon SVG nội tuyến — tờ khai có dòng kẻ, nét mảnh, ăn màu currentColor.
  const ICON_FORM =
    '<svg class="gv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v3.5a1 1 0 0 0 1 1h3.5"/><path d="M17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3H14l5 5v11.5A1.5 1.5 0 0 1 17.5 21Z"/><path d="M8.5 12.5h7M8.5 16h7M8.5 9h2.5"/></svg>';
  const ICON_UPLOAD =
    '<svg class="gv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>';
  const ICON_DOWNLOAD =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19.5h14"/></svg>';
  const ICON_CHECK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5 11-11"/></svg>';
  const ICON_ALERT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>';
  const ICON_INFO =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const ISSUE_ICON = { error: ICON_ALERT, warning: ICON_ALERT, info: ICON_INFO };
  // Chevron cho select (thay mũi tên mặc định của OS)
  const CHEVRON =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="%236b7480" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    );

  const A = "#ce7a58"; // accent
  const AD = "#b25f3d"; // accent đậm

  const STYLES = `
  .gv-launch{display:inline-flex;align-items:center;gap:9px;margin-top:14px;
    padding:11px 20px;border:0;border-radius:10px;cursor:pointer;
    font:600 14.5px/1 inherit;color:#fff;
    background:linear-gradient(135deg,${A},${AD});
    box-shadow:0 4px 14px rgba(178,95,61,.30);transition:transform .12s ease,box-shadow .12s ease}
  .gv-launch:hover{transform:translateY(-1px);box-shadow:0 7px 18px rgba(178,95,61,.36)}
  .gv-launch:active{transform:translateY(0)}
  .gv-launch .gv-ico{width:18px;height:18px}
  .gv-ico{width:18px;height:18px;flex:0 0 auto}

  .gv-card{--a:${A};box-sizing:border-box;margin:20px 0 28px;background:#fff;
    border:1px solid #ece3dd;border-radius:14px;
    box-shadow:0 10px 30px rgba(60,40,30,.08);overflow:hidden;
    font-family:inherit;color:#2b3138;animation:gvIn .22s ease}
  @keyframes gvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .gv-card *{box-sizing:border-box}
  .gv-card .gv-head{position:relative;padding:20px 22px;
    background:linear-gradient(135deg,#fbf4f0,#f7ece5);border-bottom:1px solid #f0e4dc}
  .gv-card .gv-head h2{margin:0;font:700 19px/1.3 inherit;color:#8a4b30}
  .gv-card .gv-head p{margin:7px 40px 0 0;font-size:13.5px;line-height:1.55;color:#7d6b61}
  .gv-close{position:absolute;top:14px;right:14px;width:30px;height:30px;border:0;border-radius:8px;
    background:rgba(138,75,48,.08);color:#8a4b30;font-size:19px;line-height:1;cursor:pointer;
    display:grid;place-items:center;transition:background .12s}
  .gv-close:hover{background:rgba(138,75,48,.16)}

  .gv-body{padding:20px 22px 6px}
  .gv-sec+.gv-sec{margin-top:20px}
  .gv-sec-title{display:flex;align-items:center;gap:9px;margin:0 0 14px;
    font:700 12px/1 inherit;letter-spacing:.6px;text-transform:uppercase;color:#5f5149}
  .gv-sec-title::before{content:"";width:4px;height:15px;border-radius:3px;background:var(--a)}

  .gv-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px 16px}
  .gv-col-12{grid-column:1 / -1}
  .gv-field{display:flex;flex-direction:column}
  .gv-label{margin-bottom:7px;font:600 13px/1.3 inherit;color:#3b424a}
  /* Cặp ô nửa-hàng đứng cạnh nhau trong cùng .gv-grid row — nếu nhãn một ô
     dài hơn xuống 2 dòng còn ô kia 1 dòng, control hai bên sẽ lệch nhau theo
     chiều dọc. Khoá trước chiều cao 2 dòng cho mọi nhãn nửa-hàng để control
     luôn thẳng hàng bất kể nhãn ngắn hay dài. */
  .gv-col:not(.gv-col-12) .gv-label{min-height:36px}
  .gv-req{color:#d4553f;font-weight:700}

  .gv-control{width:100%;font:400 15px/1.4 inherit !important;color:#2b3138 !important;
    background:#fff !important;border:1.5px solid #e2e6ea !important;border-radius:10px !important;
    padding:11px 13px !important;height:auto !important;box-shadow:none !important;
    transition:border-color .14s,box-shadow .14s;-webkit-appearance:none;appearance:none;outline:none}
  .gv-control::placeholder{color:#aab2bb}
  .gv-control:hover{border-color:#d2d8de !important}
  .gv-control:focus{border-color:var(--a) !important;box-shadow:0 0 0 3.5px rgba(206,122,88,.15) !important}
  .gv-textarea{min-height:84px;resize:vertical}

  .gv-select-wrap{position:relative}
  .gv-select{padding-right:40px !important;cursor:pointer;
    background-image:url("${CHEVRON}") !important;background-repeat:no-repeat !important;
    background-position:right 13px center !important}
  .gv-select:required:invalid{color:#aab2bb !important}
  .gv-select option{color:#2b3138}
  .gv-select option[value=""][disabled]{display:none}

  .gv-hint{margin-top:6px;font-size:12px;line-height:1.45;color:#8f857e}
  .gv-cite{display:block;margin-top:5px;font-size:11.5px;line-height:1.4;color:#8a6a5a;font-style:normal}
  .gv-cite a{color:#b25f3d;font-weight:600;text-decoration:none}
  .gv-cite a:hover{text-decoration:underline}
  .gv-legal-basis{margin:12px 22px 0;padding:12px 14px;border-radius:10px;background:#fdf8f5;border:1px solid #f0e4dc}
  .gv-legal-title{font:700 12px/1.3 inherit;color:#8a4b30;margin-bottom:6px;text-transform:uppercase;letter-spacing:.04em}
  .gv-legal-basis ul{margin:0;padding-left:18px;font-size:12.5px;line-height:1.5;color:#5c4a42}
  .gv-legal-basis li{margin:3px 0}

  .gv-uploads{margin-top:6px;display:flex;flex-direction:column;gap:11px}
  .gv-up{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:13px 15px;
    border:1.5px dashed #e0d3ca;border-radius:11px;background:#fdfaf8;transition:border-color .14s,background .14s}
  .gv-up:hover{border-color:var(--a);background:#fbf5f1}
  .gv-up.-has{border-style:solid;border-color:#cfe6d6;background:#f4fbf6}
  .gv-up .gv-ico{width:22px;height:22px;color:var(--a);flex:0 0 auto}
  .gv-up.-has .gv-uico{color:#27853b}
  .gv-uinfo{flex:1;min-width:0}
  .gv-uinfo .gv-label{margin:0 0 3px}
  .gv-tpl{display:inline-flex;align-items:center;gap:5px;margin-top:6px;font:600 12px/1.3 inherit;
    color:var(--a);text-decoration:none}
  .gv-tpl:hover{text-decoration:underline}
  .gv-tpl svg{width:13px;height:13px;flex:0 0 auto}
  .gv-ubtn{flex:0 0 auto;display:inline-flex;align-items:center;padding:9px 16px;cursor:pointer;
    white-space:nowrap;border:1.5px solid var(--a);border-radius:9px;background:#fff;color:var(--a);
    font:600 13px/1 inherit;transition:background .12s,color .12s}
  .gv-ubtn:hover{background:var(--a);color:#fff}
  .gv-ubtn input{display:none}
  .gv-fname{display:none;align-items:center;gap:6px;color:#1f7a37;font:600 13px/1.3 inherit;
    max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gv-fname svg{width:15px;height:15px;flex:0 0 auto}
  .gv-up.-has .gv-fname{display:inline-flex}
  .gv-up.-has .gv-ubtn{border-color:#cfe6d6;color:#27853b}
  .gv-up.-has .gv-ubtn:hover{background:#27853b;color:#fff}

  .gv-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;
    margin:12px 22px 0;padding:18px 0;border-top:1px solid #f0e6e0}
  .gv-submit{display:inline-flex;align-items:center;gap:8px;padding:12px 28px;border:0;border-radius:10px;
    cursor:pointer;font:700 15px/1 inherit;color:#fff;background:linear-gradient(135deg,${A},${AD});
    white-space:nowrap;flex:0 0 auto;
    box-shadow:0 4px 14px rgba(178,95,61,.28);transition:transform .12s,box-shadow .12s}
  .gv-submit:hover{transform:translateY(-1px);box-shadow:0 7px 18px rgba(178,95,61,.34)}
  .gv-ai-check{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border:1.5px solid #5a7a9a;border-radius:10px;
    cursor:pointer;font:700 14.5px/1 inherit;color:#2f5a86;background:#eef4fb;white-space:nowrap;flex:0 0 auto;
    transition:background .12s,border-color .12s,opacity .12s}
  .gv-ai-check:hover:not(:disabled){background:#e3edf8;border-color:#4a6a8a}
  .gv-ai-check:disabled,.gv-ai-check.-busy{opacity:.65;cursor:wait}
  .gv-ai-check svg{width:17px;height:17px}
  .gv-note{font-size:13px;color:#8f857e;flex:1 1 auto;min-width:0}
  .gv-done{display:flex;align-items:flex-start;gap:10px;margin:0 22px 20px;padding:13px 15px;
    border-radius:10px;background:#eef8f0;border:1px solid #cfe6d6;color:#1f6b34;font-size:13.5px;line-height:1.5}
  .gv-done svg{width:18px;height:18px;flex:0 0 auto;margin-top:1px}

  /* Cảnh báo neo tại ô — dùng chung cho tầng thuần (FE) và tầng AI (backend) */
  .gv-field.-err .gv-control{border-color:#d4553f !important;box-shadow:0 0 0 3.5px rgba(212,85,63,.13) !important}
  .gv-field.-warn .gv-control{border-color:#d69a3d !important;box-shadow:0 0 0 3.5px rgba(214,154,61,.13) !important}
  .gv-up.-err{border-color:#d4553f !important;background:#fdf4f2}
  .gv-up.-warn{border-color:#d69a3d !important;background:#fdf7ec}
  /* Cảnh báo tại field: KHÔNG khung/nền — chỉ icon + 1 dòng chữ màu, để không
     cộng dồn thành "tường box" khi nhiều field cùng có lưu ý. Viền đỏ/vàng
     trên chính ô input (.gv-field.-err/-warn ở trên) đã đủ báo "field này có
     vấn đề"; danh sách dưới đây chỉ cần nói NGẮN là vấn đề gì.
     error: đậm, icon đặc, luôn mở chi tiết. warning: nhạt hơn, icon viền
     mảnh, mặc định gọn 1 dòng — bấm "Chi tiết" mới hiện fix/căn cứ pháp lý. */
  .gv-issue-list{margin-top:6px;display:flex;flex-direction:column;gap:3px}
  /* .gv-up là flex-row (chiều ngang) — ép .gv-issue-list xuống hẳn 1 hàng
     riêng, không bị bó hẹp như một item ngang cạnh nút "Chọn tệp". */
  .gv-up .gv-issue-list{flex:0 0 100%}
  .gv-issue-row{display:flex;align-items:flex-start;gap:6px;font-size:12.5px;line-height:1.45}
  .gv-issue-row svg{width:13px;height:13px;flex:0 0 auto;margin-top:2px}
  .gv-issue-row.-error{color:#c23a26;font-weight:600}
  .gv-issue-row.-warning{color:#8a7148;font-weight:400}
  .gv-issue-row.-warning svg{opacity:.75}
  .gv-issue-msg{flex:1;min-width:0}
  .gv-issue-msg b{font-weight:700}
  /* Nhãn nguồn: dòng này do AI đọc ảnh/suy luận, không phải luật kiểm được.
     Cố ý trung tính (xám, chữ nhỏ, viền mảnh) — nó là chú thích về ĐỘ CHẮC CHẮN,
     không phải một mức nghiêm trọng thứ ba. Tô màu nó lên sẽ cạnh tranh thị giác
     với chính cảnh báo mà nó đang chú thích. */
  .gv-src-ai{display:inline-block;margin-left:6px;padding:0 5px;border:1px solid #c9c4bd;
    border-radius:9px;font-size:10.5px;line-height:15px;font-weight:600;color:#6b655d;
    background:#f6f4f1;white-space:nowrap;vertical-align:1px}

  /* Gợi ý chủ động — KHÁC HẲN cảnh báo lỗi về mặt ý nghĩa, nên khác cả về màu.
     .gv-issue nghĩa là "bạn đã sai"; gợi ý này xuất hiện TRƯỚC KHI người dân kịp
     sai. Dùng chung màu đỏ/vàng sẽ làm họ tưởng mình vừa làm hỏng gì đó. */
  .gv-nudge{position:relative;margin-top:8px;padding:11px 13px;border-radius:9px;
    font-size:12.5px;line-height:1.55;border:1px solid #ecd5ca;background:#fbf4f1;color:#7a4a34;
    animation:gv-nudge-in .18s ease-out}
  @keyframes gv-nudge-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
  .gv-nudge .gv-nudge-stat{display:block;font-weight:600;margin-bottom:3px;padding-right:20px}
  .gv-nudge .gv-eg{display:block;margin-top:6px;font-size:12px;opacity:.85}
  .gv-nudge .gv-warn{display:block;margin-top:7px;padding-top:7px;
    border-top:1px solid #ecd5ca;font-weight:500}
  .gv-nudge cite{display:block;margin-top:5px;font-style:normal;font-size:11.5px;opacity:.7}
  .gv-nudge .gv-close{position:absolute;top:7px;right:8px;width:20px;height:20px;padding:0;
    border:0;background:none;cursor:pointer;color:inherit;opacity:.5;font-size:15px;line-height:20px}
  .gv-nudge .gv-close:hover{opacity:.9}
  .gv-field.-hl .gv-control,.gv-up.-hl{border-color:#ce7a58 !important;
    box-shadow:0 0 0 3.5px rgba(206,122,88,.18) !important;transition:box-shadow .2s}

  .gv-summary{margin:0 22px 4px;padding:13px 15px;border-radius:11px;font-size:13.5px;line-height:1.5;
    border:1px solid #f2cdc5;background:#fdf1ef;color:#a23824}
  .gv-summary.-ok{border-color:#cfe6d6;background:#eef8f0;color:#1f6b34}
  .gv-summary .gv-sum-head{display:flex;align-items:center;gap:8px;font-weight:700}
  .gv-summary .gv-sum-head svg{width:17px;height:17px;flex:0 0 auto}
  .gv-summary ul{margin:9px 0 0;padding:0 0 0 3px;list-style:none;display:flex;flex-direction:column;gap:7px}
  .gv-summary li{display:flex;align-items:flex-start;gap:7px}
  .gv-summary li svg{width:14px;height:14px;flex:0 0 auto;margin-top:2px;opacity:.8}
  .gv-summary li cite{font-style:normal;opacity:.7}

  .gv-recommend{margin:0 22px 12px;padding:13px 15px;border-radius:11px;font-size:13.5px;line-height:1.55;
    border:1px solid #cfe0f2;background:#eef4fb;color:#2f5a86}
  .gv-recommend .gv-rec-head{display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:6px}
  .gv-recommend .gv-rec-head svg{width:17px;height:17px;flex:0 0 auto}
  .gv-recommend p{margin:0;white-space:pre-wrap}
  .gv-rec-field{display:flex;align-items:flex-start;gap:8px;margin-top:8px;padding:9px 11px;border-radius:9px;
    font-size:12.5px;line-height:1.5;border:1px solid #cfe0f2;background:#f6faff;color:#2f5a86}
  .gv-rec-field svg{width:15px;height:15px;flex:0 0 auto;margin-top:1px}
  .gv-rec-field b{display:block;font-weight:600;margin-bottom:2px}
  .gv-up.-rec{border-color:#9ec5e8;background:#f6faff}

  .gv-extracted{display:flex;align-items:flex-start;gap:7px;margin-top:7px;padding:8px 11px;border-radius:9px;
    font-size:12.5px;line-height:1.5;border:1px solid #dce8f4;background:#f7fafc;color:#4a5f73}
  .gv-extracted svg{width:15px;height:15px;flex:0 0 auto;margin-top:1px;opacity:.85}
  .gv-extracted b{font-weight:600;color:inherit}
  .gv-extracted.-doc{border-color:#dce8f4;background:#f7fafc;color:#4a5f73}
  .gv-extracted.-match{border-color:#cfe6d6;background:#f3faf5;color:#2d6a42}
  .gv-extracted .gv-ex-hint{display:block;margin-top:3px;font-size:11.5px;opacity:.82}

  .gv-busy{display:flex;align-items:center;gap:11px;margin:0 22px 4px;padding:13px 15px;
    border-radius:11px;border:1px solid #e6d8cd;background:#fdf8f4;color:#8a4b30;
    font-size:13.5px;line-height:1.5;font-weight:600}
  .gv-spin{width:17px;height:17px;flex:0 0 auto;border-radius:50%;
    border:2.2px solid rgba(206,122,88,.25);border-top-color:${A};animation:gvSpin .7s linear infinite}
  @keyframes gvSpin{to{transform:rotate(360deg)}}
  .gv-submit[disabled]{opacity:.55;cursor:progress;transform:none;box-shadow:none}

  @media(max-width:640px){.gv-grid{grid-template-columns:1fr}.gv-col-12{grid-column:auto}}
  `;

  function injectStyles() {
    if (document.getElementById("gv-style")) return;
    const s = document.createElement("style");
    s.id = "gv-style";
    s.textContent = STYLES;
    (document.head || document.documentElement).appendChild(s);
  }

  function citeHtml(c) {
    if (!c || !c.text) return "";
    const inner = esc(c.text);
    return c.url
      ? `<cite class="gv-cite"><a href="${esc(c.url)}" target="_blank" rel="noopener">${inner}</a></cite>`
      : `<cite class="gv-cite">${inner}</cite>`;
  }

  function legalBasisHtml(def) {
    const items = (G.citations?.resolveLegalBasis(def) || []);
    if (!items.length) return "";
    const lis = items.map((c) => `<li>${citeHtml(c)}</li>`).join("");
    return `<div class="gv-legal-basis"><div class="gv-legal-title">Căn cứ pháp lý</div><ul>${lis}</ul></div>`;
  }

  function fieldHtml(f) {
    const col = f.half ? "" : "gv-col-12";
    const req = f.required ? '<span class="gv-req">*</span>' : "";
    const attrs = [
      f.required ? "required" : "",
      f.inputmode ? `inputmode="${esc(f.inputmode)}"` : "",
      f.maxlength ? `maxlength="${esc(f.maxlength)}"` : "",
      f.pattern ? `pattern="${esc(f.pattern)}"` : "",
      f.placeholder ? `placeholder="${esc(f.placeholder)}"` : "",
      f.min !== undefined ? `min="${esc(f.min)}"` : "",
      f.max !== undefined ? `max="${esc(f.max)}"` : "",
    ].filter(Boolean).join(" ");

    let control;
    if (f.type === "select") {
      const opts = [`<option value="" disabled selected hidden>${esc(f.placeholder || "— Chọn —")}</option>`]
        .concat((f.options || []).map((o) => `<option value="${esc(o)}">${esc(o)}</option>`))
        .join("");
      control = `<div class="gv-select-wrap"><select class="gv-control gv-select" id="${esc(f.id)}" name="${esc(f.id)}" data-govi-field="${esc(f.id)}" ${f.required ? "required" : ""}>${opts}</select></div>`;
    } else if (f.type === "textarea") {
      control = `<textarea class="gv-control gv-textarea" id="${esc(f.id)}" name="${esc(f.id)}" data-govi-field="${esc(f.id)}" ${attrs}></textarea>`;
    } else {
      control = `<input class="gv-control" type="${esc(f.type)}" id="${esc(f.id)}" name="${esc(f.id)}" data-govi-field="${esc(f.id)}" ${attrs}>`;
    }
    return `<div class="gv-col ${col}"><div class="gv-field">
      <label class="gv-label" for="${esc(f.id)}">${esc(f.label)} ${req}</label>
      ${control}
      ${f.hint ? `<span class="gv-hint">${esc(f.hint)}</span>` : ""}
      ${f.citation ? citeHtml(f.citation) : ""}
    </div></div>`;
  }

  function sectionHtml(sec) {
    return `<div class="gv-sec">
      <div class="gv-sec-title">${esc(sec.title)}</div>
      <div class="gv-grid">${(sec.fields || []).map(fieldHtml).join("")}</div>
    </div>`;
  }

  function uploadHtml(u) {
    const req = u.required ? '<span class="gv-req">*</span>' : "";
    const tplHref =
      u.template &&
      typeof chrome !== "undefined" &&
      chrome.runtime &&
      chrome.runtime.getURL
        ? chrome.runtime.getURL(u.template)
        : null;
    return `<div class="gv-up" data-up="${esc(u.id)}">
      <span class="gv-uico">${ICON_UPLOAD}</span>
      <div class="gv-uinfo">
        <div class="gv-label">${esc(u.label)} ${req}</div>
        ${u.note ? `<span class="gv-hint">${esc(u.note)}</span>` : ""}
        ${u.citation ? citeHtml(u.citation) : ""}
        ${tplHref ? `<a class="gv-tpl" href="${esc(tplHref)}" download target="_blank" rel="noopener">${ICON_DOWNLOAD}Tải mẫu</a>` : ""}
      </div>
      <span class="gv-fname">${ICON_CHECK}<span data-name></span></span>
      <label class="gv-ubtn">Chọn tệp
        <input type="file" id="${esc(u.id)}" name="${esc(u.id)}" data-govi-field="${esc(u.id)}" accept="image/*,.pdf,.doc,.docx" ${u.required ? "required" : ""}>
      </label>
    </div>`;
  }

  function buildForm(def) {
    injectStyles();
    const card = document.createElement("div");
    card.id = "gv-form";
    card.className = "gv-card";
    card.innerHTML = `
      <div class="gv-head">
        <button type="button" class="gv-close" aria-label="Đóng">×</button>
        <h2>Kê khai hồ sơ — ${esc(def.procedure)}</h2>
        <p>${esc(def.intro || "")}</p>
        ${legalBasisHtml(def)}
      </div>
      <form class="gv-body" novalidate>
        ${(def.sections || []).map(sectionHtml).join("")}
        ${def.uploads && def.uploads.length ? `<div class="gv-sec"><div class="gv-sec-title">Thành phần hồ sơ</div><div class="gv-uploads">${def.uploads.map(uploadHtml).join("")}</div></div>` : ""}
        <div class="gv-actions">
          <button type="button" class="gv-ai-check" data-govi-ai-check>${ICON_INFO}<span class="gv-ai-label">Kiểm tra bằng AI</span></button>
          <button type="submit" class="gv-submit">${ICON_FORM}Nộp hồ sơ</button>
          <span class="gv-note">Bản thử nghiệm — không gửi tới cơ quan nhà nước.</span>
        </div>
      </form>`;

    // Placeholder cho select giữ màu mờ tới khi chọn
    card.querySelectorAll(".gv-select").forEach((sel) => {
      const sync = () => sel.classList.toggle("-empty", sel.value === "");
      sel.addEventListener("change", sync);
      sync();
    });

    // Tên file khi chọn — data-govi-field vẫn giữ File trên input để widget nhấc
    card.querySelectorAll('input[type="file"]').forEach((inp) => {
      inp.addEventListener("change", () => {
        const row = inp.closest(".gv-up");
        const f = inp.files && inp.files[0];
        row.classList.toggle("-has", !!f);
        const out = row.querySelector("[data-name]");
        if (out) out.textContent = f ? f.name : "";
      });
    });

    card.querySelector(".gv-close").addEventListener("click", () => card.remove());

    // Điều phối submit + soát lỗi do content.js gắn (nó có def + biết gọi backend).
    return card;
  }

  /**
   * Một Issue đến từ tầng thuần (luật tất định) hay từ LLM?
   *
   * Quy ước xuyên suốt hệ thống: MỌI luật tất định đều mang `code` ổn định
   * (`validate.js` bắt buộc, backend khai trong tool schema `report_issues`).
   * Issue do LLM nêu mà không map được về luật nào thì `code` để trống — xem
   * `govi-backend/app/schemas/common.py`. Nên thiếu `code` == do AI phán.
   *
   * Vì sao phải phân biệt trên giao diện: "Số định danh phải có đúng 12 chữ số"
   * là điều kiểm được, sai là sai. "Trên giấy tờ ghi X, bạn đang điền Y" là AI
   * đọc ảnh và CÓ THỂ đọc nhầm. Vẽ hai thứ đó giống hệt nhau là để người dân
   * tự đoán cái nào tin được — đúng thứ một sản phẩm của nhà nước không được làm.
   */
  function isAiIssue(it) {
    return !it || !it.code;
  }

  /**
   * Cập nhật hàng upload theo requiredWhen — ẩn/hiện và đánh dấu * khi điều kiện đổi.
   * values: map fieldId → giá trị ô select/text (từ content.readValues).
   */
  function syncUploads(card, def, values) {
    const V = G.validate || {};
    const applies = V.uploadApplies || (() => true);
    const required = V.isUploadRequired || ((u) => !!u.required);
    values = values || {};

    for (const u of def.uploads || []) {
      const row = card.querySelector(`[data-up="${u.id}"]`);
      if (!row) continue;
      const show = applies(u, values);
      row.hidden = !show;
      const req = show && required(u, values);
      row.classList.toggle("-req", req);
      const inp = row.querySelector('input[type="file"]');
      if (inp) {
        if (req) inp.setAttribute("required", "");
        else inp.removeAttribute("required");
      }
      const label = row.querySelector(".gv-label");
      if (label) {
        label.innerHTML = `${esc(u.label)}${req ? ' <span class="gv-req">*</span>' : ""}`;
      }
    }
  }

  /**
   * Vẽ danh sách vấn đề đã gộp của MỘT field: mỗi item một dòng mảnh (icon +
   * câu ngắn). CỐ Ý không hiện fix — chỉ nói NGẮN là vấn đề gì; citation (nếu
   * có) giúp người dân tự kiểm chứng căn cứ pháp lý.
   *
   * Dòng do AI nêu mang thêm nhãn "AI đọc được" để người dân biết mức độ chắc
   * chắn khác nhau.
   */
  function renderFieldIssueList(cont, severity, items) {
    const list = document.createElement("div");
    list.className = `gv-issue-list -${esc(severity)}`;
    list.innerHTML = items
      .map((it) => {
        const msg = it.html ? it.message : esc(it.message);
        const badge = it.ai ? `<span class="gv-src-ai">AI đọc được</span>` : "";
        const cite = it.citation ? citeHtml(it.citation) : "";
        return `<div class="gv-issue-row -${esc(severity)}">${ISSUE_ICON[severity] || ICON_ALERT}<span class="gv-issue-msg">${msg}${badge}${cite}</span></div>`;
      })
      .join("");
    cont.appendChild(list);

    // A11y: buộc cảnh báo vào chính ô nhập, nếu không người dùng trình đọc màn
    // hình chỉ nghe "Số định danh, ô nhập" mà không hề biết ô đang báo lỗi —
    // viền đỏ là tín hiệu THUẦN THỊ GIÁC. `aria-describedby` làm trình đọc đọc
    // luôn nội dung lỗi ngay sau nhãn ô; `aria-invalid` cho biết ô đang sai.
    const control = cont.querySelector("[data-govi-field]");
    if (!control) return;
    const fieldId = control.getAttribute("data-govi-field") || "";
    list.id = `gv-iss-${fieldId}`;
    control.setAttribute("aria-describedby", list.id);
    control.setAttribute("aria-invalid", severity === "error" ? "true" : "false");
  }

  /**
   * Vẽ danh sách Issue lên form đã mount. Gộp được kết quả của tầng thuần (FE)
   * lẫn tầng AI (backend) vì cả hai cùng hình dạng Issue.
   *  - issue.fieldId khớp data-govi-field → neo callout ngay dưới ô + tô viền.
   *  - issue.fieldId == null → gom lên banner tổng ở đầu form (vd: giấy tờ cần mang).
   * Xoá sạch cảnh báo cũ trước khi vẽ lại. Trả về { errors, warnings, ready }.
   */
  function renderIssues(card, issues, aiMeta, extracted, documentOk, opts, verdict) {
    clearIssues(card);
    const list = Array.isArray(issues) ? issues : [];
    const form = card.querySelector("form");
    let errors = 0;
    let warnings = 0;
    const unanchored = [];
    const docOkMap = documentOk && typeof documentOk === "object" ? documentOk : {};
    const anyDocBad = Object.values(docOkMap).some((v) => v === false);

    // Một field có thể có nhiều vấn đề (luật, LLM, đối chiếu OCR) — gom hết
    // thành MỘT bản ghi mỗi field rồi vẽ MỘT LẦN thành danh sách dòng mảnh,
    // thay vì mỗi nguồn tự vẽ khung riêng chồng lên nhau (lý do form từng
    // nhìn rối). `severity` chỉ được NÂNG lên (warning → error), không hạ.
    const fieldIssues = new Map(); // cont -> { severity, items: [{message, ai?, citation?, html?}] }
    const pushFieldIssue = (cont, severity, message, extra = {}) => {
      let rec = fieldIssues.get(cont);
      if (!rec) {
        rec = { severity, items: [] };
        fieldIssues.set(cont, rec);
      } else if (severity === "error") {
        rec.severity = "error";
      }
      rec.items.push({
        message,
        ai: !!extra.ai,
        citation: extra.citation,
        html: !!extra.html,
      });
    };
    const markSeverity = (cont, severity) => {
      if (severity === "error") {
        cont.classList.remove("-warn");
        cont.classList.add("-err");
      } else if (severity === "warning" && !cont.classList.contains("-err")) {
        cont.classList.add("-warn");
      }
    };

    for (const it of list) {
      if (isOcrMismatchIssue(it, extracted, card)) continue;

      if (it.severity === "error") errors++;
      else if (it.severity === "warning") warnings++;

      const host = it.fieldId
        ? card.querySelector(`[data-govi-field="${cssEsc(it.fieldId)}"]`)
        : null;
      if (!host) {
        unanchored.push(it);
        continue;
      }
      const cont = host.closest(".gv-field") || host.closest(".gv-up");
      if (!cont) {
        unanchored.push(it);
        continue;
      }
      pushFieldIssue(cont, it.severity, esc(it.message), {
        ai: isAiIssue(it),
        citation: it.citation,
      });
    }

    // Đối chiếu OCR lệch giá trị (verdict "mismatch") — trước đây renderExtracted
    // vẽ hẳn khung riêng ("Sai — trên giấy tờ (nguồn) ghi...") KHÔNG được tính
    // vào banner tổng, nên số "Còn N chỗ cần sửa" nói dối so với số dòng đỏ/vàng
    // thật hiện trên trang. Giờ gộp vào cùng field và tính vào warnings. Bỏ hẳn
    // phần "(nguồn)" khỏi câu — không hiện chi tiết nữa nên giữ câu ngắn nhất.
    if (extracted && typeof extracted === "object" && verdict && typeof verdict === "object") {
      for (const [fieldId, docVal] of Object.entries(extracted)) {
        if (verdict[fieldId] !== "mismatch") continue;
        const text = String(docVal || "").trim();
        if (!text) continue;
        const host = card.querySelector(`[data-govi-field="${cssEsc(fieldId)}"]`);
        if (!host) continue;
        const formVal = host.value != null ? String(host.value).trim() : "";
        if (!formVal) continue;
        const cont = host.closest(".gv-field") || host.closest(".gv-up");
        if (!cont) continue;

        const isNewField = !fieldIssues.has(cont);
        // Luôn là kết quả AI đọc ảnh — đúng chỗ dễ sai nhất, nên bắt buộc gắn nhãn.
        const message = `Trên giấy tờ ghi <b>${esc(text)}</b>, bạn đang điền <b>${esc(formVal)}</b>.`;
        pushFieldIssue(cont, "warning", message, { ai: true, html: true });
        if (isNewField) warnings++;
      }
    }

    // Vẽ: mỗi field một danh sách dòng mảnh (không khung/nền) — error đậm, icon
    // đặc; warning nhạt hơn, icon viền mảnh.
    for (const [cont, rec] of fieldIssues) {
      markSeverity(cont, rec.severity);
      renderFieldIssueList(cont, rec.severity, rec.items);
    }

    // Banner tổng ở đầu form: tình trạng chung + các issue không thuộc ô nào.
    //
    // A11y: đây là kết quả của một hành động người dùng vừa chủ động bấm, và nó
    // xuất hiện ở ĐẦU form — tức cách xa nút "Nộp hồ sơ" ở cuối. Không có vùng
    // sống thì người dùng trình đọc màn hình bấm nộp xong sẽ thấy hoàn toàn im
    // lặng và tưởng nút hỏng. `assertive` chứ không `polite`: người dân đang chờ
    // đúng câu trả lời này, cắt ngang là đúng.
    const bar = document.createElement("div");
    bar.setAttribute("role", "alert");
    bar.setAttribute("aria-live", "assertive");
    const ready = errors === 0;
    const aiRan = aiMeta && aiMeta.ran;
    if (ready && warnings === 0 && unanchored.length === 0 && !anyDocBad) {
      bar.className = "gv-summary -ok";
      const okMsg = aiRan
        ? "AI đã đọc giấy tờ — form và nội dung file ổn, xem gợi ý dưới từng mục."
        : "Soát cơ bản: không thấy lỗi — bấm «Kiểm tra bằng AI» để soát giấy tờ + form.";
      bar.innerHTML = `<div class="gv-sum-head">${ICON_CHECK}<span>${esc(okMsg)}</span></div>`;
    } else if (ready && anyDocBad) {
      bar.className = "gv-summary";
      bar.innerHTML = `<div class="gv-sum-head">${ICON_ALERT}<span>Form ổn nhưng giấy tờ tải lên còn thiếu sót — xem cảnh báo dưới ô file đính kèm.</span></div>`;
    } else {
      bar.className = "gv-summary" + (ready ? " -ok" : "");
      const head = ready
        ? `${ICON_CHECK}<span>Không còn lỗi chặn nộp${warnings ? ` — còn ${warnings} lưu ý` : ""}.</span>`
        : `${ICON_ALERT}<span>Còn ${errors} chỗ cần sửa trước khi nộp${warnings ? `, ${warnings} lưu ý` : ""}.</span>`;
      const items = unanchored
        .map(
          (it) =>
            `<li>${ISSUE_ICON[it.severity] || ICON_INFO}<span>${esc(it.message)}${
              it.fix ? ` — ${esc(it.fix)}` : ""
            }${isAiIssue(it) ? `<span class="gv-src-ai">AI đọc được</span>` : ""}${
              it.citation ? `<cite>${esc(it.citation.text || "")}</cite>` : ""
            }</span></li>`,
        )
        .join("");
      bar.innerHTML = `<div class="gv-sum-head">${head}</div>${items ? `<ul>${items}</ul>` : ""}`;
    }
    form.insertBefore(bar, form.firstChild);

    // Chỉ cuộn tới lỗi đầu tiên khi đây là một lần soát chủ động (bấm nộp/AI
    // check) — KHÔNG cuộn khi đây là soát ngầm chạy lại theo mỗi lần gõ/đổi ô
    // sau lần soát đầu, nếu không người dân đang gõ dở sẽ liên tục bị hất
    // trang lên chỗ lỗi đầu tiên.
    if (opts?.scroll !== false) {
      const firstErr = card.querySelector(".gv-field.-err, .gv-up.-err, .gv-summary:not(.-ok)");
      if (firstErr) firstErr.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    return { errors, warnings, ready };
  }

  /**
   * Gợi ý chủ động neo dưới một ô. Khác `renderIssues` ở chỗ: chỉ MỘT cái tại
   * một thời điểm, và người dân đóng được.
   *
   * `onClose` do insights.js truyền vào — ui.js không biết gì về telemetry hay
   * chuyện nhớ-đã-đóng, nó chỉ vẽ.
   */
  function renderNudge(card, insight, onClose) {
    if (!card || !insight || !insight.fieldId) return null;
    clearNudge(card);
    const host = card.querySelector(
      `[data-govi-field="${cssEsc(insight.fieldId)}"]`,
    );
    const cont = host && (host.closest(".gv-field") || host.closest(".gv-up"));
    if (!cont) return null;

    const eg = (insight.examples || []).filter(Boolean);
    const box = document.createElement("div");
    box.className = "gv-nudge";
    box.setAttribute("data-nudge-for", insight.fieldId);
    box.innerHTML = `
      <button type="button" class="gv-close" aria-label="Đóng gợi ý">×</button>
      <span class="gv-nudge-stat">${esc(insight.statPrefix || "")}</span>
      <span>${esc(insight.body || "")}</span>
      ${eg.length ? `<span class="gv-eg">Hay gặp: ${eg.map(esc).join(" · ")}</span>` : ""}
      ${insight.warning ? `<span class="gv-warn">${esc(insight.warning)}</span>` : ""}
      ${insight.citation && insight.citation.text ? `<cite>${esc(insight.citation.text)}</cite>` : ""}`;

    box.querySelector(".gv-close").addEventListener("click", () => {
      box.remove();
      if (typeof onClose === "function") onClose();
    });
    cont.appendChild(box);
    return box;
  }

  function clearNudge(card) {
    card.querySelectorAll(".gv-nudge").forEach((n) => n.remove());
  }

  /** Nháy sáng một ô trong 2 giây — nối gợi ý với ô liên quan ở xa trên trang. */
  function highlightField(card, fieldId) {
    const host = card.querySelector(`[data-govi-field="${cssEsc(fieldId)}"]`);
    const cont = host && (host.closest(".gv-field") || host.closest(".gv-up"));
    if (!cont) return;
    cont.scrollIntoView({ behavior: "smooth", block: "center" });
    cont.classList.add("-hl");
    setTimeout(() => cont.classList.remove("-hl"), 2000);
  }

  function clearIssues(card) {
    // CỐ Ý không đụng .gv-nudge: người dân bấm "Soát với Govi" không nên làm
    // biến mất gợi ý họ đang đọc dở. Hai thứ độc lập nhau.
    card
      .querySelectorAll(
        ".gv-issue-list, .gv-summary, .gv-recommend, .gv-rec-field, .gv-extracted, .gv-busy",
      )
      .forEach((n) => n.remove());
    card
      .querySelectorAll(".gv-field.-err, .gv-field.-warn, .gv-up.-err, .gv-up.-warn, .gv-up.-rec")
      .forEach((n) => n.classList.remove("-err", "-warn", "-rec"));
    // Gỡ luôn dấu vết a11y — bỏ sót chỗ này thì trình đọc màn hình còn báo ô
    // đang lỗi và trỏ tới một phần tử mô tả đã bị xoá khỏi DOM.
    card.querySelectorAll("[aria-invalid], [aria-describedby]").forEach((n) => {
      n.removeAttribute("aria-invalid");
      n.removeAttribute("aria-describedby");
    });
  }

  /**
   * Hiển thị khuyến nghị OCR: banner tổng + neo dưới từng ô upload khi khớp fieldId
   * hoặc nhãn giấy tờ trong chuỗi recommend.
   */
  function renderRecommend(card, recommend, uploads) {
    card.querySelectorAll(".gv-recommend, .gv-rec-field").forEach((n) => n.remove());
    card.querySelectorAll(".gv-up.-rec").forEach((n) => n.classList.remove("-rec"));
    if (!recommend || !String(recommend).trim()) return;

    const form = card.querySelector("form");
    if (!form) return;

    const text = String(recommend).trim();
    const parts = text.split(/\n\n+/).filter(Boolean);
    const uploadList = Array.isArray(uploads) ? uploads : [];
    const anchored = new Set();

    for (const part of parts) {
      let fieldId = null;
      let body = part;
      const colon = part.indexOf(":");
      if (colon > 0) {
        const prefix = part.slice(0, colon).trim();
        body = part.slice(colon + 1).trim();
        const match = uploadList.find((u) => {
          if (u.id === prefix) return true;
          if (u.label && (prefix.includes(u.label) || u.label.includes(prefix))) return true;
          const inp = card.querySelector(`[data-govi-field="${cssEsc(u.id)}"]`);
          const fn = inp && inp.files && inp.files[0] && inp.files[0].name;
          return fn && (prefix === fn || fn.includes(prefix) || prefix.includes(fn));
        });
        if (match) fieldId = match.id;
      }

      if (fieldId) {
        const host = card.querySelector(`[data-govi-field="${cssEsc(fieldId)}"]`);
        const cont = host && (host.closest(".gv-up") || host.closest(".gv-field"));
        if (cont) {
          cont.classList.add("-rec");
          const box = document.createElement("div");
          box.className = "gv-rec-field";
          box.setAttribute("data-rec-for", fieldId);
          box.innerHTML = `${ICON_INFO}<div><b>Govi gợi ý</b><span>${esc(body)}</span></div>`;
          cont.appendChild(box);
          anchored.add(fieldId);
          continue;
        }
      }

      // Phần không neo được → gom vào banner tổng
      if (!card.querySelector(".gv-recommend")) {
        const bar = document.createElement("div");
        bar.className = "gv-recommend";
        bar.innerHTML = `<div class="gv-rec-head">${ICON_INFO}<span>Gợi ý từ giấy tờ đã tải</span></div><p data-rec-body></p>`;
        const summary = form.querySelector(".gv-summary");
        if (summary) summary.after(bar);
        else form.insertBefore(bar, form.firstChild);
      }
      const bodyEl = card.querySelector(".gv-recommend [data-rec-body]");
      if (bodyEl) {
        const cur = bodyEl.textContent.trim();
        bodyEl.textContent = cur ? `${cur}\n\n${part}` : part;
      }
    }
  }

  /**
   * Lỗi lệch form/OCR đã có gợi ý dưới ô — không hiện thêm banner đỏ.
   * Giữ lỗi nghiêm trọng (CCCD trùng, vai trò người…).
   */
  function isCriticalIssue(it) {
    const msg = String(it.message || "");
    return /trùng CCCD|hai người khác nhau|mục 4.*mục 9|gán nhầm|sai vai trò/i.test(msg);
  }

  function isOcrMismatchIssue(it, extracted, card) {
    if (!it.fieldId || isCriticalIssue(it)) return false;
    if (String(it.fieldId).startsWith("file_")) return false;
    const msg = String(it.message || "");
    if (/≠|giấy tờ đọc|trên form là|Form ghi.*giấy tờ|OCR chưa đọc/i.test(msg)) {
      if (!extracted || !extracted[it.fieldId]) return /≠|trên form là|Form ghi.*giấy tờ/i.test(msg);
      const host = card.querySelector(`[data-govi-field="${cssEsc(it.fieldId)}"]`);
      const formVal = host && host.value != null ? String(host.value).trim() : "";
      const docVal = String(extracted[it.fieldId] || "").trim();
      if (formVal && docVal && fieldValuesDiffer(it.fieldId, formVal, docVal)) return true;
      return /≠|trên form là|Form ghi.*giấy tờ/i.test(msg);
    }
    return false;
  }

  function fieldLabelFrom(cont) {
    const lab = cont && cont.querySelector(".gv-label");
    if (!lab) return "";
    return lab.textContent.replace(/\s*\*\s*$/, "").trim();
  }

  function durationMonths(s) {
    const v = String(s || "").trim();
    const m = v.match(/(\d+)\s*th(?:á|a)ng/i);
    if (m) return parseInt(m[1], 10);
    if (/^\d+$/.test(v)) return parseInt(v, 10);
    const n = v.match(/\b(\d{1,2})\b/);
    return n ? parseInt(n[1], 10) : null;
  }

  function fieldValuesDiffer(fieldId, formVal, docVal) {
    const f = String(formVal || "").trim();
    const d = String(docVal || "").trim();
    if (!f || !d) return false;
    const digitFields = ["so_dinh_danh", "so_dinh_danh_chu_ho", "so_dien_thoai"];
    if (digitFields.includes(fieldId)) {
      const digits = (s) => String(s).replace(/\D/g, "");
      return digits(f) !== digits(d);
    }
    if (fieldId === "ngay_sinh") {
      return f !== d && f.replace(/-/g, "/") !== d.replace(/-/g, "/");
    }
    if (fieldId === "thoi_han_tam_tru") {
      const fm = durationMonths(f);
      const dm = durationMonths(d);
      if (fm != null && dm != null) return fm !== dm;
    }
    return f.toLowerCase() !== d.toLowerCase();
  }

  /** Hiển thị kết quả agent: đúng / sai / bỏ qua nếu OCR không chắc. */
  function renderExtracted(card, extracted, sources, verdict) {
    card.querySelectorAll(".gv-extracted").forEach((n) => n.remove());
    if (!extracted || typeof extracted !== "object") return;
    const srcMap = sources && typeof sources === "object" ? sources : {};
    const verdictMap = verdict && typeof verdict === "object" ? verdict : {};

    for (const [fieldId, docVal] of Object.entries(extracted)) {
      const text = String(docVal || "").trim();
      if (!text) continue;
      const v = verdictMap[fieldId];
      // "uncertain": OCR không chắc, không hiện gì. "mismatch": đã gộp vào
      // .gv-issue của field đó trong renderIssues rồi — vẽ thêm ở đây là trùng.
      if (v === "uncertain" || v === "mismatch") continue;

      const host = card.querySelector(`[data-govi-field="${cssEsc(fieldId)}"]`);
      const cont = host && host.closest(".gv-field");
      if (!cont) continue;

      const formVal = host.value != null ? String(host.value).trim() : "";
      const label = fieldLabelFrom(cont) || fieldId;
      const source = srcMap[fieldId] ? esc(srcMap[fieldId]) : "";
      const isMatch = v === "match";
      const isDocOnly = v === "doc_only" || (!formVal && text);

      const box = document.createElement("div");
      box.setAttribute("data-extracted-for", fieldId);
      let body;
      if (isMatch && formVal) {
        box.className = "gv-extracted -match";
        body = source
          ? `<span><b>Đúng</b> — ${esc(label)} khớp giấy tờ (${source}): ${esc(text)}</span>`
          : `<span><b>Đúng</b> — ${esc(label)} khớp giấy tờ: ${esc(text)}</span>`;
        box.innerHTML = `${ICON_CHECK}${body}`;
      } else if (isDocOnly) {
        box.className = "gv-extracted -doc";
        body = source
          ? `<span>Trên giấy tờ (${source}): <b>${esc(text)}</b><span class="gv-ex-hint">Bạn chưa điền — có thể lấy từ giấy tờ.</span></span>`
          : `<span>Trên giấy tờ: <b>${esc(text)}</b><span class="gv-ex-hint">Bạn chưa điền — có thể lấy từ giấy tờ.</span></span>`;
        box.innerHTML = `${ICON_INFO}${body}`;
      } else {
        box.className = "gv-extracted";
        body = source
          ? `<span>Trên giấy tờ (${source}): ${esc(text)}</span>`
          : `<span>Trên giấy tờ: ${esc(text)}</span>`;
        box.innerHTML = `${ICON_INFO}${body}`;
      }
      cont.appendChild(box);
    }
  }

  /** Gộp issues + recommend + extracted sau khi gọi AI hoặc validate local. */
  function renderValidation(card, result, uploads, aiMeta) {
    const issues = result && Array.isArray(result.issues) ? result.issues : [];
    const extracted = result && result.extracted ? result.extracted : null;
    const sources =
      result && (result.extractedSources || result.extracted_sources)
        ? result.extractedSources || result.extracted_sources
        : null;
    const verdict =
      result && (result.extractedVerdict || result.extracted_verdict)
        ? result.extractedVerdict || result.extracted_verdict
        : null;
    const documentOk =
      result && (result.documentOk || result.document_ok)
        ? result.documentOk || result.document_ok
        : null;
    const res = renderIssues(card, issues, aiMeta, extracted, documentOk, undefined, verdict);
    renderRecommend(card, result && result.recommend, uploads);
    renderExtracted(card, extracted, sources, verdict);
    return res;
  }

  function setAiBusy(card, busy) {
    const btn = card.querySelector("[data-govi-ai-check]");
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle("-busy", !!busy);
    const label = btn.querySelector(".gv-ai-label");
    if (label) label.textContent = busy ? "Đang kiểm tra..." : "Kiểm tra bằng AI";
  }

  /**
   * Khoá nút "Nộp hồ sơ" trong lúc đang gửi.
   *
   * Quan trọng hơn vẻ ngoài: chặn bấm hai lần. Nộp là thao tác GHI — bấm đúp
   * lúc mạng chậm là hai hồ sơ y hệt nhau nằm trên bàn cán bộ.
   */
  function setSubmitBusy(card, busy, label) {
    const btn = card.querySelector(".gv-submit");
    if (!btn) return;
    btn.disabled = !!busy;
    if (busy) {
      if (!btn.dataset.gvLabel) btn.dataset.gvLabel = btn.textContent.trim();
      btn.textContent = label || "Đang nộp…";
    } else if (btn.dataset.gvLabel) {
      btn.innerHTML = `${ICON_FORM}${esc(btn.dataset.gvLabel)}`;
      delete btn.dataset.gvLabel;
    }
  }

  function clearRecommend(card) {
    card.querySelectorAll(".gv-recommend, .gv-rec-field").forEach((n) => n.remove());
    card.querySelectorAll(".gv-up.-rec").forEach((n) => n.classList.remove("-rec"));
  }

  function showDone(card, msg) {
    if (card.querySelector(".gv-done")) return;
    const done = document.createElement("div");
    done.className = "gv-done";
    // Xác nhận đã nộp — kết quả cuối của cả luồng, phải được đọc lên.
    done.setAttribute("role", "status");
    done.setAttribute("aria-live", "polite");
    done.innerHTML = `${ICON_CHECK}<span>${esc(msg)}</span>`;
    card.appendChild(done);
    done.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Thoát giá trị dùng trong selector attribute (fieldId do ta kiểm soát, nhưng an toàn).
  function cssEsc(s) {
    return String(s).replace(/["\\]/g, "\\$&");
  }

  function unsupported(ma) {
    injectStyles();
    const card = document.createElement("div");
    card.id = "gv-form";
    card.className = "gv-card";
    card.innerHTML = `
      <div class="gv-head">
        <button type="button" class="gv-close" aria-label="Đóng">×</button>
        <h2>Chưa có mẫu kê khai cho thủ tục này</h2>
        <p>Mã thủ tục <b>${esc(ma || "(không rõ)")}</b> chưa được cấu hình. Bước tiếp theo: Govi đọc nội dung thủ tục ngay trên trang và tự sinh form phù hợp.</p>
      </div>`;
    card.querySelector(".gv-close").addEventListener("click", () => card.remove());
    return card;
  }

  function button(onClick) {
    const btn = document.createElement("button");
    btn.id = "gv-launch";
    btn.type = "button";
    btn.className = "gv-launch";
    btn.innerHTML = `${ICON_FORM}<span>Kê khai &amp; nộp trực tuyến với Govi</span>`;
    btn.addEventListener("click", onClick);
    return btn;
  }

  G.ui = {
    injectStyles,
    buildForm,
    syncUploads,
    unsupported,
    button,
    renderIssues,
    renderRecommend,
    renderExtracted,
    renderValidation,
    clearIssues,
    renderNudge,
    clearNudge,
    highlightField,
    clearRecommend,
    setAiBusy,
    setSubmitBusy,
    showDone,
  };
})();
