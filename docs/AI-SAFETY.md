# Govi — AI Safety, Grounding & Trust

> Tài liệu này **gom** các quyết định an toàn đã nằm rải trong `insight-spec.md`,
> `policy-radar-spec.md`, `telemetry-spec.md` và trong chính mã nguồn, về một chỗ đọc được
> trong 15 phút. Không có thiết kế mới ở đây: mọi mục đều trỏ về `path:line` thật để kiểm
> chứng. Nếu tài liệu này và mã nguồn lệch nhau, **mã nguồn đúng** — và chỗ lệch phải được
> ghi vào §9.
>
> Bối cảnh: Govi là trợ lý thủ tục hành chính. Sản phẩm của nhà nước sai một lần thì người
> dân mất một chuyến đi, một ngày công, đôi khi một quyền lợi có thời hạn. Nên toàn bộ tài
> liệu này viết theo một câu hỏi duy nhất: *nếu mô hình bịa, cái gì chặn nó lại, và ai chịu
> trách nhiệm cuối?*

---

## 1. Nguyên tắc nền

Bảy nguyên tắc dưới đây là hợp nhất của `docs/insight-spec.md:19-37` (7 điều),
`docs/policy-radar-spec.md:13-27` (6 điều) và `docs/telemetry-spec.md:10-22` (4 điều). Chúng
trùng lặp nhiều; đây là bản đã gộp, mỗi điều ghi nguồn gốc.

| # | Nguyên tắc | Nguồn |
|---|---|---|
| 1 | **AI không tự công bố diễn giải pháp luật.** Mọi nội dung pháp lý do AI sinh ra ở trạng thái `draft`; chỉ `approved` mới tới tay người dân. | `policy-radar-spec.md:15-16`, `insight-spec.md:30-31` |
| 2 | **AI không được sinh số.** Mọi con số hiện cho người dân do SQL tính, LLM chỉ viết chữ. | `insight-spec.md:27-29`, §1.3 (`:128-157`) |
| 3 | **Không bao giờ gửi giá trị người dân điền.** Telemetry chỉ có metadata: ô nào, sự kiện gì, bao lâu, mã lỗi nào. | `telemetry-spec.md:12-15` |
| 4 | **Không đủ dữ liệu thì im lặng.** Dưới ngưỡng thì không sinh gì. *"Thà trống còn hơn bịa."* | `insight-spec.md:32-33` |
| 5 | **Không hứa quyền lợi.** Luôn là *"Bạn **có thể** thuộc nhóm đủ điều kiện"*, kèm căn cứ và dòng "quyết định cuối thuộc cơ quan có thẩm quyền". | `policy-radar-spec.md:17-18` |
| 6 | **Thuộc tính nhạy cảm bị khoá cứng.** Dân tộc, tôn giáo, nhóm máu, tình trạng sức khoẻ. | `policy-radar-spec.md:25-26`; hiện thực ở `govi-backend/app/services/radar/vocabulary.py:101-102` |
| 7 | **AI hỏng thì sản phẩm vẫn chạy.** Backend chết, mất mạng, thiếu API key → form vẫn kê khai và vẫn soát được bằng tầng thuần. | `insight-spec.md:34-35`, `telemetry-spec.md:16-17`, `smart_search_service.py:30-31` |

Hai nguyên tắc vận hành đi kèm, ít hiển ngôn hơn nhưng chi phối kiến trúc:

- **Hai đồng hồ tách rời** (`insight-spec.md:10-15`): AI chạy *lúc rảnh* (job nền, có người
  duyệt); *lúc chạy* (phiên người dân) chỉ đọc nội dung đã cache. Không có lời gọi LLM nào
  trong phiên người dân đọc gợi ý. Đây vừa là lý do khả thi ở quy mô, vừa là lý do không
  vi phạm nguyên tắc 3.
- **Tối đa 1 gợi ý mỗi phiên** (`insight-spec.md:36-37`): *"Thà bỏ sót còn hơn làm người dân
  thấy bị theo dõi."*

---

## 2. Chống bịa — năm lớp phòng thủ

Không có lớp nào đủ một mình. Xếp theo thứ tự từ sớm nhất (mô hình *về mặt cấu trúc* không
làm được) tới muộn nhất (kiểm lại sau khi mô hình trả lời).

### 2.1. Lớp giao thức: enum đóng, không phải lời dặn trong prompt

`govi-backend/app/services/ai/client.py:7-9` nói thẳng lý do:

> *"Vì sao ép gọi công cụ thay vì bảo model 'trả JSON': `tool_choice` buộc model đi qua
> schema, và schema có `enum` đóng (mã lỗi, tên thuộc tính). Đó là chốt chặn chống bịa —
> nếu chỉ xin JSON trong nội dung trả về thì không có gì ràng buộc."*

Hai chỗ dùng:

- **Mã lỗi hồ sơ** — `validate_service.py:34-50`: đúng **15 mã**, khai trong tool schema.
  Model không có đường trả về mã ngoài danh sách. Lý do ở `docs/error-codes.md`: để model
  tự nghĩ mã thì mỗi lần gọi ra một kiểu (`cccd_sai`, `cccd_invalid`, `id_length_error`…),
  dashboard đếm ra hàng trăm nhóm cỡ 1 và không so sánh được gì theo thời gian.
- **Tên thuộc tính công dân** — `policy_extract_service.py:13-15`: tên thuộc tính là `enum`
  ngay trong tool schema nên model *"về mặt cấu trúc không thể bịa thuộc tính mới — chặn ở
  tầng API, không phải kiểm hậu kỳ."*

`llm_flag` là mã thứ 15 — van an toàn cho thứ chưa có mã. Nó cũng là **tín hiệu vận hành**:
tỉ lệ `llm_flag` cao bất thường ở một ô nghĩa là có loại lỗi thật đang lặp mà tầng thuần
chưa có luật cho nó (`docs/error-codes.md`, mục cuối).

### 2.2. Lớp kiểm lại: vẫn không tin model dù đã ép schema

`policy_extract_service.py:168-208` — `_build_leaf`:

> *"Kiểm ở đây thay vì tin model: tên thuộc tính có thật, toán tử hợp kiểu, đủ giá trị. Cái
> gì không chắc thì bỏ."*

Ép schema chặn được *hình dạng*, không chặn được *ngữ nghĩa*: model vẫn có thể chọn toán tử
`between` cho thuộc tính kiểu text, hay khai `valueList` rỗng. Lá nào không dựng được thì
rơi vào `unmapped_conditions` cho người duyệt xử lý tay (`:258-262`) — **hỏng cục bộ, không
hỏng cả thẻ**. Đó cũng là lý do trích hai chặng thay vì sinh thẳng cây AST lồng nhau
(`:8-21`).

Cùng tinh thần ở tầng insight: `insight-spec.md:329-345` — `generator._validate_output` loại
`body` rỗng hoặc >300 ký tự, loại `body` chứa `%` hoặc `\d+\s*(giây|phút)` (LLM đang cố sinh
số → vi phạm §1.3), loại `relatedFieldId` không có thật, bỏ `citation` thiếu `text`. Bộ bắt
số cố ý **hẹp**: "12 chữ số", "tối đa 24 tháng" là dữ kiện pháp lý hợp lệ.

### 2.3. Fail-closed: không rút được gì thì hỏng, không trả bừa

`policy_extract_service.py:236-241`:

```python
if not conditions:
    # Không điều kiện = khớp mọi công dân. Không bao giờ được trôi qua.
    raise PolicyExtractError(...)
```

