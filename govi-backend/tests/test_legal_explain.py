from app.services.ai.legal_citation import extract_citation, normalize_citation
from app.services.ai.legal_explain_service import official_search_links


def test_normalize_thong_tu():
    assert normalize_citation("Thông tư số 66/2023/TT-BCA") == "Thông tư số 66/2023/TT-BCA"
    assert normalize_citation("theo Thông tư 66/2023/TT-BCA quy định") == "Thông tư số 66/2023/TT-BCA"


def test_normalize_nghi_dinh():
    assert normalize_citation("Nghị định 08/2020/NĐ-CP") == "Nghị định số 08/2020/NĐ-CP"
    assert extract_citation("theo Nghị định số 112/2021/NĐ-CP") == "Nghị định số 112/2021/NĐ-CP"


def test_normalize_luat():
    assert normalize_citation("Luật số 59/2014/QH13") == "Luật số 59/2014/QH13"


def test_normalize_quyet_dinh():
    assert extract_citation("Quyết định 100/QĐ-TTg") == "Quyết định số 100/QĐ-TTg"


def test_normalize_thong_tu_lien_tich():
    assert (
        extract_citation("Thông tư liên tịch 04/2021/TTLT-BCA-BTP")
        == "Thông tư liên tịch số 04/2021/TTLT-BCA-BTP"
    )


def test_normalize_cong_van():
    assert extract_citation("Công văn số 1234/2022/CV-BCA") == "Công văn số 1234/2022/CV-BCA"


def test_normalize_invalid():
    assert normalize_citation("hello") is None


def test_official_search_links():
    links = official_search_links("Thông tư số 66/2023/TT-BCA")
    assert len(links) >= 2
    assert "thuvienphapluat.vn" in links[0].url
