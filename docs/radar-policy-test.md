# Kịch bản test luồng "chính sách đi tìm người"

Soi **riêng nhánh `quyen_loi`** của Govi Radar — từ lúc cán bộ công bố một chính
sách, tới lúc thẻ hiện trên chuông của đúng người dân thuộc diện, và **không**
hiện với người không thuộc diện.

Vì sao cần cô lập: Radar trộn ba nguồn tín hiệu vào chung một danh sách
(`han_giay_to`, `su_kien_doi`, `quyen_loi`). Hai nguồn đầu là **9 luật viết cứng
trong Python** và bắn theo hồ sơ, nên nhìn kết quả đầy đủ rất khó biết thẻ nào do
nhánh nào sinh ra. Tham số `?kind=` chặn ngay ở khâu dựng — nhánh không quan tâm
**không chạy chút nào**, chứ không phải chạy xong rồi lọc bỏ.

> Bộ lọc chỉ để kiểm thử. Extension không truyền `kind`, nên người dân vẫn nhận
> đủ cả ba nguồn. Đừng "tắt" hai nguồn kia bằng cách xoá code.

## 0. Chuẩn bị

```sh
cd govi-backend
.venv312/bin/uvicorn app.main:app --reload --port 8003
```

`.env` đang có `AUTH_BYPASS=true` → gọi `/policies` không cần token. Nếu bạn đã
đặt `false` thì lấy token trước:

```sh
TOKEN=$(curl -s -X POST localhost:8003/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin","password":"admin"}' | jq -r .accessToken)
# rồi thêm  -H "Authorization: Bearer $TOKEN"  vào các lệnh /policies bên dưới
```

Ba hồ sơ demo (`app/services/profile_service.py`) — chọn người theo điều kiện
bạn muốn thử:

| `citizen_id` | Ai | Đặc điểm dùng để khớp |
|---|---|---|
| `001088012345` | Trần Văn Nam, sinh 1988 | **1 hộ kinh doanh**, thường trú **Hà Nội**, có GPLX |
| `048290001234` | Michael John Carter, sinh 1990 | **người nước ngoài** (có hồ sơ xuất nhập cảnh), không hộ KD |
| `079203045678` | Nguyễn Minh Anh, sinh 2003 | sinh viên, **Bến Tre**, không hộ KD |

`as_of` cố định ngày để kết quả tất định — mọi lệnh dưới dùng `2026-07-18`.

## 1. Ghi lại trạng thái nền

**DB dev KHÔNG rỗng** — nó đã có sẵn chính sách đã công bố:

```sh
curl -s "localhost:8003/api/v1/policies?status=published" | jq -c '[.items[].slug]'
# ["pol_dang_ky_tam_tru", "pol_ho_kd_chuyendoiso"]
```

Nên đừng chờ `total: 0`. Việc cần làm là **ghi lại con số trước**, rồi so với sau:

```sh
curl -s "localhost:8003/api/v1/radar/signals?citizen_id=001088012345&as_of=2026-07-18&kind=quyen_loi" | jq '{total, signals: [.signals[].slug]}'
```

Với `001088012345` (hộ kinh doanh, Hà Nội) bạn sẽ thấy `total: 1` —
`quyen_loi:pol_ho_kd_chuyendoiso:3`. Ghi lại slug đó.

Bỏ qua bước này là bước 3 mất ý nghĩa: thấy một thẻ mà không biết nó có sẵn từ
trước hay do chính sách bạn vừa tạo.

## 2. Công bố một chính sách

Điều kiện: **có hộ kinh doanh** VÀ **thường trú Hà Nội** → chỉ Trần Văn Nam khớp.

```sh
curl -s -X POST localhost:8003/api/v1/policies \
  -H 'content-type: application/json' -d '{
  "slug": "test_ho_kd_hn",
  "title": "Hỗ trợ hộ kinh doanh chuyển đổi số",
  "issuer": "Chính phủ",
  "docNo": "Nghị định 99/2026/NĐ-CP",
  "benefitPlain": "Hỗ trợ 50% chi phí phần mềm, tối đa 30 triệu đồng.",
  "summaryPlain": "Dành cho hộ kinh doanh có trụ sở tại Hà Nội.",
  "predicate": {"all": [
    {"gte": ["business.count", 1], "because": "bạn đang có hộ kinh doanh"},
    {"in": ["residence.province", ["Thành phố Hà Nội"]], "because": "trụ sở tại Hà Nội"}
  ]},
  "citations": [{"text": "Điều 2 khoản 1", "url": "https://vanban.chinhphu.vn"}],
  "linkedProcedures": [{"maThuTuc": "1.004194", "label": "Đăng ký tạm trú", "url": "https://dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc=1.004194"}]
}' | jq '{slug, status}'

curl -s -X POST localhost:8003/api/v1/policies/test_ho_kd_hn/publish \
  -H 'content-type: application/json' \
  -d '{"reviewedBy":"Nguyễn Văn Kiểm"}' | jq '{slug, status, version, reviewedBy}'
```

**Chờ đợi:** tạo ra `status: "draft"`, publish xong thành `"published"`.