Đây là chỗ dễ sai nhất và hậu quả lớn nhất: một chính sách không điều kiện nào là một chính
sách **khớp toàn dân**. Nếu trả `{"all": []}` cho êm thì Radar sẽ nhắc mọi công dân về mọi
chính sách. Nên chọn hỏng to, hỏng sớm, kèm câu hướng dẫn người dùng làm gì tiếp.

Cùng cách nghĩ ở `insight-spec.md:322-324`: lỗi gọi LLM → **không sinh insight**, không
degrade thành gợi ý nửa vời. *"Một insight sai nguy hiểm hơn không có insight."*

### 2.4. Không để LLM viết text hiển thị lúc chạy

`smart_search/engine.py:484-487` — `_reason` (câu "vì sao thủ tục này khớp với bạn"):

> *"Template theo tín hiệu. KHÔNG để LLM viết ở query-time: câu này hiện thẳng cho người dân
> đọc, sinh động thì mở cửa cho ảo giác ở đúng chỗ dễ thấy nhất, và tốn thêm cả giây."*

Nói cách khác: LLM được dùng để **xếp hạng và từ chối**, không dùng để **viết**. Chữ hiện ra
là template Python ghép từ tín hiệu đã có.

### 2.5. Không tóm tắt nội dung pháp lý

`engine.py:529-535` — `_process_steps`:

> *"Trả nguyên văn chunk chứ không tóm tắt lại — nội dung do người viết và có căn cứ pháp
> lý; tóm tắt bằng máy là chỗ ảo giác chen vào."*

Tóm tắt là thao tác sinh chữ, và chữ sinh ra về quy trình nộp hồ sơ có thể bỏ mất đúng một
mệnh đề khiến người dân đi sai cửa. `_replacement` (`:541-544`) cùng nguyên tắc.

### 2.6. Bảng tổng — mỗi tầng chặn cái gì

| Tầng | Chặn được | Không chặn được |
|---|---|---|
| Enum đóng trong tool schema | mã/tên ngoài danh sách | giá trị sai kiểu, ngữ nghĩa sai |
| `_build_leaf` / `_validate_output` | lá không dựng được, số do LLM bịa, ô không tồn tại | diễn giải luật sai mà vẫn đúng cú pháp |
| Fail-closed | predicate rỗng = khớp toàn dân | — |
| Template thay vì LLM viết | ảo giác trong câu hiển thị | sai ở khâu xếp hạng |
| Người duyệt (§5) | diễn giải luật sai | — (đây là chốt cuối) |

---

## 3. Grounding & trích dẫn

### 3.1. Trích dẫn là điều kiện xuất bản, không phải trang trí

`policy-radar-spec.md:15-16`: *"Không trích dẫn điều/khoản → cấm xuất bản."* Ở chặng đọc
hiểu, **mỗi điều kiện bắt buộc neo vào một điều/khoản** (`policy_extract_service.py:10-11`),
và `citations` chỉ nhận điều kiện nào thực sự có chuỗi citation không rỗng (`:283-285`).

Ở tầng insight, prompt dặn ngược lại chiều thường thấy: *"`citation` chỉ điền khi bạn CHẮC
CHẮN về căn cứ. Không chắc → null. KHÔNG bịa số hiệu văn bản."* (`insight-spec.md:848`).
Thiếu `text` thì `_validate_output` bỏ luôn.

### 3.2. Chunk nào được trích, chunk nào không

Đây là quyết định grounding quan trọng nhất của Smart Search. `engine.py:186-191`:

```python
if chunk.get("legal_refs") and not chunk.get("citation_forbidden"):
    self.citable_by_procedure.setdefault(procedure_id, []).append(chunk)
```

Chỉ chunk **có `legal_refs`** và **không bị cấm trích** mới vào rổ trích dẫn. Hệ quả trực
tiếp: chunk loại `situation` không bao giờ xuất hiện trong citations — bất biến này được
khai ở ba nơi để không ai gỡ nhầm:

- docstring engine (`engine.py:19`): *"chunk `situation` chỉ để định tuyến, KHÔNG BAO GIỜ vào citations"*
- `_citations` (`engine.py:504-505`): *"Chunk `situation` bị loại từ khâu nạp nên không có đường nào lọt vào đây."*
- hợp đồng dữ liệu: `app/data/smart_search/v1/manifest.json` → `safety_contract.situation_chunks = "routing_only_never_cite"`

