# Govi Radar — "Luật đi tìm người"

> Tính năng số 5 trong `solution.md`, mở rộng: Nhà nước ban hành chính sách mới → Govi đọc
> chính sách, nhận diện nhóm thụ hưởng, và **nhắc đúng người**. Cộng thêm hai nguồn tín hiệu
> nữa mà dữ liệu công dân cho phép làm ngay: **giấy tờ sắp hết hạn** và **sự kiện đời sống**.
>
> **Giả định triển khai:** Govi được đưa vào trong lòng Nhà nước, truy cập được Trung tâm dữ
> liệu quốc gia. Hiện thực hoá qua `GET /api/v1/profile?citizen_id=` (đang là mô phỏng —
> xem §9.5).

---

## 0. Nguyên tắc bất di bất dịch

1. **AI không được tự công bố diễn giải pháp luật.** Mọi PolicyCard do Claude trích phải qua
   người duyệt mới lên bản chính thức. Không trích dẫn điều/khoản → cấm xuất bản.
2. **Không hứa quyền lợi.** Luôn là *"Bạn **có thể** thuộc nhóm đủ điều kiện"*, kèm căn cứ và
   dòng "quyết định cuối thuộc cơ quan có thẩm quyền".
3. **Govi biên dịch luật thành truy vấn — không ôm dữ liệu dân.** Xem §5.2: đây là điều khiến
   kiến trúc này triển khai được trong bộ máy thật.
4. **Không lưu kết quả khớp.** Bảng "ai thuộc diện hộ nghèo/bệnh hiểm nghèo" là suy luận nhạy
   cảm. Chỉ lưu *đã nhắc ai, về chính sách nào, lúc nào*, có thời hạn xoá. Cần thì tính lại.
5. **Đồng ý và tắt được, có kiểm toán.** Tắt phải thật sự chặn xử lý ở server, không phải chỉ
   ẩn giao diện.
6. **Thuộc tính nhạy cảm bị khoá cứng.** Dân tộc, tôn giáo, nhóm máu, tình trạng sức khoẻ —
   xem §3.3. Đây là chốt chặn quan trọng nhất của cả thiết kế.

---

## 1. Ba nguồn tín hiệu

Dữ liệu công dân đủ giàu để Radar không chỉ là "nhắc chính sách". Ba loại tín hiệu, chung một
đường ống, chung một giao diện thẻ:

| Loại | Sinh ra từ | Cần soạn chính sách? | Ví dụ |
|---|---|---|---|
| **`quyen_loi`** | PolicyCard khớp hồ sơ | ✅ có | "Bạn có thể được miễn thuế TNCN theo NĐ 70/2026" |
| **`han_giay_to`** | ngày hết hạn trong hồ sơ | ❌ không | "Thẻ tạm trú của bạn hết hạn sau 54 ngày" |
| **`su_kien_doi`** | mốc đời người suy từ hồ sơ | ❌ không | "Con bạn đủ 6 tuổi — đăng ký nhập học lớp 1" |

Hai loại sau **chạy được ngay không cần chờ soạn chính sách nào** — quan trọng cho demo, và
thật ra là thứ người dân cảm nhận giá trị nhanh nhất.

### 1.1. `han_giay_to` — quét thẳng từ hồ sơ

| Trường | Thủ tục nhắc |
|---|---|
| `profile.idExpiryDate` | cấp đổi thẻ căn cước |
| `linkedRecords.immigration.visaExpiry` | gia hạn thị thực |
| `linkedRecords.immigration.residenceCardExpiry` | gia hạn thẻ tạm trú |
| `linkedRecords.immigration.passportExpiry` | (cảnh báo, thủ tục nước ngoài) |
| `linkedRecords.driverLicense.expiryDate` | đổi giấy phép lái xe |
| `linkedRecords.socialInsurance.healthInsuranceValidUntil` | gia hạn BHYT |

Ngưỡng nhắc theo bậc: **90 / 30 / 7 ngày** trước hạn, mỗi bậc nhắc **một lần**. Quá hạn →
đổi giọng sang khẩn và nêu hệ quả (phạt, gián đoạn quyền lợi).

> Dữ liệu mẫu sẵn có để demo (hôm nay 18/7/2026): Michael Carter — visa + thẻ tạm trú + thẻ căn
> cước đều hết hạn **10/9/2026 (còn 54 ngày)**; Nguyễn Minh Anh — BHYT hết **30/9/2026**.
> Tức là bật tính năng lên là có thẻ hiện ngay, không cần dựng thêm dữ liệu.

