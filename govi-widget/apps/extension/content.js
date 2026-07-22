/**
 * Điều phối: phát hiện trang chi tiết thủ tục (SPA), chèn nút kê khai, và mount
 * form khi bấm. Render + style nằm ở ui.js; định nghĩa form ở forms.js.
 */
(() => {
  "use strict";
  const G = window.GOVI || {};

  const MAX_FILE_BYTES = 8 * 1024 * 1024;

  /** Đọc giá trị text/select (bỏ qua ô file — file đọc riêng). */
  function readValues(card) {
    const v = {};
    card.querySelectorAll("[data-govi-field]").forEach((el) => {
      if (el.type === "file") return;
      v[el.getAttribute("data-govi-field")] = (el.value || "").trim();
    });
    return v;
  }

  function pickedFileIds(card) {
    const ids = new Set();
    card.querySelectorAll('input[type="file"][data-govi-field]').forEach((inp) => {
      if (inp.files && inp.files[0]) ids.add(inp.getAttribute("data-govi-field"));
    });
    return ids;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const comma = dataUrl.indexOf(",");
        resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
      };
      reader.onerror = () => reject(new Error(`Không đọc được file “${file.name}”.`));
      reader.readAsDataURL(file);
    });
  }

  /** Thu thập file đã chọn — mã hoá base64 để gửi qua chrome.runtime.sendMessage. */
  async function readFiles(card) {
    const out = [];
    const inputs = card.querySelectorAll('input[type="file"][data-govi-field]');
    for (const inp of inputs) {
      const f = inp.files && inp.files[0];
      if (!f) continue;
      if (f.size > MAX_FILE_BYTES) {
        throw new Error(
          `File “${f.name}” quá lớn (${(f.size / 1048576).toFixed(1)}MB — tối đa ${MAX_FILE_BYTES / 1048576}MB).`,
        );
      }
      out.push({
        fieldId: inp.getAttribute("data-govi-field"),
        name: f.name,
        type: f.type || "application/octet-stream",
        base64: await fileToBase64(f),
      });
    }
    return out;
  }

  function getExtRuntime() {
    try {
      if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.sendMessage === "function") {
        return chrome.runtime;
      }
      if (typeof browser !== "undefined" && browser.runtime && typeof browser.runtime.sendMessage === "function") {
        return browser.runtime;
      }
    } catch (_) {
      /* ignore */
    }
    return null;
  }

  function formatAiError(err) {
    const msg = String(err?.message || err || "Lỗi không rõ");
    if (/sendMessage|runtime không khả dụng|Extension runtime/i.test(msg)) {
      return "Extension Govi chưa gắn đúng — vào chrome://extensions, bật Govi, bấm Reload, rồi tải lại trang thủ tục.";
    }
    if (/Receiving end does not exist|Extension context invalidated/i.test(msg)) {
      return "Extension chưa sẵn sàng — vào chrome://extensions, bấm Reload extension Govi, rồi tải lại trang thủ tục.";
    }
    if (/maximum allowed length|Message length/i.test(msg)) {
      return "File quá lớn để gửi qua extension — thử ảnh/PDF nhỏ hơn 8 MB.";
    }
    // Thông điệp hướng tới NGƯỜI DÂN, không phải lập trình viên: họ không chạy
    // được server nào cả. Việc duy nhất họ làm được là thử lại, và việc duy nhất
    // họ cần biết là dữ liệu đã điền không mất.
    if (/Failed to fetch|NetworkError|Backend trả lỗi|ECONNREFUSED|127\.0\.0\.1/i.test(msg)) {
      return "Chưa kết nối được máy chủ Govi. Bạn thử lại sau ít phút — phần đã điền vẫn còn nguyên trên trang.";
    }
    return msg;
  }

  function bgRequest(type, payload) {
    const runtime = getExtRuntime();
    if (!runtime) {
      return Promise.reject(new Error("Extension runtime không khả dụng trên trang này."));
    }
    return new Promise((resolve, reject) => {
      runtime.sendMessage({ type, ...payload }, (resp) => {
        const lastErr = runtime.lastError;
        if (lastErr) reject(new Error(lastErr.message));
        else if (!resp || !resp.ok) reject(new Error(resp?.error || "Lỗi backend"));
        else resolve(resp.data);
      });
    });
  }

  /**
   * Gửi payload + file sang service worker, tự rơi về `chrome.storage.session`
   * khi bộ file vượt trần độ dài của `sendMessage`.
   *
   * Dùng chung cho cả soát thử (`GOVI_AI_VALIDATE`) lẫn nộp thật (`GOVI_SUBMIT`) —
   * hai đường cùng một bộ dữ liệu, tách đôi thì sớm muộn cũng lệch nhau.
   */
  async function bgSendWithFiles(type, payload, files, keyPrefix) {
    const runtime = getExtRuntime();
    if (!runtime) {
      throw new Error("Extension runtime không khả dụng trên trang này.");
    }

    try {
      return await bgRequest(type, { payload, files });
    } catch (err) {
      const msg = String(err?.message || err);
      if (!/maximum allowed length|Message length/i.test(msg)) throw err;

      const storageKey = `${keyPrefix}_${Date.now()}`;
      await chrome.storage.session.set({ [storageKey]: { payload, files } });
      try {
        return await bgRequest(type, { storageKey });
      } catch (err2) {
        await chrome.storage.session.remove(storageKey).catch(() => {});
        throw err2;
      }
    }
  }

  const bgAiValidate = (payload, files) =>
    bgSendWithFiles("GOVI_AI_VALIDATE", payload, files, "govi_ai");
  const bgSubmit = (payload, files) =>
    bgSendWithFiles("GOVI_SUBMIT", payload, files, "govi_submit");

  /**
   * Địa chỉ backend do `background.js` giữ (hằng số `BACKEND`) — content script
   * KHÔNG tự đoán lại. Trước đây chỗ này hardcode `127.0.0.1:8000` làm giá trị
   * dự phòng, nên khi ping hỏng thì extension báo một địa chỉ không đúng với
   * địa chỉ nó thật sự gọi.
   */
  async function requireBackend() {
    const ping = await bgRequest("GOVI_PING", {});
    if (!ping || !ping.pong || !ping.health || ping.health.status !== "ok") {
      throw new Error(
        "Máy chủ Govi đang không phản hồi. Bạn thử lại sau ít phút — phần đã điền vẫn còn nguyên trên trang.",
      );
    }
    return ping.backend || null;
  }

  async function validateWithAi(def, card) {
    const runtime = getExtRuntime();
    if (!runtime) {
      throw new Error(
        "Extension runtime không khả dụng — cài Govi tại chrome://extensions, bật extension, rồi tải lại trang.",
      );
    }

    const backend = await requireBackend();
    const values = readValues(card);
    const files = await readFiles(card);
    const payload = {
      procedureId: def.code || def.procedure,
      answers: {},
      values,
    };

    const data = await bgAiValidate(payload, files);
    return { ...data, _backend: backend };
  }

  function wireForm(card, def) {
    const form = card.querySelector("form");
    if (!form) return;
    let validatedOnce = false;
    let running = false;

    const tele = G.telemetry ? G.telemetry.attach(card, def.code || def.procedure) : null;
    // Gợi ý tại chỗ: đọc gợi ý ĐÃ DUYỆT, canh lúc người dân ngập ngừng thì hiện.
    // Không gọi AI lúc chạy — nội dung nạp sẵn một lần ở đây.
    const nudge = G.insights ? G.insights.attach(card, def, tele) : null;

    const runLocal = (scroll = true) => {
      const values = readValues(card);
      G.ui.syncUploads(card, def, values);
      const issues = G.validate.local(def, values, { files: pickedFileIds(card) });
      G.ui.clearRecommend(card);
      return {
        values,
        issues,
        res: G.ui.renderIssues(card, issues, null, undefined, undefined, { scroll }),
      };
    };

    const aiBtn = card.querySelector("[data-govi-ai-check]");
    if (aiBtn) {
      aiBtn.addEventListener("click", async () => {
        if (running) return;
        validatedOnce = true;
        running = true;
        card.querySelector(".gv-done")?.remove();

        const uploadIssues = G.validate.uploads(card, def, readValues(card));
        if (uploadIssues.length) {
          G.ui.renderValidation(
            card,
            { issues: uploadIssues, recommend: null, ocrFiles: 0 },
            def.uploads,
            { ran: false },
          );
          running = false;
          return;
        }

        const values = readValues(card);
        const localIssues = G.validate.local(def, values, { files: pickedFileIds(card) });

        G.ui.setAiBusy(card, true);
        const t0 = performance.now();
        let aiResult = null;
        try {
          aiResult = await validateWithAi(def, card);
        } catch (err) {
          G.ui.renderValidation(
            card,
            {
              issues: localIssues.concat([
                {
                  fieldId: null,
                  severity: "error",
                  message: "Không gọi được AI kiểm tra.",
                  fix: formatAiError(err),
                },
              ]),
              recommend: null,
              ocrFiles: 0,
            },
            def.uploads,
            { ran: false, error: formatAiError(err) },
          );
          G.ui.setAiBusy(card, false);
          running = false;
          return;
        } finally {
          G.ui.setAiBusy(card, false);
        }

        const ocrFiles = Number(aiResult?.ocrFiles ?? aiResult?.ocr_files ?? 0);
        const merged = localIssues.concat(Array.isArray(aiResult?.issues) ? aiResult.issues : []);
        const ms = Math.round(performance.now() - t0);
        const backend = aiResult?._backend || null;
        const res = G.ui.renderValidation(
          card,
          {
            issues: merged,
            recommend: aiResult?.recommend ?? null,
            ocrFiles,
            extracted: aiResult?.extracted ?? {},
            extractedSources: aiResult?.extractedSources ?? aiResult?.extracted_sources ?? {},
            extractedVerdict: aiResult?.extractedVerdict ?? aiResult?.extracted_verdict ?? {},
            documentOk: aiResult?.documentOk ?? aiResult?.document_ok ?? {},
          },
          def.uploads,
          { ran: true, ocrFiles, backend, ms, verified: true },
        );
        running = false;
        if (tele) tele.validateRun(merged, res.ready);
      });
    }

    /**
     * NỘP HỒ SƠ — đường duy nhất giấy tờ của người dân rời khỏi máy họ.
     *
     * Cố ý đòi một cú bấm rõ ràng: soát bằng AI ở nút bên cạnh là soát thử,
     * không lưu gì. Bấm nút này mới là gửi đi và ghi vào sổ để cán bộ mở ra xem.
     * Tuyệt đối không tự động nộp sau khi soát xong — người dân phải là người
     * quyết định giấy tờ của mình đi đâu.
     *
     * Tầng soát thuần chặn trước để không tốn một vòng mạng cho hồ sơ còn thiếu
     * ô bắt buộc; backend vẫn soát lại (nó không tin client).
     */
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (running) return;
      validatedOnce = true;
      // Đã có cảnh báo thật rồi → thôi gợi ý chủ động, đừng chồng hai lớp lên nhau.
      if (nudge) nudge.validated();
      card.querySelector(".gv-done")?.remove();

      const { values, issues, res } = runLocal();
      if (tele) tele.validateRun(issues, res.ready);
      if (!res.ready) return;

      const uploadIssues = G.validate.uploads(card, def, readValues(card));
      if (uploadIssues.length) {
        G.ui.renderValidation(
          card,
          { issues: uploadIssues, recommend: null, ocrFiles: 0 },
          def.uploads,
          { ran: false },
        );
        return;
      }

      running = true;
      G.ui.setSubmitBusy(card, true, "Đang nộp hồ sơ…");
      try {
        const files = await readFiles(card);
        const receipt = await bgSubmit(
          { procedureId: def.code || def.procedure, values, answers: {} },
          files,
        );

        const aiIssues = Array.isArray(receipt?.issues) ? receipt.issues : [];
        if (aiIssues.length) {
          G.ui.renderValidation(
            card,
            { issues: aiIssues, recommend: receipt?.recommend ?? null, ocrFiles: files.length },
            def.uploads,
            { ran: receipt?.aiScanned !== false, verified: true },
          );
        }

        if (tele) tele.handoff();
        G.ui.showDone(
          card,
          receipt?.aiScanned === false
            ? // Nói thật: hồ sơ đã vào sổ nhưng CHƯA được AI đọc. Im lặng ở đây là
              // để người dân tưởng đã soát và sạch.
              "Đã nộp hồ sơ. Lần này Govi chưa đọc được giấy tờ bằng AI, nên cán bộ sẽ soát thủ công."
            : aiIssues.length
              ? "Đã nộp hồ sơ. Govi có một vài lưu ý ở trên — cán bộ sẽ thấy chúng khi duyệt."
              : "Đã nộp hồ sơ, AI không thấy lỗi nào. Cán bộ sẽ tiếp nhận và duyệt.",
        );
      } catch (err) {
        G.ui.renderValidation(
          card,
          {
            issues: [
              {
                fieldId: null,
                severity: "error",
                message: "Chưa nộp được hồ sơ.",
                fix: formatAiError(err),
              },
            ],
            recommend: null,
            ocrFiles: 0,
          },
          def.uploads,
          { ran: false, error: formatAiError(err) },
        );
      } finally {
        G.ui.setSubmitBusy(card, false);
        running = false;
      }
    });

    let scheduled = false;
    form.addEventListener("input", () => {
      if (!validatedOnce || scheduled || running) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (running) return;
        card.querySelector(".gv-done")?.remove();
        runLocal(false);
      });
    });
    form.addEventListener("change", () => {
      if (!validatedOnce || running) return;
      card.querySelector(".gv-done")?.remove();
      runLocal(false);
    });

    G.ui.syncUploads(card, def, readValues(card));
  }

  function findLegacyTitleEl() {
    return (
      Array.from(document.querySelectorAll("h1.main-title")).find(
        (el) => el.textContent.trim().length > 0,
      ) || null
    );
  }

  function findPortalTitleEl() {
    return (
      Array.from(document.querySelectorAll("main h3")).find(
        (el) => el.textContent.trim().length > 0,
      ) || null
    );
  }

  function xpathEl(expr) {
    try {
      return document.evaluate(
        expr,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      ).singleNodeValue;
    } catch (_) {
      return null;
    }
  }

  function maThuTucFromPortalTable() {
    const label = xpathEl('//div[normalize-space(text())="Mã thủ tục"]');
    const val = label && label.nextElementSibling;
    return val ? val.textContent.trim() : "";
  }

  function maThuTuc() {
    const fromUrl = new URLSearchParams(location.search).get("ma_thu_tuc");
    return fromUrl || maThuTucFromPortalTable();
  }

  function mountCard(ma) {
    const def = G.forms && G.forms[ma];
    const card = def ? G.ui.buildForm(def) : G.ui.unsupported(ma);
    if (def) wireForm(card, def);
    return card;
  }

  function existingForm() {
    const card = document.getElementById("gv-form");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    return !!card;
  }

  function openFormLegacy(title) {
    const head = title.closest(".head") || document.querySelector(".section-cong-dan .head");
    if (!head || existingForm()) return;
    const card = mountCard(maThuTuc());
    head.parentNode.insertBefore(card, head.nextSibling);
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openFormPortal(title) {
    if (existingForm()) return;
    const row = title.closest(".flex.flex-row") || title.parentElement;
    const anchor = document.getElementById("gv-launch-wrap") || row;
    if (!anchor || !anchor.parentNode) return;
    const card = mountCard(maThuTuc());
    anchor.parentNode.insertBefore(card, anchor.nextSibling);
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openForm() {
    const legacyTitle = findLegacyTitleEl();
    if (legacyTitle) return openFormLegacy(legacyTitle);
    const portalTitle = findPortalTitleEl();
    if (portalTitle) return openFormPortal(portalTitle);
  }

  function ensureButtonLegacy(title) {
    const holder = title.closest(".pull-left") || title.parentElement;
    if (!holder || document.getElementById("gv-launch")) return;
    G.ui.injectStyles();
    holder.appendChild(G.ui.button(openForm));
  }

  function ensureButtonPortal(title) {
    if (document.getElementById("gv-launch")) return;
    const row = title.closest(".flex.flex-row") || title.parentElement;
    if (!row || !row.parentNode) return;
    G.ui.injectStyles();
    const wrap = document.createElement("div");
    wrap.id = "gv-launch-wrap";
    wrap.appendChild(G.ui.button(openForm));
    row.parentNode.insertBefore(wrap, row.nextSibling);
  }

  function ensureButton() {
    const legacyTitle = findLegacyTitleEl();
    if (legacyTitle) return ensureButtonLegacy(legacyTitle);
    const portalTitle = findPortalTitleEl();
    if (portalTitle) return ensureButtonPortal(portalTitle);
  }

  /**
   * Đến từ một thẻ Govi Radar (`#govi-radar=<slug>`) thì mở form luôn, khỏi bắt
   * người dân bấm thêm một nhịp nữa. Đây là chỗ khép vòng: Radar nhắc → bấm →
   * form kê khai đã mở sẵn, đúng thủ tục.
   *
   * Chỉ mở MỘT LẦN cho mỗi lần điều hướng: người dân đóng form rồi thì tôn trọng.
   */
  const fromRadar = location.hash.includes("govi-radar=");
  let radarOpened = false;
  function autoOpenFromRadar() {
    if (!fromRadar || radarOpened) return;
    if (!document.getElementById("gv-launch") && !document.getElementById("gv-launch-wrap")) return;
    radarOpened = true;
    openForm();
  }

  /**
   * Tour bề mặt "detail" — chạy MỘT LẦN, ngay khi nút đã nằm trên trang thật.
   *
   * Bước 2 và 3 trỏ vào form, mà form chỉ tồn tại SAU khi bước 1 bấm nút — nên
   * chúng mang `gvDeferred` để tour.js đừng lọc mất lúc dựng, và bước 1 tự lái
   * (`onNextClick`) thay vì để driver.js nhảy bước ngay.
   */
  let tourTried = false;
  function maybeTour() {
    if (tourTried || !G.tour) return;
    tourTried = true;
    G.tour.start({
      surface: "detail",
      steps: () => [
        {
          element: "#gv-launch",
          popover: {
            title: "Đây là Govi",
            description:
              "Govi vừa thêm nút này vào trang gốc của Cổng Dịch vụ công. " +
              "Trang chi tiết thủ tục vốn chỉ để đọc — Govi biến nó thành chỗ kê khai được.",
            nextBtnText: "Xem thử",
            showButtons: ["next", "close"],
            onNextClick: async (_el, _step, { driver }) => {
              document.getElementById("gv-launch")?.click();
              // Form mount xong mới đi tiếp; quá hạn thì dừng tour ở đây chứ
              // không nhảy sang bước trỏ vào phần tử không có.
              const form = await G.tour.waitFor("#gv-form", 8000);
              if (!form) return driver.destroy();
              driver.moveNext();
            },
          },
        },
        {
          element: "#gv-form",
          gvDeferred: true,
          popover: {
            title: "Kê khai ngay tại đây",
            description:
              "Form hiện thẳng trong trang. Bạn không rời cổng, không cài thêm ứng dụng, " +
              "không phải gõ lại những gì cổng đã biết.",
          },
        },
        {
          element: "#gv-form .gv-submit",
          gvDeferred: true,
          popover: {
            title: "Soát trước khi nộp",
            description:
              "Bấm nút này, Govi soát hai tầng: luật tất định bắt lỗi định dạng và giấy tờ " +
              "còn thiếu, còn AI đọc ảnh giấy tờ bạn tải lên để đối chiếu. Cảnh báo neo ngay " +
              "tại ô sai, kèm cách sửa và căn cứ pháp lý.",
          },
        },
      ],
    });
  }

  // Đổi thủ tục → gỡ nút + form cũ để dựng lại cho thủ tục mới.
  let currentMa = maThuTuc();
  function tick() {
    const ma = maThuTuc();
    if (ma !== currentMa) {
      currentMa = ma;
      document.getElementById("gv-form")?.remove();
      document.getElementById("gv-launch")?.remove();
      document.getElementById("gv-launch-wrap")?.remove();
      radarOpened = false; // thủ tục khác thì cho mở lại
    }
    ensureButton();
    autoOpenFromRadar();
  }

  // Theo đúng quy ước của ui.js / insights.js / radar.js: gắn phần dùng lại được
  // lên namespace GOVI. Ở đây là để test jsdom dựng form rồi nối sự kiện mà không
  // phải giả lập cả một trang cổng — xem tests/submit.test.mjs.
  G.content = { wireForm };

  // Cổng là SPA: lúc content script chạy, tiêu đề thủ tục thường chưa render.
  // MutationObserver bắt được phần lớn trường hợp; poll là lưới an toàn cho lúc
  // DOM đã yên TRƯỚC khi observer kịp gắn (không có mutation nào để bắt nữa).
  //
  // Poll dừng theo ĐIỀU KIỆN — đã chèn được nút — chứ không theo hạn giờ cứng.
  // Trước đây poll bị cắt sau 30s: trang render chậm hơn thế thì mất nút vĩnh
  // viễn, và reload cũng không cứu vì đồng hồ chạy lại từ đầu. Đổi thủ tục làm
  // nút biến mất (tick gỡ nút cũ) thì poll tự bật lại.
  //
  // Không hard-stop, nhưng giãn nhịp sau 30s để trang nào không bao giờ mount
  // được nút cũng không phải trả giá 600ms/lần mãi mãi.
  const POLL_FAST = 600;
  const POLL_SLOW = 2500;
  const BACKOFF_AFTER = 30000;

  let pollId = null;
  let pollEvery = 0;
  let waitingSince = 0;

  const mounted = () =>
    !!(document.getElementById("gv-launch") || document.getElementById("gv-launch-wrap"));

  function stopPoll() {
    if (pollId === null) return;
    clearInterval(pollId);
    pollId = null;
    pollEvery = 0;
    waitingSince = 0;
  }

  function startPoll(every) {
    if (pollId !== null && pollEvery === every) return;
    if (pollId !== null) clearInterval(pollId);
    pollEvery = every;
    pollId = setInterval(sync, every);
  }

  function sync() {
    tick();
    if (mounted()) {
      stopPoll();
      // Đến từ thẻ Radar thì form đã tự mở — chen tour vào lúc đó là cắt ngang
      // một việc người dân đang chủ động làm. Để dành cho lần vào bình thường.
      if (!fromRadar) maybeTour();
      return;
    }
    if (!waitingSince) waitingSince = Date.now();
    startPoll(Date.now() - waitingSince >= BACKOFF_AFTER ? POLL_SLOW : POLL_FAST);
  }

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      sync();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  sync();
})();
