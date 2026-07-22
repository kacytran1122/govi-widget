/**
 * Telemetry Form Health — ghi lại CÁCH người dân tương tác với form (không phải
 * NỘI DUNG họ điền) để dựng dashboard cải cách thủ tục. Xem docs/telemetry-spec.md.
 *
 * NGUYÊN TẮC (bất di bất dịch):
 *  1. KHÔNG bao giờ gửi giá trị người dân điền — chỉ metadata (field nào, sự kiện
 *     gì, bao lâu, MÃ lỗi). Không đọc .value gửi đi.
 *  2. Không bao giờ chặn UX — mọi thứ bọc try/catch, fire-and-forget.
 *  3. session_id ẩn danh theo PHIÊN FORM, không theo người.
 *
 * Đường gửi: content → chrome.runtime.sendMessage → background.js → backend.
 * (KHÔNG sendBeacon trực tiếp: CSP connect-src của cổng chặn; background SW không bị.)
 *
 * Chia sẻ namespace window.GOVI. Nạp TRƯỚC content.js trong manifest.
 */
(() => {
  "use strict";
  const G = (window.GOVI = window.GOVI || {});

  // Bật/tắt telemetry. Đặt false là no-op hoàn toàn.
  const CONFIG = { enabled: true, flushDelayMs: 1000, maxBatch: 50 };

  const now = () => Date.now();
  const clock = () =>
    typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
  const uuid = () =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${now()}-${Math.random().toString(16).slice(2)}`;

  const buffer = [];
  let flushTimer = null;
  /** Phiên đang hoạt động. Chỉ một form mở tại một thời điểm. */
  let active = null;

  function send(events) {
    try {
      const runtime = (globalThis.chrome ?? globalThis.browser)?.runtime;
      if (!runtime || typeof runtime.sendMessage !== "function") return;
      runtime.sendMessage({ type: "GOVI_TELEMETRY", events }, () => {
        const lastErr = runtime.lastError;
        void lastErr;
      });
    } catch (_) {
      /* extension context invalidated, v.v. — bỏ qua */
    }
  }

  function flush() {
    if (!buffer.length) return;
    const batch = buffer.splice(0, buffer.length);
    for (let i = 0; i < batch.length; i += CONFIG.maxBatch) {
      send(batch.slice(i, i + CONFIG.maxBatch));
    }
  }

  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flush();
    }, CONFIG.flushDelayMs);
  }

  /** Đẩy một event vào buffer. `extra` KHÔNG được chứa giá trị người dân điền. */
  function track(type, extra) {
    if (!CONFIG.enabled || !active) return;
    const event = {
      event_id: uuid(),
      session_id: active.sessionId,
      procedure_id: active.procedureId,
      type,
      ts: now(),
    };
    if (extra) Object.assign(event, extra);
    buffer.push(event);
    scheduleFlush();
    if (buffer.length >= CONFIG.maxBatch) flush();
  }

  // ——— Theo dõi focus của field (delegation trên card) ———
  function onFocusIn(e) {
    const fid = fieldIdOf(e.target);
    if (!fid || !active) return;
    active.focus = { fieldId: fid, at: clock(), firstInputAt: null, edits: 0 };
    active.lastFieldId = fid;
  }

  function onInput(e) {
    const f = active && active.focus;
    if (!f || fieldIdOf(e.target) !== f.fieldId) return;
    f.edits += 1;
    if (f.firstInputAt == null) f.firstInputAt = clock();
  }

  function onFocusOut(e) {
    const f = active && active.focus;
    const el = e.target;
    if (!f || fieldIdOf(el) !== f.fieldId) return;
    const meta = { empty_on_blur: (el.value || "").trim() === "" };
    if (f.firstInputAt != null) meta.first_input_ms = Math.round(f.firstInputAt - f.at);
    track("field_dwell", {
      field_id: f.fieldId,
      duration_ms: Math.round(clock() - f.at),
      edit_count: f.edits,
      meta,
    });
    active.focus = null;
  }

  function fieldIdOf(el) {
    return el && el.getAttribute ? el.getAttribute("data-govi-field") : null;
  }

  // ——— Rời trang: field_abandon (chỉ pagehide) + flush ———
  function onPageHide() {
    if (active && !active.reachedTerminal && !active.abandoned) {
      active.abandoned = true;
      track("field_abandon", {
        field_id: active.lastFieldId || null,
        meta: { reached_ready: false },
      });
    }
    flush();
  }
  function onHidden() {
    if (document.visibilityState === "hidden") flush();
  }
  window.addEventListener("pagehide", onPageHide);
  document.addEventListener("visibilitychange", onHidden);

  /**
   * Bắt đầu một phiên telemetry cho form vừa mount. Trả handle để content.js báo
   * các mốc nó biết (soát lỗi, hoàn tất). Trả null nếu telemetry tắt.
   */
  function attach(card, procedureId) {
    if (!CONFIG.enabled || !card) return null;
    active = {
      sessionId: uuid(),
      procedureId: String(procedureId || ""),
      lastFieldId: null,
      reachedTerminal: false,
      abandoned: false,
      focus: null,
    };
    track("form_open");

    card.addEventListener("focusin", onFocusIn);
    card.addEventListener("input", onInput);
    card.addEventListener("focusout", onFocusOut);

    return {
      /** Gọi mỗi lần soát: 1 validate_run + 1 field_error cho mỗi issue có ô + là error/warning. */
      validateRun(issues, ready) {
        const list = Array.isArray(issues) ? issues : [];
        track("validate_run", { meta: { issue_count: list.length, ready: !!ready } });
        for (const it of list) {
          if (!it || !it.fieldId) continue; // bỏ issue cấp hồ sơ (vd nhắc giấy tờ)
          if (it.severity !== "error" && it.severity !== "warning") continue;
          track("field_error", {
            field_id: it.fieldId,
            error_code: it.code || "llm_flag", // issue từ LLM không có code → llm_flag
            severity: it.severity,
          });
        }
        flush();
      },
      /**
       * Sự kiện gợi ý tại chỗ (insight-spec §3.5). `meta.insight_id` là UUID
       * bản ghi, KHÔNG phải nội dung — vẫn không có PII.
       *
       * `nudge_shown` bắn CẢ KHI holdout=true (lúc đó không vẽ gì): đó chính là
       * nhóm đối chứng để đo gợi ý có tác dụng thật không.
       */
      nudge(type, fieldId, extra) {
        if (type !== "nudge_shown" && type !== "nudge_dismissed") return;
        track(type, { field_id: fieldId, ...(extra || {}) });
      },
      /** Người dân qua được soát, chuyển bước nộp → terminal thành công. */
      handoff() {
        if (!active) return;
        track("form_handoff");
        active.reachedTerminal = true;
        flush();
      },
    };
  }

  G.telemetry = { attach };
})();