**Vì sao:** `situation` là chunk mô tả tình huống đời sống ("tôi mới chuyển nhà, cần làm
gì") — nó tồn tại để *định tuyến* câu hỏi đời thường về đúng thủ tục, nội dung nó là diễn
giải chứ không phải văn bản. Trích nó ra như căn cứ pháp lý là gắn dấu "luật" lên chữ không
phải luật. Và nó chiếm đa số corpus: **67/108 chunk** là `situation`, chỉ **41 chunk** đủ
điều kiện trích dẫn (`manifest.json` → `counts`). Không có luật này thì phần lớn "căn cứ"
Govi đưa ra sẽ là văn diễn giải.

`_citations` cũng khử trùng nguồn và **cắt tối đa 3** (`engine.py:525-526`) — nhiều chunk
cùng trỏ một văn bản, không khử thì người dân thấy cùng một luật lặp ba lần.

### 3.3. `safety_contract` — hợp đồng nằm trong dữ liệu, không nằm trong code

`app/data/smart_search/v1/manifest.json`:

```json
"safety_contract": {
  "situation_chunks": "routing_only_never_cite",
  "form_rules": "include_only_when_form_state_field_verified",
  "superseded_procedure": "explain_and_redirect_never_suggest_for_application",
  "pii": "corpus contains no real citizen records; profile data is outside this release"
}
```

Đặt hợp đồng cạnh dữ liệu (kèm `sha256` từng file) nghĩa là mỗi bản release tri thức tự khai
mình được dùng thế nào — đổi dữ liệu mà quên đổi luật an toàn thì lộ ra ở diff manifest.
Tình trạng thực thi của từng dòng: xem §9.4.

---

## 4. Từ chối trung thực

### 4.1. Ba kết cục, không có kết cục thứ tư

`engine.py:13-16`:

```
result        - đủ tin cậy, trả thủ tục
clarification - mơ hồ giữa hai biến thể, hỏi lại thay vì đoán
out_of_scope  - từ chối trung thực, KHÔNG trả "thủ tục gần nhất"
```

Không có nhánh "trả đại thủ tục điểm cao nhất kèm lời rào". Người dân đọc thấy một thủ tục
là họ đi làm thủ tục đó; câu rào không cứu được chuyến đi hỏng.

Câu từ chối nói rõ **biên giới của hệ thống**, không đổ lỗi cho câu hỏi (`engine.py:434-438`):
*"Govi chưa hỗ trợ thủ tục này — nó nằm ngoài 25 dịch vụ công thiết yếu của Đề án 06. Bạn có
thể tra cứu trên Cổng Dịch vụ công."*

### 4.2. `scope_exclusions` chạy TRƯỚC cổng điểm

`engine.py:410-425`. Hai chi tiết đáng nhớ:

1. **Chặn phạm vi chạy trước cổng điểm.** Điểm cao chỉ nói "cùng chủ đề", không nói "đúng
   thủ tục". Một câu hỏi về thủ tục ngoài phạm vi vẫn có thể ăn điểm rất cao vì dùng chung
   từ vựng hành chính.
2. **Kiểm trên cả nhóm đầu, không riêng ứng viên số 1** (`scope_check_top_n`) — luật loại trừ
   gắn với từng thủ tục, nên nếu thứ hạng đổi thì luật của thủ tục cũ không bắn nữa. Comment
   ghi rõ: *"Đo được 5 ca ngoài phạm vi lọt lưới đúng vì lý do này."* Con số này là bằng
   chứng luật được viết sau khi thấy lỗi thật, không phải phòng xa trên giấy.

### 4.3. Thủ tục đã bãi bỏ

Ba tầng, vì đây là kiểu sai tệ nhất — hướng dẫn người dân đi nộp một thủ tục không còn tồn tại:

- `engine.py:21`: *"thủ tục đã bãi bỏ luôn trả `explain_and_redirect` dù điểm cao"*
- `_reason` (`engine.py:490-494`) đổi hẳn câu: *"Thủ tục này đã được bãi bỏ, không còn nhận hồ sơ."*
- `engine.py:684-687`: *"Thủ tục đã bãi bỏ chỉ được hiện khi CHÍNH NÓ là thứ người dân hỏi,
  không bao giờ hiện như gợi ý kèm."*

Và không dừng ở từ chối: `_replacement` (`engine.py:541-544`) — *"Nói 'thủ tục này đã bãi bỏ'
rồi im là bỏ rơi người dân giữa chừng — họ vẫn còn nhu cầu thật."* Từ chối trung thực khác
với bỏ mặc.

### 4.4. Nói rõ khi biết ít

`coverage: discovery_only` → chỉ trả thông tin mức card, không sinh hướng dẫn chi tiết
(`engine.py:20`), và câu note đổi theo: *"Govi mới có thông tin chung cho các thủ tục này."*
(`engine.py:694-698`). Tình trạng độ phủ thật: §9.5.

### 4.5. "Uncertain" là một câu trả lời hợp lệ

`cross_check.py:174-186` — `compare_verdict` trả **bốn** trạng thái: `match | mismatch |
uncertain | doc_only`. Ba đường vào `uncertain`:

- giá trị OCR không vượt được `field_value_plausible` (`:178`)
- ô lấy từ đúng mục trên biểu mẫu CT01 mà nguồn không khớp mục (`:182-183`)

Nếu chỉ có `match`/`mismatch` thì mọi lần OCR đọc nhầm sẽ hiện ra thành cáo buộc "bạn điền
sai" — Govi đổ lỗi cho người dân vì lỗi của chính mình.

### 4.6. Sanitize OCR bằng luật tất định, không hỏi lại model

`cross_check.py:93-118` — `field_value_plausible` là hàm thuần: số định danh phải qua
`cccd_ocr_plausible`, số điện thoại 9-11 chữ số và không phải chuỗi toàn chữ cái, email phải
có `@` và không được là một dãy 10-12 chữ số (đọc nhầm số định danh sang ô email). Không lời
gọi LLM nào để "kiểm tra lại xem đọc có đúng không" — hỏi model xác nhận chính đầu ra của
model là phép kiểm rỗng.

### 4.7. Đồng thuận hai VLM

`vlm_consensus.py:1` — *"Gộp kết quả OCR từ 2 VLM — tương đồng giữ một, thiếu thì bổ sung."*
Luật gộp bất đối xứng có chủ ý (`:22-25`): với khoá kiểu "có chữ ký / có ngày ký" thì **một
model thấy là đủ**, còn khoá phát hiện lỗi (`ngay_sinh_khong_nhat_quan`) cũng chỉ cần một
model nêu. Nghiêng về phía *nêu ra để người kiểm*, không nghiêng về phía *im lặng cho gọn*.

---

## 5. Ranh giới AI ↔ Nhà nước

Đây là phần quan trọng nhất về mặt thể chế, và cũng là phần dễ bị bỏ qua nhất khi làm sản
phẩm AI cho khu vực công.

### 5.1. AI đề xuất, Nhà nước tuyên bố

Mọi nội dung pháp lý AI sinh ra đều đi qua đúng một vòng đời (`insight-spec.md:105-115`):

```
draft ──cán bộ từ chối──→ rejected
  │
cán bộ duyệt
  ↓
approved ──evidence đổi / cán bộ gỡ──→ retired
  │
extension đọc thấy
```

Thực thi ở **repository**, không dựa vào tầng gọi nhớ lọc (`insight-spec.md:117-118`) — chỉ
`approved` được trả qua endpoint công khai. Một `if` quên ở tầng API là một câu diễn giải
luật chưa duyệt tới tay người dân.

`rejected` được **nhớ vĩnh viễn** (`insight-spec.md:119-121`): job phân tích bỏ qua cặp
`(procedure_id, field_id)` đã bị từ chối. Không có điều này thì mỗi đêm cán bộ lại thấy đúng
gợi ý mình vừa gạt đi — và đến lần thứ mười thì họ bấm duyệt cho xong. **Mệt mỏi vì cảnh
báo là một lỗ hổng an toàn**, không phải vấn đề trải nghiệm.

Với Policy Radar, chốt còn dày hơn (`policy-radar-spec.md:538`): publish bị chặn khi thiếu
`citations`, khi còn `unmappedConditions`, hoặc khi `sensitivity = elevated` mà thiếu **người
duyệt thứ hai**.

### 5.2. AI CHỈ LÀ GỢI Ý — và có cách đo xem gợi ý đúng bao nhiêu

`govi-backend/alembic/versions/0005_submission_review.py:16-19`, quyết định thiết kế số 2:

> *"AI CHỈ LÀ GỢI Ý. Không có ràng buộc nào chặn cán bộ duyệt hồ sơ còn cảnh báo `error` —
> nhưng khi đó `overrode_ai_issues` bật lên, để về sau đối chiếu được 'AI cảnh báo đúng bao
> nhiêu phần trăm'."*

Hai nửa đều cần thiết. Nửa đầu: nếu AI chặn được hồ sơ thì AI đã thành người quyết định, và
một lỗi OCR biến thành một hồ sơ bị từ chối. Nửa sau: quyền phủ quyết mà không ai ghi lại
thì không bao giờ học được gì — cờ `overrode_ai_issues` biến mỗi lần cán bộ bỏ qua cảnh báo
thành **một điểm dữ liệu về độ chính xác của AI**.

Quyết định số 1 cùng file (`:11-14`): `ai_issues` **lưu sẵn**, không soát lại lúc cán bộ mở.
Lý do an toàn chứ không phải hiệu năng — *"mở hai lần ra hai kết quả khác nhau thì không ai
dám dựa vào đó để duyệt."* Tính bất định của LLM là chấp nhận được lúc soạn, không chấp nhận
được lúc làm căn cứ hành chính.

### 5.3. Dấu vết duyệt phải thật

`insight-spec.md:404-406`: **`reviewedBy` lấy từ PHIÊN, không nhận từ body.** Trước đây cán
bộ tự khai tên mình trong request — nghĩa là dấu vết *"ai duyệt câu diễn giải pháp lý này"*
hoàn toàn bịa được. Với một hệ thống mà chốt an toàn cuối cùng là chữ ký người duyệt, chữ ký
giả được thì cả chuỗi chốt phía trên vô nghĩa.

Chốt cửa đặt ở cấp router (`APIRouter(dependencies=[Depends(require_admin)])`,
`insight-spec.md:394-400`) chứ không rải trên từng route: thêm route mới trong nhóm là tự
động được bảo vệ, không phụ thuộc người viết nhớ.

### 5.4. Xem thử trước khi bắn

`policy-radar-spec.md:504-505`: chốt chống "AI đọc sai luật" gồm **người duyệt bắt buộc +
trích dẫn bắt buộc + "Xem thử ai sẽ nhận" + thu hồi được**. *"Không bỏ chốt nào."* Nút "Xem
thử ai sẽ nhận" là chỗ predicate trừu tượng trở thành danh sách người thật trước mắt cán bộ
— nơi một predicate sai lộ ra trước khi nó thành hàng nghìn tin nhắn.

---

## 6. Riêng tư

### 6.1. Telemetry không chạm nội dung

`telemetry-spec.md:12-15`, nguyên tắc 1: **không `value`, không nội dung ô, không text tự
do.** Chỉ metadata: field nào, sự kiện gì, bao lâu, **mã lỗi** (không phải cái họ gõ).

Hệ quả kiến trúc, chứ không phải lời hứa suông (`insight-spec.md:24-26`): **không có cá nhân
hoá theo nội dung.** Cá nhân hoá chỉ ở mức *ô nào, ngưỡng bao nhiêu, cụm lỗi nào* — đều là
thống kê ẩn danh của đám đông. Một hệ thống không có dữ liệu nội dung thì không thể cá nhân
hoá theo nội dung kể cả khi ai đó muốn.

`session_id` ẩn danh theo **phiên form**, không theo người (`telemetry-spec.md:18-20`): sinh
mới mỗi lần form mount, không map tới danh tính, không cookie bền, không fingerprint.

Ràng buộc kích thước có backend enforce (`telemetry-spec.md:49-50`): `error_code` ≤ 40 ký
tự, mọi string trong `meta` ≤ 120 ký tự, `meta` ≤ 10 khoá — cắt/loại field lạ. Đây vừa là
chống lạm dụng vừa là **chống rò rỉ**: một khoá `meta` tự do không giới hạn là chỗ giá trị
người dân điền sẽ lọt vào, sớm hay muộn.

### 6.2. Govi giao câu hỏi, không nhận câu trả lời

`policy-radar-spec.md:105-126`. Với cơ chế đẩy (nhắc chính sách tới cả người không tự tìm
tới), cần quét toàn dân — mà **Govi không nên có quyền đó**.

> *"Govi biên dịch predicate thành truy vấn, cơ quan giữ dữ liệu tự chạy trên hệ của mình,
> tự gửi thông báo. Govi giao câu hỏi, không nhận câu trả lời."*
>
> *"Kết quả: Govi không bao giờ cần bản sao dữ liệu dân — vừa là điều kiện để được duyệt tích
> hợp thật, vừa là câu trả lời gọn cho mọi chất vấn về quyền riêng tư."*

Kèm theo: **không lưu kết quả khớp** (`policy-radar-spec.md:21-23`) — bảng "ai thuộc diện hộ
nghèo/bệnh hiểm nghèo" là suy luận nhạy cảm. Chỉ lưu *đã nhắc ai, về chính sách nào, lúc nào*,
có thời hạn xoá. Cần thì tính lại.

### 6.2b. Hai luồng dữ liệu khác nhau — và vì sao cá nhân hoá không phá nguyên tắc trên

Govi **mong muốn được tích hợp với Trung tâm Dữ liệu Quốc gia** để cá nhân hoá trải nghiệm
(`profile_service.py` hiện là bản mô phỏng của tương lai đó). Đọc lướt thì điều này nghe như
mâu thuẫn thẳng với §6.2 vừa nói: *"Govi không bao giờ cần bản sao dữ liệu dân"*.

Không mâu thuẫn, vì đây là **hai luồng có hình dạng khác nhau về bản chất**:

| | **Radar** — luật đi tìm người | **Cá nhân hoá hồ sơ** |
|---|---|---|
| Hướng | **đẩy** — tìm người chưa biết mình đủ điều kiện | **kéo** — người dân đang ngồi trước màn hình |
| Ai có mặt lúc đó | không ai; chạy nền theo lô | chính chủ, đã đăng nhập VNeID |
| Ai chạy truy vấn | **cơ quan giữ dữ liệu**, trên hệ của họ | phiên của **chính người dân** |
| Phạm vi | toàn dân | **đúng một người — là chính họ** |
| Govi thấy gì | chỉ số lượng khớp, không thấy ai | hồ sơ của người đang dùng, **trong phiên** |
| Govi lưu gì | không lưu kết quả khớp | **không lưu** — dùng xong bỏ |
| Cơ sở cho phép | không dữ liệu cá nhân nào rời khỏi cơ quan | người dân **chủ động đồng ý**, tắt được bất cứ lúc nào |

Nguyên tắc thật sự đứng sau cả hai không phải "không bao giờ chạm dữ liệu dân", mà là:
**Govi không được có quyền nhìn dữ liệu của người không có mặt và không đồng ý.**

Quét toàn dân để tìm người thụ hưởng vi phạm điều đó — nên Govi giao câu hỏi cho cơ quan.
Đọc hồ sơ của chính người đang đăng nhập, khi họ bật tính năng, để đỡ phải bắt họ tự khai
lại thứ Nhà nước đã biết — không vi phạm điều đó.

**Ba ràng buộc phải giữ khi tính năng này chạy thật** (chưa có, ghi ra để không quên):

1. **Mặc định TẮT.** Cá nhân hoá chỉ bật khi người dân chủ động đồng ý, và tắt được bất cứ
   lúc nào — nguyên tắc đã nêu ở `solution.md`.
2. **Không tạo kho.** Hồ sơ đọc theo phiên, dùng xong bỏ. Cấm sinh bảng "chân dung công dân"
   — đúng lý do §6.2 cấm lưu kết quả khớp.
3. **Thuộc tính nhạy cảm vẫn khoá cứng** (§6.4). Tích hợp dữ liệu thật KHÔNG mở khoá dân tộc,
   tôn giáo, nhóm máu, tình trạng sức khoẻ. Có quyền đọc không có nghĩa là được đọc.

Việc tích hợp này thuộc nhóm điều kiện **thể chế**, không phải kỹ thuật — phía Govi đã sẵn
hợp đồng `searchProfile` chạy thật và có test khoá shape. Xem `docs/PILOT.md` §3.

### 6.3. Predicate DSL đóng — không `eval`, không nối chuỗi SQL

`policy-radar-spec.md:235-248`. Từ vựng đóng: `eq / in / between / has / count_gte / gte /
lte / contains`, mỗi lá kèm `"because"` để thẻ nói được *vì sao bạn khớp*.

> *"Không toán tử số học, không vòng lặp, không tham chiếu ngoài. Đánh giá bằng bộ interpreter
> tường minh — không `eval`, không dựng chuỗi SQL bằng nối chuỗi."*

Đây là chỗ hai mối lo gặp nhau. Về **bảo mật**: đầu ra LLM chạy qua `eval` là thực thi mã do
mô hình sinh; trình biên dịch truy vấn phải **tham số hoá**, có test chống SQL injection
(`policy-radar-spec.md:530-531`). Về **kiểm toán**: DSL đóng thì cán bộ đọc được predicate
và cãi lại được — mã Python sinh ra thì không.

Logic **ba giá trị Kleene** (`policy-radar-spec.md:250-268`): `true` → hiện thẻ, `false` →
bỏ, **`unknown` → không hiện thẻ quyền lợi, nhưng ghi vào báo cáo "thiếu dữ liệu để xét"**.
Thiếu dữ liệu không được im lặng thành "không đủ điều kiện" — và con số đó là bằng chứng
nguồn dữ liệu nào đang thiếu liên thông, một đầu ra có giá trị cho Nhà nước.

### 6.4. Thuộc tính nhạy cảm bị khoá cứng

`vocabulary.py:41-51, 101-102`: `person.ethnicity` và `person.religion` tồn tại trong từ vựng
nhưng mang `Sensitivity.LOCKED` — *"dùng được nhưng buộc duyệt nâng cao + ghi sổ kiểm toán"*.
`bloodType` **không tồn tại trong từ vựng** (`policy-radar-spec.md:528`): thứ không cần thì
không đưa vào, mạnh hơn mọi lớp kiểm soát truy cập.

Chặn ở **tầng service**, không ở UI: predicate chạm `ethnicity`/`religion` mà `sensitivity !=
elevated` → **từ chối lưu**, có test (`policy-radar-spec.md:527-528`).

Và cờ được gắn **ngay từ khâu trích**, không đợi tới lúc bấm xuất bản
(`policy_extract_service.py:267-272`):

> *"Chạm dân tộc/tôn giáo → gắn cờ NGAY từ khâu trích, để hàng đợi duyệt hiện cờ đỏ chứ không
> đợi tới lúc bấm xuất bản mới báo."*

Vì sao đây là *"chốt chặn quan trọng nhất của cả thiết kế"* (`policy-radar-spec.md:26`): một
predicate chính sách chạm dân tộc/tôn giáo, chạy ở quy mô quốc gia, là **phân biệt đối xử tự
động hoá**. `policy-radar-spec.md:504-506` xếp nó là *"rủi ro lớn nhất khi lên server, và cũng
là thứ dễ bị chất vấn nhất."*

---

## 7. Minh bạch với người dân

Người dân không đọc tài liệu này. Thứ duy nhất họ thấy là cảnh báo trên form — nên sự phân
biệt phải hiện ngay ở đó.

`govi-widget/apps/extension/ui.js:356-363`:

```js
/* Vì sao phải phân biệt trên giao diện: "Số định danh phải có đúng 12 chữ số"
 * là điều kiểm được, sai là sai. "Trên giấy tờ ghi X, bạn đang điền Y" là AI
 * đọc ảnh và CÓ THỂ đọc nhầm. Vẽ hai thứ đó giống hệt nhau là để người dân
 * tự đoán cái nào tin được — đúng thứ một sản phẩm của nhà nước không được làm. */
function isAiIssue(it) {
  return !it || !it.code;
}
```

Cơ chế đơn giản đúng mức: **có `code` = luật tất định kiểm được; không `code` = LLM nêu** →
gắn nhãn `AI đọc được` (`ui.js:378`). Nó dùng lại đúng taxonomy ở `docs/error-codes.md` —
cột "Ai phát hiện" của bảng mã quyết định giao diện, không phải một danh sách thứ hai đi
song song. Ba mã `cross_doc_mismatch`, `doc_quality`, `llm_flag` là **chỉ AI**.

Đối chiếu OCR lệch giá trị luôn mang nhãn, không có ngoại lệ (`ui.js:476`): *"Luôn là kết quả
AI đọc ảnh — đúng chỗ dễ sai nhất, nên bắt buộc gắn nhãn."*

Bất biến này **có test khoá lại**: `govi-widget/apps/extension/tests/issue-source.test.mjs`
dựng jsdom, nạp `forms.js` + `validate.js` + `ui.js`, kiểm hai điều:

1. **Phân biệt nguồn** — cảnh báo có `code` và không có `code` không được vẽ giống hệt nhau.
2. **A11y** — *"Viền đỏ là tín hiệu THUẦN THỊ GIÁC. Người dùng trình đọc màn hình phải nghe
   được ô nào đang sai và sai vì sao, nếu không họ bấm nộp và gặp im lặng hoàn toàn.
   `solution.md` tự hứa phục vụ người khiếm thị — đây là chỗ lời hứa đó phải thành mã."*
   Thực thi bằng `aria-describedby` buộc cảnh báo vào chính ô nhập (`ui.js:384-387`).

Minh bạch mà chỉ người sáng mắt nhận được thì chưa phải minh bạch.

---

## 8. Đo lường trung thực

### 8.1. Vì sao cách đo ngây thơ sai

`insight-spec.md:685-690`:

> *"So tỉ lệ lỗi giữa 'phiên có nudge' và 'phiên không có nudge' là **sai hệ thống** — nudge
> chỉ hiện cho người đang bí, tức nhóm được so vốn đã tệ hơn từ đầu. Cách đo đó sẽ kết luận
> nudge làm mọi thứ tệ đi, kể cả khi nó đang cứu người."*

Đây là thiên lệch chọn mẫu ở dạng thuần khiết nhất. Đáng nói là nó lệch về phía **bi quan** —
nghĩa là một đội muốn khoe số đẹp sẽ không bao giờ vấp phải nó, họ sẽ dùng cách đo thiên
lệch theo chiều ngược lại (so người có xem gợi ý với toàn bộ dân số).

### 8.2. Holdout randomization 10%

`insight-spec.md:691-696`: trong số phiên **đã đủ điều kiện hiện nudge** (qua hết chốt §3.4),
chọn ngẫu nhiên 10% để **không vẽ gì**, nhưng vẫn bắn `nudge_shown` với `meta.holdout: true`.

> *"Hai nhóm giờ giống hệt nhau ở mọi mặt trừ đúng một thứ: có thấy callout hay không."*

Ba chi tiết dễ làm sai, đã chốt:

- **Quyết định holdout một lần lúc mount**, giữ nguyên cả phiên (`insight-spec.md:704-705`).
  Random lại mỗi ô sẽ trộn hai nhóm trong cùng một phiên và làm hỏng phép so ở mức phiên.
- **Đếm theo PHIÊN, không theo sự kiện** (`insight-spec.md:726-727`). Một người sửa sai 5 lần
  ở cùng một ô vẫn là một phiên gặp lỗi; đếm theo sự kiện thì vài phiên cá biệt lái cả kết luận.
- **`nudge_shown` thiếu khoá `holdout` → tính là ĐÃ HIỆN** (`insight-spec.md:729-731`). Dữ
  liệu cũ từ trước khi có holdout không được phép trôi vào nhóm đối chứng và làm nhóm đó
  trông tốt lên. Mặc định nghiêng về phía làm kết quả **xấu đi**, không tốt lên.

### 8.3. Chưa đủ mẫu thì ghi thẳng "chưa đủ dữ liệu"

`insight-spec.md:706-708`: hiển thị *"Từ khi phát sóng: lỗi ở ô này giảm 43% (n=180 / 20 đối
chứng)"* — **chỉ khi đã đủ mẫu**. Chưa đủ thì ghi thẳng "chưa đủ dữ liệu", không hiện số.
Ngưỡng ở `config.py`: `insight_effect_min_shown=100`, `insight_effect_min_held=20`. Hai ngưỡng
**cố ý lệch nhau** vì holdout chỉ 10% — nhóm đối chứng lớn chậm hơn ~9 lần, đòi hai bên bằng
nhau thì không bao giờ đủ mẫu để kết luận gì (`insight-spec.md:725-727`).

