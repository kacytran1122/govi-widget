/**
 * Căn cứ pháp lý & trích dẫn field/upload — dùng chung validate.js + ui.js.
 *
 * Mọi form có ít nhất một legalBasis (explicit trong forms.js, map sinh tự động,
 * hoặc fallback theo mã thủ tục + cổng DVC).
 */
(() => {
  const G = (window.GOVI = window.GOVI || {});

  function portalUrl(code) {
    return `https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=${encodeURIComponent(code)}`;
  }

  function defaultLegalBasis(code, procedure) {
    const name = procedure || `Thủ tục ${code}`;
    return [
      {
        text: `${name} (mã ${code}) — tra cứu trên Cổng Dịch vụ công quốc gia`,
        url: portalUrl(code),
      },
    ];
  }

  /** legalBasis ưu tiên: def.legalBasis → legalBasisByCode → default. */
  function resolveLegalBasis(def) {
    if (!def) return [];
    if (def.legalBasis && def.legalBasis.length) return def.legalBasis;
    const code = def.code || "";
    const map = G.legalBasisByCode || {};
    if (code && map[code]) return map[code];
    return defaultLegalBasis(code, def.procedure);
  }

  function lookupFieldDef(def, fieldId) {
    if (!def || !fieldId) return null;
    for (const sec of def.sections || []) {
      for (const f of sec.fields || []) {
        if (f.id === fieldId) return f;
      }
    }
    return (def.uploads || []).find((u) => u.id === fieldId) || null;
  }

  function lookupCitation(def, fieldId) {
    return lookupFieldDef(def, fieldId)?.citation || null;
  }

  G.citations = { resolveLegalBasis, lookupCitation };
})();
