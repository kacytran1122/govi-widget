/**
 * Service worker — cầu nối content script ↔ backend Govi.
 *
 * Fetch trong service worker không bị CSP của trang cổng chặn.
 * Extension buildless — BACKEND là hằng số; đổi khi deploy hoặc dev local.
 */
// ĐỂ NGUYÊN BẢN PRODUCTION KHI COMMIT. Dev local thì đổi tạm dòng dưới nhưng
// đừng đẩy lên main: extension buildless nên hằng số này chính là thứ người dùng
// cài về — trỏ vào 127.0.0.1 là ai cài cũng không gọi được backend.
const BACKEND = "https://api.vietnamaichallenge-govi.team/api/v1";
// const BACKEND = "http://127.0.0.1:8003/api/v1"; // dev local

const VALIDATE_TIMEOUT_MS = 180000;

async function smartSearch(payload) {
  const r = await fetch(`${BACKEND}/ai/smart-search`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`backend ${r.status}`);
  return r.json();
}

async function getProfile(citizenId) {
  const q = citizenId ? `?citizen_id=${encodeURIComponent(citizenId)}` : "";
  const r = await fetch(`${BACKEND}/profile${q}`);
  if (!r.ok) throw new Error(`backend ${r.status}`);
  return r.json();
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/**
 * Đóng gói multipart theo đúng khuôn backend chờ: một part `payload` chứa JSON,
 * mỗi giấy tờ một part đặt TÊN BẰNG CHÍNH `fieldId`.
 *
 * `/ai/validate` và `/intake/submissions` nhận cùng định dạng này (backend dùng
 * chung một hàm parse), nên cả hai dùng chung hàm đóng gói — lệch một bên là
 * backend đọc không ra giấy tờ mà chẳng báo lỗi gì rõ ràng.
 */
function buildMultipart({ payload, files }) {
  const fd = new FormData();
  fd.append("payload", JSON.stringify(payload));
  for (const f of files || []) {
    const b64 = f && (f.base64 || f.data);
    if (!f || !f.fieldId || !b64) continue;
    const bytes = base64ToBytes(b64);
    const blob = new Blob([bytes], { type: f.type || "application/octet-stream" });
    fd.append(f.fieldId, blob, f.name || f.fieldId);
  }
  return fd;
}

/** Bóc thông điệp lỗi backend gửi kèm, thay vì chỉ ném "HTTP 400" cho người dân. */
async function backendError(r) {
  let detail = "";
  try {
    const err = await r.json();
    detail =
      err?.error?.message ||
      (typeof err?.detail === "string" ? err.detail : "") ||
      "";
  } catch (_) {
    /* ignore */
  }
  return new Error(detail || `Backend trả lỗi HTTP ${r.status}`);
}

/**
 * POST /intake/submissions — NỘP THẬT: backend lưu hồ sơ + giấy tờ rồi mới soát.
 *
 * Khác `/ai/validate` ở chỗ đó: validate là soát thử, không để lại gì. Nộp là
 * ghi vào sổ, cán bộ sẽ mở ra ở portal. Người dân phải chủ động bấm nút "Nộp
 * hồ sơ" mới chạy đường này — KHÔNG bao giờ tự động gửi giấy tờ của họ đi.
 */
async function submitIntake({ payload, files }) {
  const r = await fetch(`${BACKEND}/intake/submissions`, {
    method: "POST",
    body: buildMultipart({ payload, files }),
    signal: AbortSignal.timeout(VALIDATE_TIMEOUT_MS),
  });
  if (!r.ok) throw await backendError(r);
  return r.json();
}

/** POST /ai/validate — JSON hoặc multipart (payload + file theo fieldId). */
async function aiValidate({ payload, files }) {
  const fd = buildMultipart({ payload, files });
  const r = await fetch(`${BACKEND}/ai/validate`, {
    method: "POST",
    body: fd,
    signal: AbortSignal.timeout(VALIDATE_TIMEOUT_MS),
  });
  if (!r.ok) {
    let detail = "";
    try {
      const err = await r.json();
      detail =
        err?.error?.message ||
        (typeof err?.detail === "string" ? err.detail : "") ||
        "";
    } catch (_) {
      /* ignore */
    }
    throw new Error(detail || `Backend trả lỗi HTTP ${r.status}`);
  }
  return r.json();
}

/**
 * File lớn không lọt qua `sendMessage` (có trần độ dài), nên content script gửi
 * qua `chrome.storage.session` rồi chỉ chuyền khoá. Dọn khoá trong `finally` —
 * giấy tờ của người dân không nằm lại trong storage sau khi đã dùng xong.
 */
async function fromStorage(storageKey, run) {
  const bag = await chrome.storage.session.get(storageKey);
  const data = bag[storageKey];
  if (!data) throw new Error("Không đọc được dữ liệu upload tạm.");
  try {
    return await run(data);
  } finally {
    await chrome.storage.session.remove(storageKey);
  }
}

const aiValidateFromStorage = (key) => fromStorage(key, aiValidate);
const submitFromStorage = (key) => fromStorage(key, submitIntake);

async function sendTelemetry(events) {
  const r = await fetch(`${BACKEND}/telemetry/events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ events: events || [] }),
  });
  if (!r.ok) throw new Error(`backend ${r.status}`);
  return r.json();
}

async function legalExplain(payload) {
  const body = {
    citation: String(payload?.citation || "").trim(),
    context: String(payload?.context || "").trim(),
  };
  if (!body.citation) {
    throw new Error("Không đọc được trích dẫn — bôi lại văn bản (vd: Thông tư số 66/2023/TT-BCA).");
  }
  const r = await fetch(`${BACKEND}/ai/legal-explain`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) {
    let detail = "";
    try {
      const err = await r.json();
      if (typeof err?.detail === "string") {
        detail = err.detail;
      } else if (err?.error?.message) {
        detail = err.error.message;
        const ve = err.error.detail;
        if (Array.isArray(ve) && ve[0]?.msg) {
          detail = `${detail} (${ve[0].msg})`;
        }
      }
    } catch (_) {
      /* ignore */
    }
    throw new Error(detail || `Backend trả lỗi HTTP ${r.status}`);
  }
  return r.json();
}

/** Ping thật — nếu backend không chạy sẽ throw, không trả pong giả. */
async function pingBackend() {
  const url = `${BACKEND}/health`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(url, { method: "GET", signal: ctrl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const health = await r.json();
    return { pong: true, backend: BACKEND, health };
  } catch (err) {
    const reason =
      err && err.name === "AbortError"
        ? "timeout 4s"
        : String(err && err.message ? err.message : err);
    throw new Error(
      `Không kết nối được govi-backend tại ${BACKEND} (${reason}).`,
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Govi Radar — lấy danh sách việc người dân nên làm (giấy tờ sắp hết hạn, mốc
 * đời người, chính sách mới thuộc diện thụ hưởng).
 *
 * Việc đối chiếu chạy Ở SERVER; response chỉ chứa THẺ đã chưng cất — không có
 * thuộc tính hồ sơ nào. Xem docs/policy-radar-spec.md §7.1.
 *
 * `asOf` là để demo "tua thời gian" (xem thẻ đổi bậc khi tới gần hạn).
 */
async function radarSignals(params) {
  const q = new URLSearchParams();
  if (params && params.citizenId) q.set("citizen_id", params.citizenId);
  if (params && params.asOf) q.set("as_of", params.asOf);
  const qs = q.toString();
  const r = await fetch(`${BACKEND}/radar/signals${qs ? `?${qs}` : ""}`);
  if (!r.ok) throw new Error(`backend ${r.status}`);
  return r.json();
}

/**
 * Gợi ý tại chỗ — nạp MỘT LẦN mỗi thủ tục rồi cache trong service worker.
 *
 * Cache ở SW chứ không ở content script: nhiều tab / nhiều lần mở form dùng
 * chung một lượt fetch. Nội dung là bản đã duyệt, đổi rất chậm — 30 phút cũ
 * không ảnh hưởng gì, mà đổi lại người dân không phải chờ mạng lần nào.
 *
 * Lúc thử vòng "duyệt gợi ý ở portal xong xem ngay trên cổng" thì TTL này cắn:
 * lượt mở form TRƯỚC khi duyệt đã cache mảng rỗng, và F5 trang không xoá được
 * vì cache nằm trong service worker — phải reload cả extension mới hết.
 */
const INSIGHTS_TTL_MS = 30 * 60 * 1000;
const insightsCache = new Map(); // procedureId -> { at, data }

async function getInsights(procedureId) {
  const key = String(procedureId || "");
  const hit = insightsCache.get(key);
  if (hit && Date.now() - hit.at < INSIGHTS_TTL_MS) return hit.data;

  const r = await fetch(
    `${BACKEND}/insights?procedure_id=${encodeURIComponent(key)}`,
  );
  if (!r.ok) throw new Error(`backend ${r.status}`);
  const data = await r.json();
  insightsCache.set(key, { at: Date.now(), data });
  return data;
}

const HANDLERS = {
  GOVI_PING: () => pingBackend(),
  GOVI_SMART_SEARCH: (msg) => smartSearch(msg.payload),
  GOVI_INSIGHTS: (msg) => getInsights(msg.procedureId),
  GOVI_GET_PROFILE: (msg) => getProfile(msg.citizenId),
  GOVI_TELEMETRY: (msg) => sendTelemetry(msg.events),
  GOVI_LEGAL_EXPLAIN: (msg) =>
    legalExplain(
      msg.payload || { citation: msg.citation, context: msg.context },
    ),
  GOVI_AI_VALIDATE: (msg) =>
    msg.storageKey ? aiValidateFromStorage(msg.storageKey) : aiValidate(msg),
  GOVI_VALIDATE: (msg) =>
    msg.storageKey
      ? aiValidateFromStorage(msg.storageKey)
      : aiValidate({ payload: msg.payload, files: msg.files }),
  GOVI_RADAR_SIGNALS: (msg) => radarSignals(msg.params),
  GOVI_SUBMIT: (msg) =>
    msg.storageKey
      ? submitFromStorage(msg.storageKey)
      : submitIntake({ payload: msg.payload, files: msg.files }),
};

/**
 * Cài xong → mở thẳng CỔNG THẬT, không phải trang chào của Govi.
 *
 * Cố ý: mọi lập luận của Govi đứng trên chỗ "không kéo người dân rời cổng"
 * (CLAUDE.md §hướng đã chốt). Một trang welcome riêng lúc cài là tự phản bác
 * điều đó ngay giây đầu tiên người mới nhìn thấy sản phẩm. Mở đúng trang chi
 * tiết thủ tục thì cảnh đầu tiên họ thấy là Cổng Dịch vụ công — đã có Govi
 * trong đó. Tour bề mặt "detail" (tour.js) tự chạy tiếp từ đây.
 *
 * Chỉ chạy khi `reason === "install"`: cập nhật phiên bản mà cướp tab của người
 * đang làm việc là phiền, không phải giới thiệu.
 */
const FIRST_RUN_URL =
  "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8-42e3-7208-be06-b276fc806cda";

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== "install") return;
  chrome.tabs.create({ url: FIRST_RUN_URL }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const handler = msg && HANDLERS[msg.type];
  if (!handler) return;
  handler(msg)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: String(err) }));
  return true;
});