### 8.4. Gợi ý sai phải tự rút

`insight-spec.md:709-710`: insight `approved` mà sau **500 phiên** không cải thiện → tự chuyển
`retired` và báo cán bộ. Luật ở `app/services/insights/effectiveness.py` — `should_auto_retire()`,
ngưỡng `insight_effect_retire_after=500`. *"Gợi ý sai phải tự rút, không nằm đó mãi."*

Đây là chỗ vòng lặp khép kín: hệ thống không chỉ đo mình, nó **hành động theo kết quả đo**
theo chiều bất lợi cho chính nó.

### 8.5. Số đo Smart Search hiện có

Từ `smart_search_service.py:20-27`, trên tập test 61 ca, pool 25 thủ tục:

| Chỉ số | Giá trị | Cổng | |
|---|---|---|---|
| Recall@5 (MVP) | 1.000 | 0.90 | ĐẠT |
| Variant accuracy | 0.909 | 0.85 | ĐẠT |
| Từ chối gần kề | 1.000 | 0.75 | ĐẠT |
| End-to-end | 0.951 | — | |

42/45 trả lời đúng, 16/16 từ chối đúng, **0 từ chối oan**.

Phân vai giữa các tầng cũng rút ra từ đo chứ không từ trực giác (`smart_search_service.py:15-18`):
để reranker xếp lại làm Recall@1 tụt **0.933 → 0.844** và variant accuracy **0.864 → 0.727**.
*"Reranker giỏi phán 'có liên quan không', không giỏi phán 'cái nào đúng hơn'."*

