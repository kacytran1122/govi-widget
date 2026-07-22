/**
 * Popup: tiến độ 3 bề mặt + đường tắt tới đúng trang cổng để xem bề mặt còn thiếu.
 *
 * Dùng lại `GOVI.tour` (nạp qua popup.html) thay vì chép lại state — nguồn sự
 * thật về danh sách bề mặt và khoá storage chỉ có một, ở tour.js.
 */
(() => {
  "use strict";
  const T = window.GOVI && window.GOVI.tour;

  /**
   * Trang cổng THẬT để xem từng bề mặt. Không có trang nào của Govi ở đây —
   * cùng lý do với `onInstalled` trong background.js.
   */
  const WHERE = {
    detail: {
      label: "Trang chi tiết thủ tục",
      url: "https://dichvucong.gov.vn/thu-tuc-hanh-chinh/019d2bf8-42e3-7208-be06-b276fc806cda",
    },
    search: {
      label: "Trang kết quả tìm kiếm",
      url: "https://vpcp.dichvucong.gov.vn/p/home/dvc-ket-qua-thu-tuc.html?tukhoa=đăng%20ký%20thường%20trú",
    },
    radar: {
      label: "Bất kỳ trang nào của cổng",
      url: "https://dichvucong.gov.vn/",
    },
  };

  const el = (id) => document.getElementById(id);

  function render(seen) {
    const { done, total } = T.progress(seen);
    el("bar").style.width = `${(done / total) * 100}%`;
    el("count").textContent =
      done === total
        ? `Đã xem cả ${total} tính năng.`
        : `Đã xem ${done}/${total} tính năng của Govi.`;

    const list = el("list");
    list.textContent = "";
    for (const s of T.SURFACES) {
      const li = document.createElement("li");
      const isDone = !!seen[s.id];
      li.className = isDone ? "done" : "";

      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = isDone ? "✓" : "•";
      li.appendChild(mark);

      const body = document.createElement("span");
      body.textContent = s.label;
      if (!isDone && WHERE[s.id]) {
        body.appendChild(document.createElement("br"));
        const a = document.createElement("a");
        a.className = "go";
        a.href = WHERE[s.id].url;
        a.target = "_blank";
        a.rel = "noreferrer";
        a.textContent = `Mở ${WHERE[s.id].label} →`;
        body.appendChild(a);
      }
      li.appendChild(body);
      list.appendChild(li);
    }
  }

  async function init() {
    if (!T) {
      el("count").textContent = "Không đọc được tiến độ.";
      el("reset").disabled = true;
      return;
    }
    render(await T.readSeen());

    el("reset").addEventListener("click", async () => {
      const btn = el("reset");
      btn.disabled = true;
      await T.reset();
      render(await T.readSeen());
      btn.textContent = "Đã đặt lại — mở một trang cổng để xem";
      // Bấm nhầm thì mở lại popup là dùng được tiếp; khoá nút chỉ để khỏi bấm dồn.
      setTimeout(() => {
        btn.disabled = false;
        btn.textContent = "Xem lại hướng dẫn";
      }, 2200);
    });
  }

  init();
})();