### 1.2. `su_kien_doi` — mốc đời người

Suy từ `children[]`, `dateOfBirth`, `maritalStatus`, `dateOfDeath`, `businesses[]`:

| Mốc | Suy từ | Nhắc |
|---|---|---|
| Trẻ mới sinh trong hộ | `children[]` có mục < 60 ngày tuổi | liên thông khai sinh – thường trú – BHYT |
| Con đủ 6 tuổi | tuổi con | nhập học lớp 1 |
| Con đủ 14 tuổi | tuổi con | làm thẻ căn cước lần đầu |
| Công dân đủ 60/62 tuổi | `dateOfBirth` | hưởng lương hưu, thẻ người cao tuổi |
| Có người mất trong hộ | `dateOfDeath` | khai tử, mai táng phí, thừa kế |
| Hộ kinh doanh mới đăng ký | `businesses[].registeredDate` | khai thuế ban đầu, giấy phép con theo ngành |

Mốc tuổi con dựa vào `children[].personalId` — **không cần** biết ngày sinh của con: 6 chữ số
đầu số định danh mã hoá năm sinh theo quy định về cấu trúc số định danh cá nhân. *(Cần đối chiếu
lại văn bản trước khi cài — xem §11.)*

---

## 2. Kiến trúc

```
Văn bản pháp luật
      │
      ▼
[backend] Claude trích ──► PolicyCard (draft) ──► [portal] người duyệt ──► published
                                                                              │
                                    ┌─────────────────────────────────────────┘
                                    ▼
                       ┌────────────────────────────┐
                       │  Bộ máy Radar (server)     │
                       │  predicate ⨯ hồ sơ         │
                       └────────────────────────────┘
                          ▲                    │
      GET /profile        │                    ▼
   (Trung tâm dữ liệu ────┘            Thẻ tín hiệu
    quốc gia)                                 │
                            ┌─────────────────┼─────────────────┐
                            ▼                 ▼                 ▼
                     extension trong    VNeID / Zalo /    portal cán bộ
                       cổng DVC             SMS            (chế độ đại diện)
```

### 2.1. Hai cơ chế chạy — khác nhau về quyền, không chỉ về kỹ thuật

Đây là chỗ dễ thiết kế sai nhất. API hồ sơ là **tra cứu theo từng công dân**
(`fetch_profile(citizen_id)`), **không phải bảng quét được**. Trung tâm dữ liệu quốc gia thật
cũng vậy — không ai cấp quyền scan toàn dân. Nên tách rõ:

**A. Kéo (pull) — khi công dân xuất hiện.** Người dân đăng nhập VNeID / mở cổng → lấy hồ sơ của
**chính họ** → chạy toàn bộ chính sách + luật hạn + mốc đời trên một hồ sơ đó → hiện thẻ.

- Khớp N chính sách × 1 người → rẻ, chạy đồng bộ trong vài trăm ms.
- Uỷ quyền tự nhiên: họ tự đăng nhập, tự xem hồ sơ mình.
- **Không cần quyền truy cập hàng loạt.** Chạy được ngay hôm nay.
- Hạn chế: chỉ với tới người có xuất hiện.

**B. Đẩy (push) — chiến dịch, tới cả người không xuất hiện.** Đây mới đúng nghĩa "luật đi tìm
người". Cần quét toàn dân — mà Govi **không nên** có quyền đó.

Cách giải: **Govi biên dịch predicate thành truy vấn, cơ quan giữ dữ liệu tự chạy trên hệ của
mình, tự gửi thông báo.** Govi giao *câu hỏi*, không nhận *câu trả lời*. Xem §5.2.

Kết quả: Govi không bao giờ cần bản sao dữ liệu dân — vừa là điều kiện để được duyệt tích hợp
thật, vừa là câu trả lời gọn cho mọi chất vấn về quyền riêng tư.

---

## 3. Từ vựng thuộc tính

### 3.1. Bám thẳng vào `CitizenProfile` + `LinkedRecords`

Khác bản trước (suy đoán từ form, thưa và thô), giờ thuộc tính **ánh xạ 1-1 vào trường có thật**,
kèm nguồn pháp lý:

