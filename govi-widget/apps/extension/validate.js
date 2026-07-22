/**
 * Soát lỗi THUẦN ở phía extension — phản hồi tức thì ngay khi người dân gõ,
 * không cần gọi backend. Chỉ những lỗi có quy tắc rõ ràng, tất định:
 * bắt buộc, số âm, sai định dạng (căn cước, điện thoại, email, ngày).
 *
 * Đây là tầng nhẹ chạy trước; những lỗi "mờ" (đối chiếu pháp lý, mã ngành,
 * đọc ảnh giấy tờ) là việc của backend AI. Cả hai tầng cùng trả về hình dạng
 * Issue: { fieldId, severity, code, message, fix, citation? } — nên GOVI.ui vẽ
 * được kết quả của tầng nào cũng như nhau, và hai nguồn gộp thẳng vào một danh sách.
 *
 * `code` là MÃ LỖI ỔN ĐỊNH, bắt buộc với mọi luật ở tầng này. Telemetry Form Health
 * đếm theo mã này để so sánh được theo thời gian — nếu đếm theo `message` thì chỉ
 * cần sửa câu chữ là mọi thống kê lịch sử đứt đoạn. Taxonomy: docs/error-codes.md
 * (nguồn sự thật), giữ khớp với `_ISSUE_CODES` trong `validate_service.py` của backend.
 * KHÔNG đặt mã mới tuỳ tiện — thêm mã thì cập nhật cả hai nơi trên và
 * `govi-portal/features/form-health/labels.ts`, nếu không dashboard hiện mã trần.
 *
 * Data-driven: đọc thuộc tính field trong forms.js (type, required, pattern,
 * maxlength, inputmode) → thêm thủ tục mới không phải sửa file này.
 */
