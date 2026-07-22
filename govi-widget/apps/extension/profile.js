/**
 * Hồ sơ người dùng — nạp từ backend (mô phỏng tra cứu Cơ sở dữ liệu quốc gia về
 * dân cư qua VNeID). Kết quả tìm kiếm LUÔN được cá nhân hoá theo hồ sơ này,
 * người dùng không phải bật/tắt gì.
 *
 * Luồng: đọc cache (localStorage) để có ngay -> gọi background lấy bản mới ->
 * cập nhật + thông báo cho search.js vẽ lại. Có hồ sơ mặc định phòng khi backend
 * chưa bật, để demo không "trắng".
 *
 * API:
 *   G.profile.get()      -> searchProfile (gửi thẳng sang smart-search)
 *   G.profile.getFull()  -> hồ sơ đầy đủ để hiển thị (có thể null lúc đầu)
 *   G.profile.meta()     -> { source, fetchedAt } của lần tra cứu
 *   G.profile.onUpdate(fn) -> đăng ký gọi lại khi hồ sơ về
 */
(() => {
  const G = (window.GOVI = window.GOVI || {});
  const KEY = "govi_profile_v2";

  // Hồ sơ rút gọn mặc định (khớp SmartSearchProfile) — dùng trước khi backend trả.
  const DEFAULT_SEARCH = {
    isForeigner: true,
    nationality: "Hoa Kỳ",
    ageGroup: "adult",
    hasBusiness: false,
    province: "",
  };

  let _full = null; // hồ sơ đầy đủ
  let _search = null; // bản rút gọn
  let _meta = null; // { source, fetchedAt }
  const subs = [];

  // Nạp cache để có ngay (offline-friendly).
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      _full = o.profile || null;
      _search = o.searchProfile || null;
      _meta = { source: o.source, fetchedAt: o.fetchedAt };
    }
  } catch (_) {}

  function get() {
    return _search ? { ..._search } : { ...DEFAULT_SEARCH };
  }
  function getFull() {
    return _full;
  }
  function meta() {
    return _meta;
  }
  function onUpdate(fn) {
    if (typeof fn === "function") subs.push(fn);
  }
  function notify() {
    subs.forEach((fn) => {
      try {
        fn();
      } catch (_) {}
    });
  }

  function load(citizenId) {
    try {
      chrome.runtime.sendMessage({ type: "GOVI_GET_PROFILE", citizenId }, (resp) => {
        if (chrome.runtime.lastError || !resp || !resp.ok || !resp.data) return; // giữ cache/mặc định
        const d = resp.data;
        _full = d.profile || null;
        _search = d.searchProfile || null;
        _meta = { source: d.source, fetchedAt: d.fetchedAt };
        try {
          localStorage.setItem(KEY, JSON.stringify(d));
        } catch (_) {}
        notify();
      });
    } catch (_) {}
  }

  G.profile = { get, getFull, meta, onUpdate, load, DEFAULT_SEARCH };

  load(); // tra cứu ngay khi trang mở
})();