| Thuộc tính | Nguồn | Kiểu |
|---|---|---|
| `person.age` | `dateOfBirth` (Đ.9 k.4) | number |
| `person.gender` | `gender` (k.5) | `Nam\|Nữ` |
| `person.nationality` | `nationality` (k.11) | enum |
| `person.is_foreigner` | suy từ `nationality` | bool |
| `person.hometown_province` | `hometown` (k.8) | enum tỉnh |
| `person.marital_status` | `maritalStatus` (k.21) | enum |
| `person.is_alive` | `dateOfDeath is None` (k.24) | bool |
| `residence.province` | `province` | enum tỉnh |
| `residence.status` | `residenceStatus` | `Thường trú\|Tạm trú\|Lưu trú` |
| `residence.is_head_of_household` | `relationshipToHead == "Chủ hộ"` (k.22) | bool |
| `household.size` | `len(householdMembers) + 1` | number |
| `household.child_count` | `len(children)` (k.15) | number |
| `household.min_child_age` / `max_child_age` | suy từ `children[]` | number |
| `id.expiry_date` / `id.days_to_expiry` | `idExpiryDate` (k.14) | date / number |
| `id.has_old_cmnd` | `oldIdNumber` (k.13) | bool |
| `occupation.raw` | `occupation` ⚠️ ngoài Đ.9 | string |
| `occupation.group` | Claude phân nhóm từ `occupation` | enum |
| `education.level` | `educationLevel` ⚠️ ngoài Đ.9 | ordinal |
| `tax.has_code` / `tax.status` | `linkedRecords.tax` | bool / enum |
| `si.status` | `socialInsurance.status` | enum |
| `si.health_days_to_expiry` | `healthInsuranceValidUntil` | number |
| `business.count` | `len(businesses)` | number |
| `business.type` | `businesses[].businessType` | enum |
| `business.industry_raw` / `business.industry_group` | `mainIndustry` | string / enum |
| `business.years_active` | `registeredDate` | number |
| `land.parcel_count` / `land.total_area_m2` / `land.types` | `landRecords[]` | number / enum[] |
| `license.classes` | `driverLicense.classes` | enum[] |
| `license.days_to_expiry` | `driverLicense.expiryDate` | number |
| `immi.visa_type` / `immi.visa_days_to_expiry` | `immigration` | enum / number |
| `immi.residence_card_days_to_expiry` | `immigration` | number |

Trường `occupation` và `educationLevel` **đã bị bỏ khỏi Điều 9 Luật Căn cước 2023** (`schemas/profile.py`
ghi rõ điều này). Predicate dùng chúng phải được đánh dấu `sourceCaveat` và hiển thị trên thẻ:
*"dựa trên thông tin nghề nghiệp bạn đã khai — không lấy từ CSDL dân cư"*.

### 3.2. Vẫn giữ từ vựng đóng — nhưng bây giờ là vì lý do khác

Bản trước đóng từ vựng để bảo vệ quyền riêng tư. Giờ dữ liệu đã có sẵn, lý do đổi thành:

1. **Biên dịch được thành truy vấn** (§5.2) — thuộc tính tự do thì không.
2. **Kiểm toán được** — cán bộ duyệt đọc hiểu, thanh tra rà được chính sách nào chạm dữ liệu nào.
3. **Chặn LLM bịa điều kiện** — không ánh xạ được thì phải báo cáo, không được sáng tạo.

Điều kiện không diễn đạt nổi → `unmappedConditions[]`, người duyệt xử lý tay. Cấm LLM tự đẻ
thuộc tính mới.

### 3.3. ⚠️ Thuộc tính nhạy cảm — khoá cứng

Hồ sơ có `ethnicity` (dân tộc), `religion` (tôn giáo), `bloodType` (nhóm máu). Về kỹ thuật thì
viết được predicate lọc người theo tôn giáo. **Đây là rủi ro nghiêm trọng nhất của việc chuyển
sang chế độ server**, và phải chặn bằng cơ chế chứ không bằng lời hứa:

| Nhóm | Xử lý |
|---|---|
| `bloodType`, dữ liệu sinh trắc | **Không đưa vào từ vựng.** Không dùng cho việc gì. |
| `ethnicity`, `religion` | Vào từ vựng nhưng **khoá**. Predicate dùng tới → `requiresElevatedReview = true`: phải **hai người duyệt**, phải ghi cơ sở pháp lý cho phép phân biệt (vd chính sách dân tộc thiểu số là hợp pháp và cần thiết), và ghi vào sổ kiểm toán vĩnh viễn. |
| `landRecords`, `tax`, `si` | Chỉ dùng khi chính sách nêu đích danh; cấm dùng để suy ra mức sống. |

Cấm tuyệt đối: predicate suy ra **tình trạng nghèo, bệnh tật, tín ngưỡng** từ tổ hợp thuộc tính
gián tiếp. Cách chặn thực tế: mọi predicate chạm nhóm khoá đều bị chặn ở tầng service (không phải
chỉ trong prompt), và hiện cờ đỏ trong hàng đợi duyệt.