⚠️ **Cảnh báo tự đội viết, ngay cạnh bảng số** — xem §9.1.

---

## 9. GIỚI HẠN ĐÃ BIẾT & rủi ro còn mở

Phần này liệt kê những chỗ Govi **chưa** an toàn. Một hệ thống AI cho khu vực công mà tự khai
không có giới hạn nào là hệ thống chưa ai nhìn kỹ.

### 9.1. Bộ eval do chính đội soạn — số đo lạc quan hơn thực tế

`smart_search_service.py:25-27`, nguyên văn:

> *"LƯU Ý KHI TRÍCH SỐ: bộ eval do chính đội soạn nên alias và câu hỏi cùng một nguồn — con số
> này lạc quan hơn thực tế người lạ gõ. Cần bộ test do người ngoài viết mới biết mức thật."*

Cụ thể cơ chế lạc quan: từ điển cụm tiếng Việt (`domain_lexicon.json`) và câu hỏi test được
viết bởi cùng một nhóm người, trong cùng một khoảng thời gian. Người viết test biết hệ thống
gọi "cấp đổi thẻ căn cước" nên gõ gần cụm đó; người dân thật gõ "làm lại cái thẻ căn cước bị
mất". **Recall@5 = 1.000 không có nghĩa là hệ thống tìm thấy mọi thứ; nó có nghĩa là hệ thống
tìm thấy mọi thứ trong tập câu hỏi nó đã gián tiếp thấy trước.**

