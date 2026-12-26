/**
 * Bôi chọn trích dẫn văn bản pháp luật → nút AI + ghi chú bám sát vùng bôi.
 */
(() => {
  "use strict";

  const CITATION_RE =
    /(?:Thông tư liên tịch|Văn bản hợp nhất|Nghị định|Nghị quyết|Quyết định|Pháp lệnh|Công văn|Thông tư|Chỉ thị|Kết luận|Hiến pháp|Luật)(?:\s+số)?\s*(?:\d+\/\d{4}\/[\w\-]+|\d+\/QĐ[\-\w]+|\d+\/QH\d+)/gi;

  const A = "#ce7a58";
  const AD = "#b25f3d";

  let anchorEl = null;
  let activeCitation = "";
  let activeContext = "";
  let anchorRect = null;

  function injectStyles() {
    if (document.getElementById("gv-legal-styles")) return;
    const st = document.createElement("style");
    st.id = "gv-legal-styles";
    st.textContent = `
      .gv-legal-anchor{position:fixed;z-index:2147483647;display:flex;flex-direction:column;
        align-items:flex-start;gap:0;max-width:min(340px,calc(100vw - 20px));pointer-events:auto;
        animation:gvLegalIn .14s ease;font-family:inherit}
      @keyframes gvLegalIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
      .gv-legal-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border:0;
        border-radius:8px;cursor:pointer;font:600 12px/1.2 inherit;color:#fff;white-space:nowrap;
        background:linear-gradient(135deg,${A},${AD});box-shadow:0 4px 14px rgba(178,95,61,.28)}
      .gv-legal-btn:hover{filter:brightness(1.04)}
      .gv-legal-note{margin-top:6px;width:100%;background:#fff;border:1px solid #e8ddd6;
        border-radius:12px;box-shadow:0 10px 28px rgba(50,35,28,.14);color:#2b3138;
        max-height:min(52vh,420px);overflow:auto;position:relative}
      .gv-legal-note.solo{margin-top:0}
      .gv-legal-note::before{content:"";position:absolute;top:-5px;left:18px;width:10px;height:10px;
        background:#fbf4f0;border-left:1px solid #e8ddd6;border-top:1px solid #e8ddd6;transform:rotate(45deg)}
      .gv-legal-note.above::before{top:auto;bottom:-5px;border-left:0;border-top:0;
        border-right:1px solid #e8ddd6;border-bottom:1px solid #e8ddd6}
      .gv-legal-note .hd{display:flex;align-items:flex-start;gap:8px;padding:11px 12px 8px;
        background:linear-gradient(135deg,#fbf4f0,#f7ece5);border-bottom:1px solid #f0e4dc;
        border-radius:12px 12px 0 0}
      .gv-legal-note .hd h3{margin:0;font:700 13px/1.35 inherit;color:#8a4b30;flex:1}
      .gv-legal-note .x{border:0;background:rgba(138,75,48,.1);color:#8a4b30;width:26px;height:26px;
        border-radius:7px;cursor:pointer;font-size:16px;line-height:1;flex:0 0 auto}
      .gv-legal-note .bd{padding:11px 12px 12px;font-size:13px;line-height:1.55}
      .gv-legal-note .bd p{margin:0 0 8px}
      .gv-legal-note ul{margin:0 0 8px;padding-left:16px}
      .gv-legal-note li{margin:3px 0}
      .gv-legal-note .src{display:flex;flex-direction:column;gap:4px;margin-top:6px}
      .gv-legal-note .src a{color:${AD};font-weight:600;text-decoration:none;font-size:12.5px}
      .gv-legal-note .src a:hover{text-decoration:underline}
      .gv-legal-note .meta{margin-top:6px;padding:7px 9px;border-radius:7px;background:#fdf6f2;
        border:1px solid #f0e0d6;color:#7d6b61;font-size:12px;line-height:1.45}
      .gv-legal-note .loading{padding:16px 14px;font-size:12.5px;color:#7d6b61;text-align:left}
    `;
    document.documentElement.appendChild(st);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
    );
  }

  function extractCitation(text) {
    CITATION_RE.lastIndex = 0;
    const m = text.match(CITATION_RE);
    return m && m[0] ? m[0].trim() : "";
  }

  /** Chỉ khớp trích dẫn nằm trong vùng bôi — không quét đoạn văn xung quanh. */
  function findCitationInSelection() {
    return extractCitation(window.getSelection()?.toString() || "");
  }

  function selectionContext(range) {
    try {
      const node = range.commonAncestorContainer;
      const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      const block = el && el.closest ? el.closest("p, li, td, div, section, article") : el;
      return (block && block.textContent ? block.textContent : el?.textContent || "").trim().slice(0, 2000);
    } catch (_) {
      return "";
    }
  }

  function hideAll() {
    if (anchorEl) anchorEl.remove();
    anchorEl = null;
    anchorRect = null;
  }

  function positionAnchor() {
    if (!anchorEl || !anchorRect) return;
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = anchorEl.offsetWidth || 280;
    const h = anchorEl.offsetHeight || 44;
    const rect = anchorRect;

    let left = rect.left + Math.max(0, rect.width - w);
    left = Math.max(pad, Math.min(vw - w - pad, left));

    let top = rect.bottom + 6;
    let above = false;
    if (top + h > vh - pad) {
      top = rect.top - h - 6;
      above = true;
    }
    top = Math.max(pad, Math.min(vh - h - pad, top));

    anchorEl.style.left = `${left}px`;
    anchorEl.style.top = `${top}px`;

    const note = anchorEl.querySelector(".gv-legal-note");
    if (note) note.classList.toggle("above", above);
  }

  function ensureAnchor(rect) {
    injectStyles();
    anchorRect = rect;
    if (!anchorEl) {
      anchorEl = document.createElement("div");
      anchorEl.className = "gv-legal-anchor";
      anchorEl.addEventListener("mousedown", (e) => e.stopPropagation());
      document.body.appendChild(anchorEl);
    }
    positionAnchor();
    return anchorEl;
  }

  function showToolbar(rect, citation) {
    hideAll();
    activeCitation = citation;
    const root = ensureAnchor(rect);
    root.dataset.goviCitation = citation;
    root.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gv-legal-btn";
    btn.textContent = "✦ Giải thích AI";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onExplainClick();
    });
    root.appendChild(btn);
    requestAnimationFrame(positionAnchor);
  }

  function isNoteOpen() {
    return !!anchorEl?.querySelector(".gv-legal-note");
  }

  function showNote(html, loading) {
    if (!anchorEl || !anchorRect) return;
    const root = anchorEl;
    root.innerHTML = "";

    const note = document.createElement("div");
    note.className = "gv-legal-note solo";
    note.innerHTML = loading
      ? `<div class="loading">Đang tra cứu ${esc(activeCitation)}…</div>`
      : html;
    root.appendChild(note);

    const close = note.querySelector(".x");
    if (close) {
      close.addEventListener("click", (e) => {
        e.stopPropagation();
        hideAll();
        window.getSelection()?.removeAllRanges();
      });
    }

    requestAnimationFrame(positionAnchor);
  }

  function bgRequest(type, payload) {
    return new Promise((resolve, reject) => {
      if (!chrome?.runtime?.sendMessage) {
        reject(new Error("Extension runtime không khả dụng."));
        return;
      }
      chrome.runtime.sendMessage({ type, ...payload }, (resp) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else if (!resp?.ok) reject(new Error(resp?.error || "Lỗi backend"));
        else resolve(resp.data);
      });
    });
  }

  async function onExplainClick() {
    if (!anchorRect) return;
    const citation = (
      anchorEl?.dataset?.goviCitation ||
      activeCitation ||
      ""
    ).trim();
    if (!citation) {
      showNote(
        `<div class="hd"><h3>Lỗi</h3><button type="button" class="x">×</button></div>
         <div class="bd"><p>Bôi lại trích dẫn đầy đủ (vd: Nghị định 08/2020/NĐ-CP).</p></div>`,
        false,
      );
      return;
    }
    activeCitation = citation;
    showNote("", true);
    try {
      const data = await bgRequest("GOVI_LEGAL_EXPLAIN", {
        citation: activeCitation,
        context: activeContext,
      });
      const points = (data.keyPoints || data.key_points || [])
        .map((p) => `<li>${esc(p)}</li>`)
        .join("");
      const sources = (data.sources || [])
        .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`)
        .join("");
      const html = `
        <div class="hd">
          <h3>${esc(data.citation || activeCitation)}</h3>
          <button type="button" class="x" aria-label="Đóng">×</button>
        </div>
        <div class="bd">
          <p>${esc(data.summary || "")}</p>
          ${points ? `<ul>${points}</ul>` : ""}
          ${sources ? `<div class="src"><strong>Nguồn:</strong>${sources}</div>` : ""}
          ${data.note ? `<div class="meta">${esc(data.note)}</div>` : ""}
        </div>`;
      showNote(html, false);
    } catch (err) {
      showNote(
        `<div class="hd"><h3>Lỗi</h3><button type="button" class="x">×</button></div>
         <div class="bd"><p>${esc(String(err.message || err))}</p>
         <div class="meta">Bạn thử bôi đúng dạng số hiệu văn bản, ví dụ “Nghị định 154/2024/NĐ-CP”.</div></div>`,
        false,
      );
    }
  }

  function onSelectionChange() {
    if (isNoteOpen()) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) {
      hideAll();
      return;
    }
    if (sel.rangeCount < 1) return;
    const range = sel.getRangeAt(0);
    const citation = findCitationInSelection();
    if (!citation) {
      hideAll();
      return;
    }
    activeCitation = citation;
    activeContext = selectionContext(range);
    showToolbar(range.getBoundingClientRect(), citation);
  }

  document.addEventListener("mouseup", () => setTimeout(onSelectionChange, 10));

  document.addEventListener(
    "mousedown",
    (e) => {
      if (!anchorEl) return;
      if (anchorEl.contains(e.target)) return;
      hideAll();
      window.getSelection()?.removeAllRanges();
    },
    true,
  );

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !isNoteOpen()) hideAll();
  });
})();