---

## 4. PolicyCard & predicate

### 4.1. Hình dạng

```jsonc
{
  "slug":          "pol_nd70_2026",
  "version":       3,
  "kind":          "quyen_loi",
  "title":         "Miễn thuế TNCN cho nhân lực công nghệ cao",
  "issuer":        "Chính phủ",
  "docNo":         "Nghị định 70/2026/NĐ-CP",
  "effectiveFrom": "2026-07-01",
  "deadline":      "2026-12-31",
  "benefitPlain":  "Miễn 100% thuế thu nhập cá nhân trong 5 năm...",
  "predicate":     { /* §4.2 */ },
  "linkedProcedures": [{ "maThuTuc": "1.004194", "label": "...", "url": "..." }],
  "citations":     [{ "text": "Điều 5 khoản 2 NĐ 70/2026/NĐ-CP", "url": "..." }],
  "sensitivity":   "normal",       // normal | elevated
  "minCohortSize": 50              // §9.3
}
```

Chỉ nội bộ, không lộ ra ngoài: `confidence`, `sourceText`, `status`, `reviewedBy`, `unmappedConditions`.

### 4.2. Văn phạm predicate

```jsonc
{"all":[...]} | {"any":[...]} | {"not": node}
{"eq":  ["attr", value]}
{"in":  ["attr", [v1, v2]]}
{"gte"/"lte"/"gt"/"lt": ["attr", n]}
{"between": ["attr", lo, hi]}
{"has":  "attr"}
{"count_gte": ["attr", n]}          // với thuộc tính mảng
```

Node lá được kèm `"because"` — câu giải thích để thẻ nói được *vì sao bạn khớp*:

```jsonc
{"eq": ["business.type", "Hộ kinh doanh"], "because": "bạn đang là chủ hộ kinh doanh"}
```

Không toán tử số học, không vòng lặp, không tham chiếu ngoài. Đánh giá bằng bộ interpreter
tường minh — **không `eval`, không dựng chuỗi SQL bằng nối chuỗi** (xem §5.2).

### 4.3. Logic ba giá trị

Hồ sơ vẫn có thể khuyết (`linkedRecords` nhánh nào không được cấp quyền tra thì rỗng — chính
docstring của `LinkedRecords` nói vậy). Nên giữ `true` / `false` / `unknown` theo Kleene:

| | quy tắc |
|---|---|
| lá, thuộc tính vắng | `unknown` |
| `all` | `false` nếu có `false`; `unknown` nếu còn `unknown`; ngược lại `true` |
| `any` | `true` nếu có `true`; `unknown` nếu còn `unknown`; ngược lại `false` |
| `not` | đảo `true`/`false`, giữ `unknown` |

Xử lý: `true` → hiện thẻ. `false` → bỏ. **`unknown` → không hiện thẻ quyền lợi, nhưng ghi vào
báo cáo "thiếu dữ liệu để xét"** cho cơ quan — con số này chính là bằng chứng nguồn dữ liệu nào
đang thiếu liên thông, một đầu ra có giá trị cho Nhà nước.

Kleene ba giá trị **chính là ngữ nghĩa `NULL` của SQL** — nên cùng một predicate cho cùng kết quả
dù chạy ở interpreter hay chạy dưới dạng truy vấn. Không phải định nghĩa lại lần hai.

---

## 5. Backend

### 5.1. Bảng

```python
class Policy(SQLModel, table=True):        # __tablename__ = "policies"
    id: uuid.UUID; slug: str; version: int          # slug UNIQUE
    kind: str                                        # quyen_loi | han_giay_to | su_kien_doi
    title: str; issuer: str; doc_no: str
    effective_from: date | None; deadline: date | None   # deadline index
    benefit_plain: str; summary_plain: str
    predicate: dict; linked_procedures: list; citations: list
    status: str                                      # draft|approved|published|retracted (index)
    sensitivity: str                                 # normal | elevated
    min_cohort_size: int
    confidence: float | None; source_text: str | None; source_url: str | None
    unmapped_conditions: list
    reviewed_by: str | None; reviewed_at: datetime | None
    second_reviewed_by: str | None                   # bắt buộc khi sensitivity=elevated
    created_at: datetime; updated_at: datetime

class RadarConsent(SQLModel, table=True):  # __tablename__ = "radar_consents"
    citizen_id_hash: str                    # SHA-256(personalId + pepper) — PK, không lưu ID thô
    channels: dict                          # {"portal":true,"vneid":true,"zalo":false,"sms":false}
    kinds: dict                             # bật/tắt theo từng loại tín hiệu §1
    granted_at: datetime; revoked_at: datetime | None
    updated_at: datetime

class RadarNotice(SQLModel, table=True):   # __tablename__ = "radar_notices"
    id: uuid.UUID
    citizen_id_hash: str                    # index
    policy_slug: str                        # index
    channel: str; state: str                # sent|opened|dismissed|converted
    sent_at: datetime
    expires_at: datetime                    # BẮT BUỘC — dọn tự động, mặc định +180 ngày
```