`reviewedBy` là **bắt buộc**. Thiếu nó thì publish trả 422 *"Phải có người duyệt
chịu trách nhiệm — AI không được tự công bố diễn giải pháp luật."* Đây là chốt
chặn có chủ ý, không phải phiền hà: một khẳng định pháp lý phải truy được về
người chịu trách nhiệm.

Tên thuộc tính hợp lệ lấy ở `GET /api/v1/radar/vocabulary` — gõ sai tên là
predicate không bao giờ đúng mà **cũng không báo lỗi**, thẻ chỉ lặng lẽ không hiện.

## 3. Người thuộc diện → thấy thẻ

```sh
curl -s "localhost:8003/api/v1/radar/signals?citizen_id=001088012345&as_of=2026-07-18&kind=quyen_loi" \
  | jq '{total, signals: [.signals[] | {slug, title, why, procedure: .procedure.maThuTuc}]}'
```

**Chờ đợi:**
- `total` tăng đúng 1 so với bước 1, và có thêm slug `quyen_loi:test_ho_kd_hn:1`
  (số cuối là `version`) bên cạnh thẻ đã có sẵn.
- `why` có **hai** dòng — đúng hai vế của predicate, đúng câu trong `because`.
- `procedure.maThuTuc` = `1.004194`.

`why` là chỗ đáng soi nhất: nó là lời giải thích "vì sao bạn thấy thẻ này" hiện
thẳng cho người dân. Thiếu vế hoặc sai câu chữ nghĩa là predicate khớp vì lý do
khác với lý do nó nói ra.

## 4. Người KHÔNG thuộc diện → không thấy gì

```sh
for cid in 048290001234 079203045678; do
  echo -n "$cid -> "
  curl -s "localhost:8003/api/v1/radar/signals?citizen_id=$cid&as_of=2026-07-18&kind=quyen_loi" | jq -c '{total, insufficientDataCount}'
done
```

**Chờ đợi:** cả hai **không** xuất hiện `quyen_loi:test_ho_kd_hn:1`.

Chúng vẫn có `total: 1` — đó là `pol_dang_ky_tam_tru` có sẵn trong DB, khớp mọi
hồ sơ đang tạm trú. Cái cần kiểm là chính sách BẠN vừa tạo không lọt sang người
không thuộc diện, không phải tổng số về 0.

Để ý `insufficientDataCount`: khác 0 nghĩa là chính sách **không xét được** vì
thiếu dữ liệu, chứ không phải "đã xét và không thuộc diện". Hai chuyện rất khác
nhau — số này chính là bằng chứng nguồn dữ liệu nào chưa liên thông
(`docs/policy-radar-spec.md` §4.3). Với Michael (người nước ngoài, không có
`business.count`) rất có thể bạn thấy `1` ở đây thay vì một phủ định sạch.

## 5. Xác nhận đã cô lập thật

Chạy lại **không** có `kind` cho chính người ở bước 4:

```sh
curl -s "localhost:8003/api/v1/radar/signals?citizen_id=048290001234&as_of=2026-07-18" \
  | jq '[.signals[] | {kind, title}]'
```

**Chờ đợi:** ra vài thẻ `han_giay_to` (Michael có hồ sơ xuất nhập cảnh nên có
thẻ hạn thị thực / thẻ tạm trú). Chúng **phải** vắng mặt ở bước 4.

Bước này chứng minh bộ lọc thật sự chặn, chứ không phải bước 4 rỗng vì hồ sơ đó
vốn chẳng sinh thẻ nào.

## 6. Trên giao diện (tuỳ chọn)

Chuông chỉ mọc khi có ít nhất một thẻ (`radar.js`: `if (!cache.signals.length) return`).
Extension **không** truyền `kind`, nên trên cổng bạn sẽ thấy cả ba nguồn trộn
lẫn. Muốn soi riêng nhánh chính sách trên giao diện thì tạm thêm `kind` vào
`radar.js:radarSignals` — nhớ gỡ trước khi commit.

Thẻ chính sách phân biệt được bằng `slug` bắt đầu bằng `quyen_loi:`.

## Dọn sau khi test

```sh
curl -s -X PATCH localhost:8003/api/v1/policies/test_ho_kd_hn \
  -H 'content-type: application/json' -d '{"status":"archived"}' | jq '{slug, status}'
```

Rồi chạy lại **bước 1** — `total` phải về đúng con số nền đã ghi. Không dọn thì
lần test sau nền đã lệch, và bạn sẽ đuổi theo một thẻ tưởng là mới.

## Đã có test tự động cho phần nào

`tests/test_radar_api.py` phủ sẵn hành vi của bộ lọc (7 bài): mặc định không lọc,
cô lập `quyen_loi`, loại trừ hai nguồn hardcode, nhận nhiều `kind`, `total` tính
theo tập đã lọc, `kind` sai trả 422, và `insufficientDataCount` về 0 khi loại
nhánh chính sách.

```sh
.venv312/bin/python -m pytest tests/test_radar_api.py -q
```

Kịch bản thủ công ở trên bù chỗ test tự động không với tới: dữ liệu thật trong
DB, đường công bố qua portal, và câu chữ `why` mà người dân đọc.