#### Đã đo khoảng cách đó — bằng một bộ eval đối kháng

Thay vì chỉ cảnh báo, đội đã soạn một bộ ca thứ hai theo đúng luật ngược lại:
**mỗi câu hỏi phải diễn đạt như người dân nói, không được tái dùng alias có sẵn
trong corpus**. Nó cố tình đánh vào chỗ BM25 yếu nhất — người hỏi không biết tên
thủ tục. Bộ ca: `govi-backend/evals/smart_search_cases.json` (38 ca trong phạm vi,
15 ca ngoài phạm vi). Chạy: `.venv312/bin/python evals/run_smart_search_eval.py`.

Kết quả, đặt cạnh bộ gốc:

| Chỉ số | Bộ gốc (đội soạn) | **Bộ đối kháng** | Chênh |
|---|---|---|---|
| Từ chối đúng | 1.000 | **1.000** (15/15) | 0 |
| Recall@1 | 0.933 | **0.684** (26/38) | −0.249 |
| Recall@5 | 1.000 | **0.763** (29/38) | −0.237 |

**Khoảng cách khoảng 0.24 ở hai chỉ số recall.** Đây là con số đáng tin cậy hơn để
nói về chất lượng thật, và nó xác nhận cảnh báo trong docstring là đúng chứ không
phải khiêm tốn hình thức.

#### Bộ eval này đã bắt được một đánh đổi thật, ngay trong ngày đầu chạy

Lần đo đầu tiên (trước commit `7ac6bd8`) cho **từ chối đúng 0.800** — ba ca ngoài
phạm vi lọt lưới, đều là khớp từ vựng nông: *"xin visa cho chồng tôi là người Mỹ"*
→ thủ tục xác nhận số CMND cũ; *"đăng ký nhận con nuôi"* → làm con dấu (trùng chữ
"đăng ký"); *"xin trợ cấp cho người khuyết tật"* → cấp đổi căn cước (trùng chữ "cấp").

Bản sửa `scope_exclusions` đã chặn được **cả ba** → từ chối đúng lên 1.000. Nhưng
cùng lúc kéo Recall@1 và Recall@5 **xuống 0.053**. Đây là đánh đổi precision/recall
kinh điển, và nó **đắt hơn con số gợi ý**, vì hai ca mất đi là ca thật:

| Người dân hỏi | Trước | Sau |
|---|---|---|
| `đăng ký kết hôn` | ✅ 1.000894 | ✅ 1.000894 |
| `đăng ký kết hôn **cần giấy tờ gì**` | ✅ | ❌ **out_of_scope** |
| `ket hon` (không dấu, cụm ngắn) | ✅ | ❌ **out_of_scope** |
| `sang tên hợp đồng điện` (TTHC_025, TRONG phạm vi) | ✅ | ❌ **out_of_scope** |

Thêm một cụm hỏi rất tự nhiên vào sau tên thủ tục là mất kết quả — mà đó đúng là
cách người dân gõ. **Chưa sửa; ghi ra để không ai tưởng 1.000 là thắng sạch.**
Hướng xử lý: exclusion nên khớp theo *ý định của cả câu* chứ không theo *sự có mặt
của một cụm*, hoặc chỉ áp exclusion khi cụm đó là phần chính của truy vấn.

Bài học vận hành đáng giữ hơn cả con số: **một chỉ số lên không có nghĩa là hệ
thống tốt lên.** Nếu chỉ nhìn "từ chối đúng 0.800 → 1.000" thì đây là một bản sửa
hoàn hảo. Phải nhìn cả ba chỉ số cùng lúc mới thấy cái giá.

`tests/test_smart_search_eval.py` khoá ba chỉ số này lại làm lưới chặn hồi quy,
với ngưỡng đặt **dưới** mức hiện tại có chủ ý — nó là chuông báo cháy, không phải
mục tiêu phấn đấu.

#### Vẫn còn thiếu

Bộ đối kháng do chính đội soạn nên vẫn chưa phải "người ngoài". Việc còn phải làm:
một bộ eval từ **log tra cứu thật** của cổng dịch vụ công. Cho tới lúc đó, mọi con
số ở đây **được phép dùng để so hai phiên bản với nhau**, không được dùng để hứa
với người dân.

### 9.2. PII gửi sang FPT AI Marketplace không qua lớp lọc

Đường đi thật hôm nay: extension nhấc file giấy tờ → `POST /api/v1/ai/validate` (multipart) →
backend → **FPT AI Marketplace** (`mkp-api.fptcloud.com`, `fpt_client.py:4-5`) để OCR.

Nội dung gửi đi gồm: **ảnh giấy tờ tuỳ thân dạng base64** (`document_loader.py:77-82`), và
trong payload soát ngữ nghĩa có **giá trị người dân điền** — số định danh, họ tên, ngày sinh,
địa chỉ, số điện thoại. **Không có lớp che, lớp lọc, hay lớp tách danh tính nào ở giữa.**

Cần nói thẳng ba điều:

1. **Đây là mâu thuẫn biểu kiến với §6.1, và không phải là mâu thuẫn thật.** Nguyên tắc "không
   bao giờ gửi giá trị người dân điền" thuộc về **telemetry** (`telemetry-spec.md:12`) — đường
   phân tích, chảy vào bảng thống kê, không có lý do gì cần nội dung. `/ai/validate` là đường
   **xử lý theo yêu cầu người dân**: họ chủ động bấm "Soát với Govi" để nhờ đọc giấy tờ của
   chính họ. Không gửi ảnh thì không OCR được. Hai đường khác nhau về mục đích nên khác nhau
   về dữ liệu — nhưng phải khác nhau **có khai báo**, không phải lặng lẽ.