`radar_notices` cố ý **không lưu vì sao khớp**, không lưu ảnh chụp hồ sơ. Chỉ đủ để chống nhắc
trùng và đo độ phủ. Job dọn theo `expires_at` chạy hằng ngày.

`citizen_id_hash` dùng pepper trong Secret Manager, **không** lưu số định danh thô — hạn chế
thiệt hại nếu bảng bị lộ.

### 5.2. Biên dịch predicate → truy vấn (cơ chế đẩy)

Vì từ vựng đóng, mỗi thuộc tính ứng với **một cột đã biết**. Trình biên dịch duyệt AST, sinh
mệnh đề tham số hoá:

```
{"all":[{"eq":["business.type","Hộ kinh doanh"]},
        {"gte":["business.years_active",2]}]}
   ↓
WHERE business_type = :p1 AND business_years_active >= :p2
```

Bắt buộc:
- **Tham số hoá tuyệt đối.** Không nối chuỗi giá trị vào SQL, kể cả khi giá trị từ enum đã kiểm.
- Tên cột **tra bảng ánh xạ**, không lấy từ input.
- `NULL` giữ nguyên ngữ nghĩa ba giá trị → hàng `unknown` không rơi vào tập khớp.

Đầu ra của Govi cho cơ chế đẩy là **truy vấn + PolicyCard đã duyệt**, giao cho cơ quan giữ dữ
liệu chạy. Govi không nhận lại danh sách công dân — chỉ nhận **số lượng** (để kiểm tra ngưỡng
§9.3 và đo độ phủ).

### 5.3. Service

| File | Vai trò |
|---|---|
| `services/radar/vocabulary.py` | Bảng từ vựng, ánh xạ `ProfileResponse` → dict thuộc tính, nhóm khoá §3.3 |
| `services/radar/predicate.py` | Interpreter ba giá trị + trình biên dịch truy vấn + validator |
| `services/radar/match_service.py` | Khớp 1 hồ sơ × N chính sách, xếp hạng, lọc trùng qua `radar_notices` |
| `services/radar/expiry_service.py` | Sinh tín hiệu `han_giay_to` (§1.1) — thuần luật, không cần chính sách |
| `services/radar/life_event_service.py` | Sinh tín hiệu `su_kien_doi` (§1.2) |
| `services/ai/policy_extract_service.py` | Claude trích văn bản → PolicyCard draft (tool-use, theo khuôn `validate_service.py`) |

### 5.4. Endpoint

| Method | Path | Auth | Ghi chú |
|---|---|---|---|
| GET | `/api/v1/radar/signals?citizen_id=` | phiên công dân | **Chủ lực.** Trả toàn bộ thẻ đã xếp hạng cho 1 người (cơ chế kéo §2.1A) |
| GET | `/api/v1/radar/consent` · PUT | phiên công dân | Đọc/ghi đồng ý theo kênh & loại |
| POST | `/api/v1/radar/notices/{id}/state` | phiên công dân | `opened\|dismissed\|converted` |
| POST | `/api/v1/policies/extract` | admin | Văn bản → PolicyCard draft |
| POST | `/api/v1/policies/{slug}/dry-run` | admin | Chạy thử trên persona mẫu + trả **số lượng** khớp |
| POST | `/api/v1/policies/{slug}/campaign` | admin | Sinh truy vấn cho cơ chế đẩy (§5.2) |

`GET /radar/signals` gộp cả ba loại tín hiệu, sắp xếp: **quá hạn → sắp hết hạn → hạn nộp gần →
mới ban hành**. Trả tối đa 20, kèm `totalCount`.

> **Nợ kỹ thuật phải ghi ra:** backend hiện **chưa có tầng auth nào**, portal còn `TODO(auth)`.
> "Phiên công dân" ở trên chưa tồn tại. Mức demo: `citizen_id` truyền thẳng như `/profile` hiện
> nay, endpoint admin chặn bằng `X-Govi-Admin-Token`. **Không giả vờ đây là auth thật** — và
> đây là hạng mục chặn đường lên production, phải nêu trong tài liệu kiến trúc.

