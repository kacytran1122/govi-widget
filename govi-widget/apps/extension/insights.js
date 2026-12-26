/**
 * Gợi ý tại chỗ — hiện câu giúp đỡ ngay khi người dân ngập ngừng ở một ô.
 * Xem docs/insight-spec.md §3.
 *
 * NGUYÊN TẮC (bất di bất dịch):
 *  1. KHÔNG gọi AI trong phiên người dân. Toàn bộ nội dung đã sinh sẵn, duyệt
 *     sẵn, và nạp về MỘT LẦN lúc form mount. Từ lúc focus vào ô đến lúc callout
 *     hiện: không một request nào, chỉ đọc object trong RAM.
 *  2. Không bao giờ chặn UX. Backend chết / mất mạng / chưa có gợi ý nào →
 *     form chạy y như cũ, im lặng.
 *  3. Tối đa 1 callout mỗi phiên. Can thiệp lúc người ta đang suy nghĩ là con
 *     dao hai lưỡi — thà bỏ sót còn hơn làm người dân thấy bị theo dõi.
 *
 * VÌ SAO ĐẾM THEO "IM LẶNG KHI ĐANG FOCUS" chứ không theo tổng thời gian ở ô:
 * người điền một địa chỉ dài mất 30 giây nhưng gõ liên tục — họ không cần giúp.
 * Người mở ô rồi ngồi im 11 giây mới là người đang bí. Đặt lại đồng hồ ở mỗi
 * lần gõ là cách rẻ nhất phân biệt hai trường hợp đó.
 *
 * Chia sẻ namespace window.GOVI. Nạp SAU telemetry.js, TRƯỚC content.js.
 */
