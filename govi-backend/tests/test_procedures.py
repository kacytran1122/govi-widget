"""Danh mục thủ tục cho trang `/thu-tuc`.

Điều đáng ghim nhất ở đây KHÔNG phải con số 135, mà là chuyện `smartSearch` phải
đúng: nó là tuyên bố "thủ tục này Govi dám trích dẫn luật". Gắn nhầm cờ sang một
thủ tục chưa thẩm định thì portal sẽ hứa hộ một thứ backend không làm được.
"""

from app.services.insights.form_defs import all_forms
from app.services.procedure_catalog_service import _smart_search_codes, list_catalog

BASE = "/api/v1/admin/procedures"

# Có biểu mẫu VÀ nằm trong 25 dịch vụ thiết yếu — xem procedure_cards.json.
PROC_COVERED = "1.004194"  # Đăng ký tạm trú
# Có biểu mẫu nhưng KHÔNG có tra cứu thông minh.
PROC_FORM_ONLY = "2.001646"  # Cấp Giấy phép sản xuất rượu công nghiệp


async def test_danh_muc_tra_ve_moi_thu_tuc_co_bieu_mau(client):
    r = await client.get(BASE)
    assert r.status_code == 200
    body = r.json()

    assert body["total"] == len(all_forms())
    assert len(body["items"]) == body["total"]


async def test_dem_dung_section_field_upload(client):
    r = await client.get(BASE)
    item = next(i for i in r.json()["items"] if i["maThuTuc"] == PROC_COVERED)

    form = all_forms()[PROC_COVERED]
    assert item["title"] == form["title"]
    assert item["fields"] == len(form["fields"])
    assert item["uploads"] == len(form["uploads"])
    assert item["requiredFields"] == sum(1 for f in form["fields"] if f.get("required"))
    # `forms.json` làm phẳng section vào field → đếm bằng tập tên, không phải len().
    assert item["sections"] == len({f["section"] for f in form["fields"]})
    assert item["requiredFields"] <= item["fields"]


async def test_co_bieu_mau_khong_dong_nghia_co_tra_cuu_thong_minh(client):
    """Ranh giới an toàn của sản phẩm: biểu mẫu phủ rộng, trích dẫn luật phủ hẹp."""
    r = await client.get(BASE)
    body = r.json()
    by_ma = {i["maThuTuc"]: i for i in body["items"]}

    assert by_ma[PROC_COVERED]["smartSearch"] is True
    assert by_ma[PROC_FORM_ONLY]["smartSearch"] is False

    # Tập có tra cứu phải là tập CON THỰC SỰ của tập có biểu mẫu — bằng nhau nghĩa
    # là cờ bị gắn bừa cho tất cả.
    assert 0 < body["withSmartSearch"] < body["total"]
    assert body["withSmartSearch"] == sum(1 for i in body["items"] if i["smartSearch"])


async def test_so_the_tra_cuu_la_25_dich_vu_thiet_yeu(client):
    """Con số portal hiện ra là 25 (số THẺ), không phải số mã dịch vụ — một thẻ
    gom nhiều mã, nên hai con số khác nhau và không được lẫn."""
    r = await client.get(BASE)
    body = r.json()

    assert body["smartSearchCards"] == 25
    assert body["smartSearchCards"] != len(_smart_search_codes())


async def test_sap_xep_on_dinh_theo_ten(client):
    items = (await client.get(BASE)).json()["items"]
    titles = [(i["title"] or "").casefold() for i in items]
    assert titles == sorted(titles)


async def test_danh_muc_dong_voi_khach_vang_lai(anon_client):
    """Độ phủ sản phẩm là thông tin vận hành nội bộ — không mở như `/insights`."""
    r = await anon_client.get(BASE)
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "unauthorized"


def test_service_doc_dung_mot_duong_forms_json():
    """Service không được tự mở lại `forms.json`: lệch đường đọc là lệch dữ liệu."""
    catalog = list_catalog()
    assert {i.ma_thu_tuc for i in catalog.items} == set(all_forms())