---

## 6. Portal — soạn, duyệt, đo

Theo khuôn `features/*` (`schema.ts` / `queries.ts` / `actions.ts` / component), thêm mục
`/chinh-sach` vào `components/layout/nav.ts`.

**6.1. Tạo** (`/chinh-sach/moi`) — hai chế độ đổ về cùng một form:
dán văn bản → **"Nhờ Govi trích"** (`/policies/extract`), hoặc nhập tay từ đầu.

**6.2. Duyệt** — hai cột: văn bản gốc (highlight đoạn được trích) ‖ PolicyCard sửa được.
`PredicateBuilder` là component **dùng chung cho cả tạo lẫn duyệt**: bộ chọn theo từ vựng,
không phải ô JSON thô — người duyệt là cán bộ pháp chế, không phải dev. Cờ đỏ cho
`unmappedConditions[]` và cho predicate chạm nhóm khoá §3.3.

**6.3. "Xem thử ai sẽ nhận"** — chạy predicate trên 3 persona mẫu + trả số lượng khớp thật.
Đây là chốt chặn accuracy hiệu quả nhất: biến biểu thức trừu tượng thành hệ quả cụ thể trước
mắt người duyệt.

**6.4. Máy trạng thái**

```
draft ──duyệt──► approved ──publish──► published ──retract──► retracted
  ▲                                        │
  └────────────  sửa nội dung  ◄────────────┘   (tạo version mới, không sửa đè bản đang chạy)
```

`sensitivity = elevated` → `publish` bị chặn tới khi có **hai người duyệt khác nhau**.
`citations` rỗng hoặc predicate dùng thuộc tính ngoài từ vựng → chặn ở tầng service, có test.

**6.5. Tab "Độ phủ chính sách"** — từ `radar_notices`: mỗi chính sách bao nhiêu lượt gửi / mở /
chuyển sang kê khai, cộng số **"thiếu dữ liệu để xét"** (§4.3). Ghép cạnh dashboard Form Health
thành bộ đôi cho cơ quan quản lý: *thủ tục nào làm dân sai* + *chính sách nào không tới được dân*.

---

## 7. Giao diện người dân

**7.1. Trong extension** — thêm nhóm `content_scripts` cho trang chủ cổng; `radar-ui.js` gọi
`GOVI_RADAR_SIGNALS` qua `background.js` (thêm vào bảng `HANDLERS` cạnh `GOVI_VALIDATE`).
Cần `permissions: ["storage"]` + `action.default_popup` (manifest hiện chưa khai `permissions` nào).

⚠️ **Không dùng `localStorage`.** `profile.js` hiện lưu `govi_profile_v2` vào `localStorage` —
với content script đó **chính là** localStorage của trang cổng, script của cổng đọc được. Radar
đụng dữ liệu nhạy cảm hơn nhiều → **bắt buộc `chrome.storage.local`**, và chỉ cache thẻ đã hiển
thị, **không cache hồ sơ gốc**. *(Đáng rà lại `profile.js` luôn — xem §11.)*

**7.2. Thẻ tín hiệu**

```
┌────────────────────────────────────────────────────┐
│ ⏰ Thẻ tạm trú của bạn hết hạn sau 54 ngày         │
│ Hết hạn 10/09/2026                                 │
├────────────────────────────────────────────────────┤
│ Vì sao bạn thấy thẻ này:                           │
│  • thẻ tạm trú số TT2023004512 hết hạn 10/09/2026  │
│ Nếu để quá hạn: cư trú không hợp pháp, có thể bị    │
│ xử phạt hành chính.                                │
│ Căn cứ: [Điều ... Luật Nhập cảnh...]               │
│                                                     │
│ Govi đối chiếu từ hồ sơ của bạn tại CSDL quốc gia. │
│ Quyết định cuối thuộc cơ quan có thẩm quyền.       │
├────────────────────────────────────────────────────┤
│   [ Kê khai với Govi ]     [ Nhắc tôi sau ]  [ × ] │
└────────────────────────────────────────────────────┘
```

**"Kê khai với Govi"** mở trang thủ tục kèm `#govi-radar=<slug>` → `content.js` tự mở form và
**điền sẵn** từ hồ sơ. Đây là chỗ Radar thôi làm tính năng gắn thêm mà thành **đầu vào** cho bộ
máy intake + soát lỗi đã có — toàn bộ sản phẩm khép thành một vòng.

