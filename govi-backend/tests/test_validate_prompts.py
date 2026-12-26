"""Prompt validate — thủ tục ngoài checklist CT01 vẫn có grounding riêng."""

from app.services.ai import validate_service as validate_module
from app.services.ai.prompts import (
    _DEFAULT_INTERNAL_CHECKS,
    _internal_checklist,
    build_ocr_crosscheck_prompt,
    build_validate_prompt,
)


def test_thu_tuc_1011612_khong_dung_checklist_ct01():
    checklist = _internal_checklist("1.001612")
    assert "CT01" not in checklist
    assert "Hộ kinh doanh" in checklist
    assert "CT01" not in checklist
    assert "hộ gia đình" in checklist
    assert checklist != _DEFAULT_INTERNAL_CHECKS.strip()


def test_thu_tuc_chua_cau_hinh_dung_checklist_mac_dinh():
    checklist = _internal_checklist("9.999999").strip()
    assert checklist == _DEFAULT_INTERNAL_CHECKS.strip()


def test_ocr_prompt_1011612_co_role_map():
    prompt = build_ocr_crosscheck_prompt(
        "1.001612",
        {
            "ten_ho_kinh_doanh": "Hộ kinh doanh Nguyễn Văn A",
            "ho_ten_chu_ho": "Nguyễn Văn A",
        },
        "file_giay_de_nghi",
        "don.pdf",
    )
    assert "1.001612" in prompt
    assert "ten_ho_kinh_doanh" in prompt
    assert "CHỦ HỘ" in prompt
    assert "CT01" not in prompt


def test_build_validate_prompt_generic():
    text = build_validate_prompt("1.001612", {"ten_ho_kinh_doanh": "Hộ kinh doanh A"})
    assert "1.001612" in text
    assert "ten_ho_kinh_doanh" in text


async def test_semantic_validate_goi_llm_cho_thu_tuc_ngoai_checklist(monkeypatch):
    calls: list[str] = []

    async def _fake(**kwargs):
        calls.append(kwargs["user"])
        return {"issues": []}

    monkeypatch.setattr(validate_module, "call_tool", _fake)
    monkeypatch.setattr(
        validate_module.settings,
        "fpt_marketplace_api_key",
        "test-key",
        raising=False,
    )

    await validate_module._semantic_validate(
        "1.001612",
        {"ten_ho_kinh_doanh": "Hộ kinh doanh Test"},
        [],
    )
    assert calls
    assert "1.001612" in calls[0]