2. **Vì sao chấp nhận được ở giai đoạn này:** FPT AI Marketplace là hạ tầng trong nước, dữ
   liệu không rời lãnh thổ; Govi không lưu ảnh ở phía mình ngoài GCS có kiểm soát
   (`0005_submission_review.py:21-23` — DB chỉ giữ đường dẫn + `sha256`, cố ý không nhét bytes
   vào Postgres vì *"ảnh CCCD trong DB thì mọi bản backup/replica đều thành một bản sao giấy
   tờ công dân nữa"*); và ở giai đoạn thi, dữ liệu chạy qua là dữ liệu mẫu/của chính thành viên
   đội, không phải hồ sơ dân thật.
3. **Phải làm gì trước khi chạy thật với dữ liệu công dân:**
   - Thoả thuận xử lý dữ liệu với nhà cung cấp mô hình, có điều khoản **không dùng để huấn
     luyện** và **không lưu trữ**, kiểm chứng được — hiện chỉ là giả định, chưa có văn bản.
   - Màn hình đồng ý tường minh trước lần gửi giấy tờ đầu tiên, nói rõ ảnh được gửi đi đâu.
   - Rà lại theo Nghị định 13/2023/NĐ-CP và văn bản sau đó. `policy-radar-spec.md:514-515` đã
     tự ghi: *"Tôi không chắc về hiện trạng; phải tra."* Đây vẫn là việc chưa làm.
   - Cân nhắc OCR chạy trong hạ tầng tự quản cho nhóm giấy tờ tuỳ thân, để ảnh không rời VM.

### 9.3. `/ai/validate` để mở KHÔNG auth — quyết định có chủ ý (rate limit thì đã có)

Xác nhận bằng mã: `app/api/v1/ai.py:22` là `APIRouter(prefix="/ai", tags=["ai"])` — **không có
`dependencies=[Depends(require_admin)]`**, khác hẳn nhóm `/admin/*`. Đây là chủ ý, lý do ở dưới.

**Rate limit thì đã có.** `app/core/rate_limit.py` cài cửa sổ trượt theo IP, mắc vào middleware
ở `app/main.py:137`, mặc định **30 request/phút** (`config.py:51` — `ai_rate_limit_per_minute`),
áp cho `/ai/validate`, `/ai/smart-search`, `/ai/legal-explain` và `/intake/submissions` —
đúng bốn đường tốn kém nhất. Vượt trần trả `rate_limit_exceeded`. Kèm circuit breaker
(`app/core/circuit_breaker.py`) để một nhà cung cấp AI chết không kéo theo toàn bộ request
xếp hàng chờ timeout.

Giới hạn còn lại của cách làm này, nói cho đủ: limiter **in-memory theo từng replica**, nên
nhiều replica Swarm thì mỗi replica giữ quota riêng — chấp nhận được ở giai đoạn pilot, muốn
chặt hơn phải chuyển sang Redis. Và giới hạn theo IP thì một mạng NAT lớn dùng chung quota.

**Vì sao cố ý, và vì sao không định sửa bằng cách dựng thêm hệ danh tính:**

`/ai/validate` là **đường của người dân qua extension**, và ở giai đoạn hiện tại chưa có phiên
đăng nhập nào để mà kiểm — extension mới chỉ chèn form vào Cổng Dịch vụ công, chưa tích hợp
danh tính của cổng. `insight-spec.md:414-417` nói rõ hệ quả nếu cố bắt token bây giờ:

> *"Bắt token ở đây bây giờ = ghim một bí mật vào gói extension phát cho mọi người — thứ đó
> không phải xác thực, chỉ là bí mật công khai."*

Một secret trong gói extension là secret đã công khai với mọi người cài. Nó tạo **cảm giác an
toàn giả** trong khi không chặn được ai, và làm việc rà soát sau này khó hơn vì có người sẽ
tưởng cửa đã khoá.

**Đường đúng là thừa hưởng danh tính, không dựng hệ thứ hai.** Sau khi tích hợp vào Cổng Dịch
vụ công, người dân đã đăng nhập VNeID — auth cho `/ai/validate` sẽ đến từ phiên đó, và Govi
kiểm token của cổng. Dựng một hệ danh tính riêng của Govi cho người dân là bắt họ có tài khoản
thứ hai để làm thủ tục nhà nước: vừa vô lý với người dùng, vừa tạo thêm một kho danh tính công
dân nữa phải bảo vệ — đúng thứ §6.2 dành cả kiến trúc để tránh. Kế hoạch siết đã ghi sẵn ở đầu
`app/api/v1/insights.py` (`insight-spec.md:419-422`).

**Các trần khác đang chặn lạm dụng thô** (không thay được auth, nhưng giới hạn thiệt hại):

| Chặn | Giá trị | Ở đâu |
|---|---|---|
| Trần cỡ một file | 10 MB | `config.py:57` — `submission_max_file_bytes` |
| Trần tổng một lần nộp | 30 MB | `config.py:58` — `submission_max_total_bytes` |
| Danh sách MIME cho phép | ảnh + PDF + Word, 7 loại | `config.py:61-69` |
| Trần body telemetry | 32 KB | `config.py:47` — `telemetry_max_body_bytes` |
| Trần số trang PDF đọc | 5 trang đầu | `document_loader.py:198, 271` — `max_pdf_pages` |
| Trần điều kiện mỗi văn bản | 12 | `policy_extract_service.py:35` — `MAX_CONDITIONS` |

Lý do của hai con số đầu ghi thẳng trong `config.py:54-56`: *"Không có hai con số này thì một
request multipart 500MB đủ để đánh sập backend, mà đường nộp hồ sơ lại CỐ Ý để mở."*
`MAX_CONDITIONS` là *"trần chặn hoá đơn khi gặp văn bản dài bất thường"* — chặng 2 gọi LLM một
lần cho **mỗi** điều kiện, nên một văn bản 200 điều kiện là 200 lời gọi.

**Còn thiếu, phải làm trước production:** giới hạn tần suất theo IP cho `/ai/validate`,
`/telemetry/events`, `/search`; và trần chi phí theo ngày cho tầng AI. Hiện tại một script gọi
vòng lặp có thể đốt hết hạn mức API mà không gì chặn lại — đây là rủi ro **sẵn có, chưa được
xử lý**, không phải rủi ro lý thuyết.

### 9.4. `safety_contract` khai một điều chưa có gì thực thi

`manifest.json` → `"form_rules": "include_only_when_form_state_field_verified"`. Nhưng cùng
file, mục `counts`:

```json
"verified_form_rules": 0,
"excluded_precheck_rules": 19
```

Đọc thẳng: **chưa có luật form nào qua kiểm định** (0), và **19 luật tiền kiểm bị loại**. Nghĩa
là hợp đồng an toàn đang ở trạng thái *đúng nhưng rỗng* — nó chặn đúng 100% những gì nó phải
chặn, vì không có gì để chặn.

Đây là hướng đúng (fail-closed: chưa kiểm định thì không dùng, thay vì dùng tạm rồi kiểm sau),
nhưng phải nói rõ để không ai đọc `safety_contract` mà tưởng có một bộ luật form đã thẩm định
đang chạy. **Việc phải làm:** kiểm định 19 luật đang bị loại, hoặc ghi lý do loại từng luật vào
`precheck_exclusions.json` để người sau không phải đoán.

### 9.5. Độ phủ tri thức: 6/25 thủ tục ở mức `detailed`

`manifest.json` → `scope`: `catalogue_procedures: 25`, `detailed_procedure_count: 6`
(TTHC_001…006). 19 thủ tục còn lại ở mức `discovery_only` — chỉ có thông tin mức card, không
có quy trình chi tiết, không có hướng dẫn giấy tờ.

Hệ thống **nói ra điều này với người dân** thay vì giấu (`engine.py:20, 694-698`), nên nó không
phải lỗi an toàn. Nhưng nó là giới hạn về giá trị thực tế: **hơn ba phần tư danh mục hiện chỉ
trả lời được "thủ tục này tên là gì, cơ quan nào làm"**. Corpus: 108 chunk tri thức, trong đó
41 chunk đủ điều kiện trích dẫn, 39 nguồn.

### 9.6. Nợ kỹ thuật khác có ảnh hưởng tới an toàn

Từ `insight-spec.md:855-880` (Phụ lục C) và `policy-radar-spec.md:500-518`:

- **Cold start.** `field_events` mỏng thì tính năng insight không làm gì. *"Muốn demo phải seed
  dữ liệu — và phải **nói rõ là seed**, không trình bày như số liệu thật"* (`insight-spec.md:869-871`).
  Áp dụng cho mọi con số xuất hiện trong bài trình bày.
- **Partial unique index không chạy trên SQLite** (`insight-spec.md:872-873`) → bất biến "một
  `approved` mỗi ô" phải kiểm ở tầng service, không phó thác DB. Test chạy SQLite, production
  chạy Postgres — bất biến chỉ được DB bảo vệ ở một trong hai môi trường.
- **`forms.json` là bản sao có chủ ý** của `extension/forms.js` (`insight-spec.md:337-346`).
  Hậu quả khi lệch được đánh giá là *nhẹ và tự lộ*: `relatedFieldId` trỏ ô không tồn tại sẽ bị
  `_validate_output` loại, không lọt tới người dân.
- **Ràng buộc chéo giữa các ô chưa khai máy-đọc-được** (`insight-spec.md:877-880`) → LLM phải
  suy từ `note` tiếng Việt. Đây là chỗ `warning` sai nhiều nhất, và hiện phụ thuộc hoàn toàn
  vào người duyệt bắt được.
- **`profile.js` dùng `localStorage`** (`policy-radar-spec.md:509-510`) — trang cổng đọc được.
  Extension phải dùng `chrome.storage.local`, **không** `localStorage`, và không cache hồ sơ
  gốc (`policy-radar-spec.md:535-536`). Đáng rà lại độc lập.
- **Bốn nhóm dữ kiện pháp lý chưa tra, cấm đoán** (`policy-radar-spec.md:511-518`): cấu trúc số
  định danh có mã hoá năm sinh không; tuổi nghỉ hưu theo lộ trình Bộ luật Lao động 2019; hiện
  trạng pháp luật bảo vệ dữ liệu cá nhân; mức phạt khi giấy tờ quá hạn. *"Không bao giờ đoán
  luật."*

### 9.7. Lệch giữa tài liệu và mã — đã phát hiện, chưa sửa trong spec gốc

Ghi ở đây để người đọc sau không tin nhầm bản cũ. Tài liệu này **không sửa** ba file spec kia.

| Chỗ lệch | Spec nói | Mã/thực tế | Ai đúng |
|---|---|---|---|
| `insight-spec.md:864-865` (Phụ lục C, nợ #1) | *"`reviewedBy` là chuỗi cán bộ tự khai, không xác thực"* — nợ chặn production | Đã sửa: lấy từ phiên Keycloak (`insight-spec.md:404-406`, `CLAUDE.md §Xác thực`) | **Mã**. Phụ lục C chưa cập nhật sau ngày 18/7 |
| `insight-spec.md:858-860` (đã chốt #3) | *"Auth: dùng lại `require_admin` + `admin_token` của Policy Radar"* | Tầng shared-secret đã bị gỡ 18/7, thay bằng Keycloak (`insight-spec.md:391-393`) | **Mã**. Cùng file tự mâu thuẫn giữa §2.5 và Phụ lục C |
| `policy-radar-spec.md:507` (rủi ro #4) | *"Chưa có auth (§5.4) — chặn đường lên production"* | `/policies`, `/admin/*`, `/submissions` đã sau `require_admin`; nhưng `/ai/validate`, `/radar/signals`, `/insights` vẫn mở **có chủ ý** | **Cả hai, một nửa**. Câu này giờ chỉ còn đúng với nhóm public — và với nhóm đó nó là quyết định, không phải thiếu sót (§9.3) |
| `engine.py:10-11` vs `smart_search_service.py:20-24` | end-to-end **0.869** | end-to-end **0.951** | **Khác tập, không mâu thuẫn** — engine trích số spike, service trích tập test 61 ca. Nhưng hai con số cùng tên nằm cách nhau hai file là bẫy trích dẫn sai; nên đặt tên khác nhau |
| `manifest.json` → `evaluation_cases: 100` | — | `smart_search_service.py:19` nói *"tập test 61 ca"*, `:15` nói *"68 ca in-scope"* | **Chưa rõ**. Ba con số (100/68/61) chưa được đối chiếu ở đâu; cần một dòng giải thích quan hệ giữa chúng trước khi trích ra ngoài |

---

## 10. Tóm tắt cho người chấm

Cái gì đã có, đo được, chỉ ra được trong mã:

- **5 lớp chống bịa**, lớp sớm nhất nằm ở tầng giao thức (`enum` trong tool schema) chứ không
  phải trong prompt — model *về mặt cấu trúc* không trả về được giá trị ngoài danh sách.
- **Fail-closed ở chỗ nguy hiểm nhất**: predicate không điều kiện = khớp toàn dân → ném lỗi.
- **LLM không viết chữ hiển thị, không sinh số, không tóm tắt nội dung pháp lý.**
- **Từ chối trung thực có ba kết cục**, không có nhánh "trả đại thủ tục gần nhất"; 16/16 ca từ
  chối đúng, 0 từ chối oan trên tập test hiện có.
- **`uncertain` là câu trả lời hợp lệ** ở đối chiếu OCR — không đổ lỗi cho người dân vì lỗi máy.
- **Human-in-the-loop bắt buộc** cho mọi nội dung pháp lý; AI không có quyền chặn hồ sơ, và mỗi
  lần cán bộ phủ quyết AI đều được ghi lại (`overrode_ai_issues`) để đo lại chính AI.
- **Riêng tư là kiến trúc, không phải chính sách**: telemetry không có trường chứa nội dung;
  Radar giao câu hỏi chứ không nhận câu trả lời; dân tộc/tôn giáo khoá cứng, nhóm máu không tồn
  tại trong từ vựng.
- **Người dân phân biệt được** cảnh báo nào máy kiểm được, cảnh báo nào AI đoán — kể cả khi
  dùng trình đọc màn hình, và có test khoá bất biến đó.
- **Đo hiệu quả bằng holdout randomization 10%**, với ba luật đếm cố ý nghiêng về phía làm kết
  quả xấu đi; gợi ý không hiệu quả sau 500 phiên tự rút.

Cái gì chưa có, nói thẳng: bộ eval độc lập (§9.1), thoả thuận xử lý dữ liệu với nhà cung cấp
OCR (§9.2), rate limit và trần chi phí (§9.3), luật form đã thẩm định (§9.4), độ phủ 19/25 thủ
tục (§9.5).