Tối đa **3 thẻ** cùng lúc, còn lại gộp *"và 4 việc khác"*.

**7.3. Trung tâm quyền lợi** (popup extension + trang trong cổng): danh sách đầy đủ, lịch sử đã
nhắc, và **bảng công tắc** — bật/tắt theo *loại tín hiệu* và theo *kênh* (§9.2).

**7.4. Chế độ cán bộ.** Cán bộ một cửa tra hồ sơ công dân đang tiếp → thấy luôn "công dân này
đang có 2 quyền lợi chưa nhận, 1 giấy tờ sắp hết hạn". Đây là cách với tới người **không dùng
Internet chút nào** — và là điểm mạnh trước ban giám khảo về tính bao trùm. Ràng buộc: chỉ khi
có hồ sơ đang tiếp thật, ghi sổ kiểm toán mọi lần tra.

---

## 8. Đường của người dân — hai kiểu

| | Người chủ động | Người không bao giờ tới |
|---|---|---|
| Kích hoạt | đăng nhập cổng / VNeID | chiến dịch đẩy (§2.1B) |
| Thấy ở | thẻ trong cổng, popup | VNeID / Zalo / SMS, hoặc qua cán bộ |
| Cần quyền | phiên của chính họ | cơ quan giữ dữ liệu tự chạy |

Đây là lý do phải làm **cả hai**. Chỉ có kéo thì tính năng chỉ phục vụ người vốn đã chủ động —
tự mâu thuẫn với chính cái tên "luật đi tìm người".

---

## 9. Quyền riêng tư trong chế độ server

Chuyển sang server không phải bỏ phần riêng tư, mà đổi hình thái của nó.

**9.1. Không tích tụ dữ liệu.** Govi không giữ bản sao hồ sơ dân. Kéo → dùng → vứt, không ghi
xuống. Chỉ ba bảng ở §5.1 tồn tại, và không bảng nào chứa thuộc tính công dân.

**9.2. Đồng ý phân tầng, kiểm toán được.** Bảng `radar_consents` bật/tắt theo **từng loại tín
hiệu × từng kênh**. Nhắc giấy tờ sắp hết hạn khác về bản chất với nhắc chính sách — nên người
dân phải tách được. Thu hồi đồng ý → chặn ở tầng service trước khi khớp, không phải chỉ ẩn UI.

**9.3. Ngưỡng nhóm.** Predicate khớp quá ít người thì bản thân việc gửi thông báo đã tiết lộ
nhiều về người nhận. `minCohortSize` (mặc định 50) — dưới ngưỡng thì **chặn chiến dịch đẩy** và
buộc người duyệt xem lại. Cơ chế kéo không áp ngưỡng (người dân tự xem hồ sơ mình).

**9.4. Sổ kiểm toán.** Mọi lần tra hồ sơ ghi: ai/hệ thống nào tra, vì chính sách nào, lúc nào.
Đây là thứ cơ quan thanh tra sẽ hỏi đầu tiên khi thẩm định tích hợp.

**9.5. Nói thẳng về hiện trạng dữ liệu.** `profile_service.py` là **MOCK** — 3 persona cứng,
`_SOURCE = "Cơ sở dữ liệu quốc gia về dân cư (mô phỏng)"`. Demo phải **tự nói ra là mô phỏng
trước khi bị hỏi**. Chủ động thừa nhận giới hạn làm phần còn lại đáng tin hơn; bị bắt thóp thì
mất sạch uy tín — thứ đắt nhất của một sản phẩm nhà nước. Điểm mạnh có thật để nói: `fetch_profile`
được viết sẵn để **thay thân hàm là xong**, shape không đổi, phần còn lại không phải sửa dòng nào.

---

## 10. Giai đoạn

| GĐ | Nội dung | Vì sao |
|---|---|---|
| **v0** | `expiry_service` + `life_event_service` + `GET /radar/signals` + thẻ trong extension + "Kê khai với Govi" | **Không cần soạn chính sách nào** — dữ liệu mẫu đã có thẻ hiện ngay. Diễn được end-to-end sớm nhất |
| **v1** | Bảng `policies` + `PredicateBuilder` + duyệt + "Xem thử ai sẽ nhận" + tín hiệu `quyen_loi` | Chứng minh AI đọc luật, và chứng minh **có người gác** |
| **v1.1** | `policy_extract_service` (Claude trích tự động) + tab độ phủ + đồng ý phân tầng | Chiều sâu |
| **v2** | Trình biên dịch truy vấn + chiến dịch đẩy + chế độ cán bộ + Zalo/SMS | Tới người không bao giờ tự tới |