(() => {
  const G = (window.GOVI = window.GOVI || {});

  const DIGITS = /^\d+$/;

  function flattenFields(def) {
    const out = [];
    (def.sections || []).forEach((sec) =>
      (sec.fields || []).forEach((f) => out.push(f)),
    );
    return out;
  }

  function isValidVnPhone(raw) {
    const v = raw.replace(/[\s.-]/g, "").replace(/^\+84/, "0");
    return /^0\d{9}$/.test(v);
  }

  function isValidEmail(raw) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
  }

  /** Chấp nhận yyyy-mm-dd (input date), dd/mm/yyyy hoặc dd-mm-yyyy. */
  function parseVnDate(raw) {
    const v = raw.trim();
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(v);
    let y, m, d;
    if (iso) {
      y = +iso[1];
      m = +iso[2];
      d = +iso[3];
    } else if (dmy) {
      d = +dmy[1];
      m = +dmy[2];
      y = +dmy[3];
    } else {
      return null;
    }
    const date = new Date(Date.UTC(y, m - 1, d));
    // Chặn 31/02: JS tự cuộn sang tháng sau thay vì báo lỗi.
    if (
      date.getUTCFullYear() !== y ||
      date.getUTCMonth() !== m - 1 ||
      date.getUTCDate() !== d
    ) {
      return null;
    }
    return date;
  }

  /** Field trông như số định danh 12 chữ số (có pattern hoặc numeric+maxlength). */
  function looksLikeCccd(f) {
    if (f.pattern && /\\d\{12\}/.test(f.pattern)) return true;
    return f.inputmode === "numeric" && Number(f.maxlength) === 12;
  }

  /** Upload có áp dụng với lựa chọn hiện tại không (requiredWhen). */
  function matchesRequiredWhen(requiredWhen, values) {
    if (!requiredWhen) return true;
    const eq = requiredWhen.indexOf("=");
    if (eq < 0) return true;
    const key = requiredWhen.slice(0, eq);
    const expected = requiredWhen.slice(eq + 1);
    return String(values[key] == null ? "" : values[key]).trim() === expected;
  }

  function uploadApplies(u, values) {
    if (u.requiredWhen) return matchesRequiredWhen(u.requiredWhen, values);
    return true;
  }

  function isUploadRequired(u, values) {
    if (u.required) return true;
    if (u.requiredWhen) return matchesRequiredWhen(u.requiredWhen, values);
    return false;
  }

  /**
   * Soát tất cả field của một form. `values` là map fieldId → chuỗi.
   * `opts.now` cho phép tiêm ngày (test tất định); mặc định new Date().
   * `opts.files` là Set các fieldId đã chọn tệp — để nhắc giấy tờ còn thiếu.
   * Trả về mảng Issue.
   */
  function local(def, values, opts) {
    const now = (opts && opts.now) || new Date();
    const files = (opts && opts.files) || null;
    const issues = [];
    const push = (fieldId, severity, code, message, fix) => {
      const citation = G.citations?.lookupCitation(def, fieldId);
      issues.push({
        fieldId,
        severity,
        code,
        message,
        fix,
        ...(citation ? { citation } : {}),
      });
    };

    for (const f of flattenFields(def)) {
      const raw = (values[f.id] == null ? "" : String(values[f.id])).trim();

      if (!raw) {
        if (f.required) {
          push(
            f.id,
            "error",
            "required_missing",
            `Chưa điền “${f.label}”.`,
            `Điền “${f.label}” trước khi nộp. Ô này bắt buộc.`,
          );
        }
        continue; // các luật còn lại chỉ chạy khi có giá trị
      }

      // Số định danh 12 chữ số — báo rõ đang thừa/thiếu bao nhiêu.
      if (looksLikeCccd(f)) {
        const digits = raw.replace(/\D/g, "");
        // Tách 2 mã như rules.ts: lẫn ký tự lạ và thiếu chữ số là hai vấn đề khác
        // nhau — gộp một mã thì dashboard không biết nên sửa ô nhập hay sửa hướng dẫn.
        const hasNonDigit = !DIGITS.test(raw.replace(/\s/g, ""));
        if (digits.length !== 12 || hasNonDigit) {
          push(
            f.id,
            "error",
            hasNonDigit ? "cccd_format" : "cccd_length",
            `Số định danh phải có đúng 12 chữ số — bạn đang điền ${digits.length} chữ số.`,
            "Kiểm tra lại dãy số in trên mặt trước thẻ căn cước và điền đủ 12 chữ số, không có dấu cách hay chữ.",
          );
        }
        continue;
      }

      switch (f.type) {
        case "number": {
          const n = Number(raw.replace(/[.,\s]/g, ""));
          if (!Number.isFinite(n) || !/^-?\d+$/.test(raw.replace(/[.,\s]/g, ""))) {
            push(
              f.id,
              "error",
              "number_format",
              `“${f.label}” phải là một số.`,
              "Chỉ điền con số, không kèm chữ hay ký tự khác.",
            );
          } else if (n < 0) {
            push(
              f.id,
              "error",
              "number_negative",
              `“${f.label}” không được là số âm.`,
              "Nhập một số từ 0 trở lên.",
            );
          }
          break;
        }

        case "tel":
          if (!isValidVnPhone(raw)) {
            push(
              f.id,
              "error",
              "phone_format",
              "Số điện thoại không đúng định dạng Việt Nam.",
              "Điền 10 chữ số bắt đầu bằng số 0, ví dụ 0912345678.",
            );
          }
          break;

        case "email":
          if (!isValidEmail(raw)) {
            push(
              f.id,
              "error",
              "email_format",
              "Email không đúng định dạng.",
              "Kiểm tra lại, ví dụ ten@vidu.gov.vn.",
            );
          }
          break;

        case "date": {
          const parsed = parseVnDate(raw);
          if (!parsed) {
            push(
              f.id,
              "error",
              "date_format",
              `“${f.label}” không phải một ngày hợp lệ.`,
              "Điền theo dạng ngày/tháng/năm, ví dụ 15/03/1990.",
            );
          } else if (!f.future && parsed.getTime() > now.getTime()) {
            // f.future: ô cố ý nhận ngày tương lai (ngày dự kiến bắt đầu làm
            // việc, ngày hết hạn hộ chiếu, thời hạn tạm ngừng...) — không phải
            // lỗi gõ nhầm năm nên không sinh issue date_future.
            push(
              f.id,
              "error",
              "date_future",
              `“${f.label}” đang là một ngày trong tương lai.`,
              "Kiểm tra lại — có thể bạn gõ nhầm năm.",
            );
          }
          break;
        }

        default:
          // pattern tổng quát cho text còn lại (nếu forms.js khai)
          if (f.pattern) {
            let re = null;
            try {
              re = new RegExp("^(?:" + f.pattern + ")$");
            } catch (_) {
              re = null;
            }
            if (re && !re.test(raw)) {
              push(
                f.id,
                "error",
                "pattern_mismatch",
                `“${f.label}” chưa đúng định dạng.`,
                f.hint || "Kiểm tra lại theo hướng dẫn của ô này.",
              );
            }
          }
          break;
      }

      if (f.maxlength && raw.length > Number(f.maxlength)) {
        push(
          f.id,
          "warning",
          "too_long",
          `“${f.label}” dài hơn ${f.maxlength} ký tự cho phép.`,
          `Rút gọn còn tối đa ${f.maxlength} ký tự.`,
        );
      }
    }

    // Giấy tờ bắt buộc chưa tải lên. Cố ý là "warning" chứ không chặn: thiếu
    // file thì phần đã điền vẫn nên được soát, và tầng AI vẫn đọc được các file
    // còn lại. Chặn nộp là việc của hệ thống chuyên ngành.
    if (files) {
      for (const u of def.uploads || []) {
        if (!uploadApplies(u, values)) continue;
        if (!isUploadRequired(u, values)) continue;
        if (!files.has(u.id)) {
          push(
            u.id,
            "warning",
            "doc_required",
            `Chưa tải lên “${u.label}”.`,
            "Giấy tờ này bắt buộc trong thành phần hồ sơ — tải lên để Govi đọc và đối chiếu với phần bạn đã khai.",
          );
        }
      }
    }

    return issues;
  }

  /** Kiểm tra ô upload bắt buộc (local — HTML required không chạy khi bấm AI). */
  function uploads(card, def, values) {
    values = values || {};
    const issues = [];
    const push = (fieldId, message, fix) => issues.push({ fieldId, severity: "error", message, fix });
    for (const u of def.uploads || []) {
      if (!uploadApplies(u, values)) continue;
      if (!isUploadRequired(u, values)) continue;
      const inp = card.querySelector(`[data-govi-field="${u.id}"]`);
      const f = inp && inp.files && inp.files[0];
      if (!f) {
        push(
          u.id,
          `Chưa tải «${u.label}».`,
          "Chọn file ảnh/PDF rõ nét trước khi bấm «Kiểm tra bằng AI».",
        );
      }
    }
    return issues;
  }

  G.validate = { local, uploads, isUploadRequired, uploadApplies };
})();