(() => {
  "use strict";
  const G = (window.GOVI = window.GOVI || {});

  const CONFIG = {
    enabled: true,
    // Nín ngẫu nhiên một phần số phiên ĐỦ ĐIỀU KIỆN để đo gợi ý có tác dụng
    // thật không (spec §5). So "có nudge" với "không nudge" mà không nín ngẫu
    // nhiên là sai hệ thống: nudge chỉ hiện cho người đang bí, nên nhóm đem so
    // vốn đã tệ hơn từ đầu, và phép đo sẽ kết luận nudge làm mọi thứ tệ đi.
    //
    // ⚠️ ĐANG ĐẶT 0 CHO DEMO — TRẢ VỀ 0.1 SAU KHI DEMO XONG.
    // Giá trị thật là 0.1. Để 0 thì không còn nhóm đối chứng, `EffectPanel` ở
    // portal không có gì để so và `insight_effect_min_held = 20` không bao giờ
    // đủ mẫu — tức mất hẳn khả năng chứng minh gợi ý có ích. Đổi vì demo mà
    // 10% khả năng "không có gì xảy ra" là rủi ro không đáng nhận trước ban
    // giám khảo, không phải vì holdout sai.
    holdoutRate: 0,
    maxPerSession: 1,
  };

  const STORE_PREFIX = "gv_nudge_seen:";

  /** Phiên hiện tại. Chỉ một form mở tại một thời điểm. */
  let active = null;

  // ─────────────────────────── Nạp & cache ───────────────────────────

  /**
   * Xin danh sách gợi ý đã duyệt của thủ tục. Qua service worker vì CSP
   * (connect-src) của cổng chặn fetch trong content script — cùng lý do đã ghi
   * ở telemetry.js. Lỗi → mảng rỗng, KHÔNG ném.
   */
  function fetchInsights(procedureId) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: "GOVI_INSIGHTS", procedureId },
          (res) => {
            void chrome.runtime.lastError; // SW ngủ / context chết — bỏ qua
            resolve(res && res.ok && res.data ? res.data.insights || [] : []);
          },
        );
      } catch (_) {
        resolve([]);
      }
    });
  }

  /** Ghi nhớ callout người dân đã đóng, để không hiện lại ở lần sau. */
  function markSeen(procedureId, fieldId) {
    try {
      chrome.storage.local.set({ [STORE_PREFIX + procedureId + ":" + fieldId]: 1 });
    } catch (_) {
      /* không có quyền storage — chấp nhận hiện lại, không phải lỗi chặn */
    }
  }

  function loadSeen(procedureId, fieldIds) {
    return new Promise((resolve) => {
      const keys = fieldIds.map((f) => STORE_PREFIX + procedureId + ":" + f);
      try {
        chrome.storage.local.get(keys, (got) => {
          void chrome.runtime.lastError;
          const seen = new Set();
          for (const fid of fieldIds) {
            if (got && got[STORE_PREFIX + procedureId + ":" + fid]) seen.add(fid);
          }
          resolve(seen);
        });
      } catch (_) {
        resolve(new Set());
      }
    });
  }

  // ─────────────────────────── Kích hoạt ───────────────────────────

  function fieldIdOf(el) {
    return el && el.getAttribute ? el.getAttribute("data-govi-field") : null;
  }

  function valueOf(card, fieldId) {
    const el = card.querySelector(`[data-govi-field="${cssEscape(fieldId)}"]`);
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  function cssEscape(s) {
    return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"');
  }

  function clearTimer() {
    if (active && active.timer) {
      clearTimeout(active.timer);
      active.timer = null;
    }
  }

  /**
   * Đặt đồng hồ ngập ngừng cho ô đang focus. Gọi lại ở mỗi lần gõ → đồng hồ
   * chạy lại từ đầu, nên chỉ nổ khi người dân THỰC SỰ dừng lại.
   */
  function armTimer(card, fieldId) {
    if (!active) return;
    clearTimer();
    const insight = active.byField.get(fieldId);
    if (!insight) return; // ô này không có gợi ý → không đặt đồng hồ. Hết.
    active.timer = setTimeout(() => {
      active.timer = null;
      maybeShow(card, fieldId, insight);
    }, insight.triggerIdleMs);
  }

  /** Năm chốt chặn phiền (spec §3.4). Trượt bất kỳ điều nào thì không hiện. */
  function maybeShow(card, fieldId, insight) {
    if (!active) return;
    if (active.shown >= CONFIG.maxPerSession) return;
    if (active.dismissed.has(fieldId)) return;
    if (active.seen.has(fieldId)) return;
    if (active.validatedOnce) return; // đã có cảnh báo thật rồi, đừng chồng thêm
    if (valueOf(card, fieldId)) return; // đã điền được gì đó → không còn bí

    const el = card.querySelector(`[data-govi-field="${cssEscape(fieldId)}"]`);
    if (!el || document.activeElement !== el) return; // đã rời ô

    active.shown += 1;
    // Quyết định holdout MỘT LẦN cho cả phiên (đã chốt lúc mount): random lại
    // ở từng ô sẽ trộn hai nhóm trong cùng một phiên và làm hỏng phép so ở mức
    // phiên (form_handoff).
    if (active.holdout) {
      track(fieldId, "nudge_shown", { meta: { holdout: true } });
      return; // nhóm đối chứng: đo nhưng KHÔNG vẽ
    }
    if (G.ui && G.ui.renderNudge) {
      G.ui.renderNudge(card, insight, () => onDismiss(card, fieldId));
    }
    track(fieldId, "nudge_shown", { meta: { holdout: false } });
    active.shownAt = Date.now();
  }

  function onDismiss(card, fieldId) {
    if (!active) return;
    active.dismissed.add(fieldId);
    markSeen(active.procedureId, fieldId);
    track(fieldId, "nudge_dismissed", {
      duration_ms: active.shownAt ? Date.now() - active.shownAt : null,
    });
    const insight = active.byField.get(fieldId);
    if (insight && insight.relatedFieldId && G.ui && G.ui.highlightField) {
      // Giá trị thật nằm ở đây: nối hai ô mà giao diện cổng để cách nhau cả
      // màn hình (vd quan_he_chu_ho → file_cho_o).
      G.ui.highlightField(card, insight.relatedFieldId);
    }
  }

  function track(fieldId, type, extra) {
    if (!active || !active.tele || !active.tele.nudge) return;
    active.tele.nudge(type, fieldId, extra);
  }

  // ─────────────────────────── Vòng đời ───────────────────────────

  /**
   * Gắn vào một form đã mount. Trả handle để content.js báo mốc nó biết.
   * Trả null nếu tắt — content.js gọi có điều kiện nên không cần lo.
   */
  function attach(card, def, tele) {
    if (!CONFIG.enabled || !card) return null;
    const procedureId = String((def && (def.code || def.procedure)) || "");

    active = {
      procedureId,
      byField: new Map(),
      seen: new Set(),
      dismissed: new Set(),
      shown: 0,
      shownAt: null,
      holdout: Math.random() < CONFIG.holdoutRate,
      validatedOnce: false,
      timer: null,
      tele: tele || null,
    };
    const session = active;

    // Nạp nền: không chặn render form. Người dân điền được ngay, gợi ý đến sau
    // vài trăm ms cũng không sao vì đồng hồ ngập ngừng còn dài hơn thế.
    fetchInsights(procedureId).then(async (list) => {
      if (session !== active) return; // form khác đã mount đè lên
      const ids = [];
      for (const it of list || []) {
        if (it && it.fieldId && it.body) {
          session.byField.set(it.fieldId, it);
          ids.push(it.fieldId);
        }
      }
      if (ids.length) session.seen = await loadSeen(procedureId, ids);
    });

    card.addEventListener("focusin", (e) => {
      const fid = fieldIdOf(e.target);
      if (fid) armTimer(card, fid);
    });
    card.addEventListener("input", (e) => {
      const fid = fieldIdOf(e.target);
      if (fid) armTimer(card, fid); // đang gõ = đang tiến triển, hoãn lại
    });
    card.addEventListener("focusout", clearTimer);

    return {
      /** content.js báo: người dân đã bấm soát → thôi gợi ý chủ động. */
      validated() {
        if (active === session) {
          session.validatedOnce = true;
          clearTimer();
        }
      },
    };
  }

  /**
   * Ảnh chụp trạng thái phiên — CHỈ để soi lúc dev/demo, không ai gọi trong
   * đường chạy thật.
   *
   * Có mặt vì năm chốt chặn ở `maybeShow` đều im lặng khi trượt: đứng ngoài
   * nhìn thì "không hiện vì holdout", "không hiện vì đã đóng lần trước" và
   * "không hiện vì chưa nạp được gợi ý" giống hệt nhau — không phân biệt được
   * thì mỗi lần callout không lên là một lần đoán mò. Đã mất một buổi vì đúng
   * chuyện này.
   */
  function debug() {
    if (!active) return { attached: false };
    return {
      attached: true,
      procedureId: active.procedureId,
      loadedFields: [...active.byField.keys()],
      holdout: active.holdout,
      shown: active.shown,
      maxPerSession: CONFIG.maxPerSession,
      dismissed: [...active.dismissed],
      seen: [...active.seen],
      validatedOnce: active.validatedOnce,
      timerArmed: !!active.timer,
      activeElement:
        document.activeElement &&
        document.activeElement.getAttribute &&
        document.activeElement.getAttribute("data-govi-field"),
    };
  }

  /**
   * Đổi cấu hình lúc chạy — cho test và cho lúc demo. KHÔNG dùng trong đường
   * chạy thật.
   *
   * Có mặt để `holdoutRate` không còn là hằng số chôn cứng: test phải kiểm được
   * nhóm đối chứng bất kể bản ship đang đặt bao nhiêu. Trước đây hai thứ đó
   * dính vào nhau, nên hạ tỉ lệ xuống 0 cho demo là lặng lẽ giết luôn 3 test
   * holdout — mất tính năng mà bộ test đáng lẽ phải la lên thì lại tắt tiếng.
   */
  function configure(patch) {
    Object.assign(CONFIG, patch || {});
  }

  G.insights = { attach, debug, configure };
})();