Thứ tự này cố ý ngược trực giác: **làm phần không cần AI trước**. Nó chạy được ngay, chứng minh
được đường ống, và giảm rủi ro cho phần AI phía sau.

---

## 11. Rủi ro & việc phải tra lại

1. **AI đọc sai luật.** Chốt: người duyệt bắt buộc + trích dẫn bắt buộc + "Xem thử ai sẽ nhận" +
   thu hồi được. Không bỏ chốt nào.
2. **Phân biệt đối xử qua predicate.** Chốt §3.3 — nhóm khoá, hai người duyệt, sổ kiểm toán.
   Đây là rủi ro lớn nhất khi lên server, và cũng là thứ dễ bị chất vấn nhất.
3. **Nhắc sai/nhắc thừa gây mất niềm tin.** Nhắc theo bậc 90/30/7, mỗi bậc một lần, có "nhắc tôi
   sau", có tắt theo loại.
4. **Chưa có auth** (§5.4) — chặn đường lên production, phải nêu thẳng.
5. **`profile.js` đang dùng `localStorage`** (§7.1) — trang cổng đọc được. Đáng rà lại độc lập
   với tính năng này.
6. **Cần tra lại văn bản trước khi cài, không được đoán:**
   - Cấu trúc số định danh cá nhân có thật sự mã hoá năm sinh không (§1.2) — nếu không chắc thì
     lấy tuổi con qua `fetch_profile(child.personalId)` thay vì suy từ số.
   - Tuổi nghỉ hưu theo lộ trình Bộ luật Lao động 2019 (nam/nữ khác nhau, tăng dần theo năm).
   - Hiện trạng pháp luật bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP và văn bản sau đó) —
     cơ sở pháp lý cho xử lý dữ liệu kiểu này. **Tôi không chắc về hiện trạng; phải tra.**
   - Mức phạt/hệ quả khi để giấy tờ quá hạn (dùng trong câu chữ thẻ §7.2).

   Đúng tinh thần dự án: *không bao giờ đoán luật* — những chỗ trên phải có căn cứ mới được viết
   vào sản phẩm.

---

## 12. Định nghĩa Done (v0 + v1)

- [ ] `vocabulary.py`: ánh xạ `ProfileResponse` → thuộc tính §3.1, có test cho cả 3 persona mẫu.
- [ ] Nhóm khoá §3.3 chặn ở **tầng service**: predicate chạm `ethnicity`/`religion` mà
      `sensitivity != elevated` → từ chối lưu; `bloodType` không tồn tại trong từ vựng. **Có test.**
- [ ] `predicate.py`: interpreter ba giá trị, **test đủ `true`/`false`/`unknown`**; validator từ
      chối thuộc tính lạ; trình biên dịch truy vấn **tham số hoá** (test chống SQL injection).
- [ ] `expiry_service` sinh đúng thẻ cho persona `048290001234` (visa/thẻ tạm trú/căn cước hết
      hạn 10/9/2026) và `079203045678` (BHYT hết 30/9/2026) theo bậc 90/30/7.
- [ ] `GET /radar/signals` gộp 3 loại, xếp hạng đúng, chống nhắc trùng qua `radar_notices`.
- [ ] Migration Alembic `0002` cho `policies` + `radar_consents` + `radar_notices`; khai đủ vào
      `app/models/__init__.py`; mirror tay sang `govi-portal/db/schema.ts`.
- [ ] Job dọn `radar_notices` theo `expires_at` chạy được.
- [ ] Portal: tạo/duyệt/publish/retract chạy; `PredicateBuilder` dùng chung; publish bị chặn khi
      thiếu `citations`, khi có `unmappedConditions`, hoặc khi `elevated` mà thiếu người duyệt thứ hai.
- [ ] Extension: thẻ hiện trong cổng, `chrome.storage.local` (**không** `localStorage`), không
      cache hồ sơ gốc; "Kê khai với Govi" mở đúng thủ tục với ô điền sẵn.
- [ ] Tắt được thật: revoke đồng ý → `GET /radar/signals` trả rỗng, kiểm ở **tầng service** chứ
      không phải tầng UI.
- [ ] **Kiểm chứng riêng tư:** grep toàn bộ 3 bảng — không có thuộc tính công dân nào lọt vào;
      `radar_notices` không lưu lý do khớp; không lưu số định danh thô ở đâu.
- [ ] Không regression: tắt Radar / backend lỗi → extension vẫn kê khai + soát lỗi bình thường.
