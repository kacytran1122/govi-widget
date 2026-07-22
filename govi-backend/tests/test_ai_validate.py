"""HTTP test cho `/api/v1/ai/validate` — luồng demo chính của extension.

AI thật bị mock: cần khẳng định route nhận đúng payload, trả đúng shape
ValidateResponse, và xử lý lỗi đầu vào — không phụ thuộc FPT Marketplace.
"""

import json

import pytest

from app.api.v1 import ai as ai_api
from app.schemas.common import Issue, ValidateResponse
from app.services.ai import validate_service as validate_module

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


@pytest.fixture
def fake_ai_validate(monkeypatch):
    calls: list[tuple] = []

    async def _fake(procedure_id, values, files=None):
        calls.append(
            (
                procedure_id,
                dict(values),
                sorted((files or {}).keys()),
            )
        )
        return ValidateResponse(
            issues=[
                Issue(
                    field_id="ho_ten",
                    severity="error",
                    code="cross_doc_mismatch",
                    message="Họ tên trên đơn không khớp CCCD.",
                    fix="Sửa cho khớp giấy tờ.",
                )
            ],
            ready=False,
            recommend="Đối chiếu lại họ tên trên CT01 và CCCD.",
            ocr_files=1 if files else 0,
            extracted={"ho_ten": "Nguyễn Văn A"},
            extracted_verdict={"ho_ten": "mismatch"},
        )

    monkeypatch.setattr(ai_api, "ai_validate", _fake)
    return calls


@pytest.fixture
def mock_ocr_pipeline(monkeypatch):
    """Mock OCR + semantic — chạy xuyên suốt `validate_service.ai_validate`."""
    ocr_calls: list[tuple] = []

    async def _ocr(procedure_id, values, received):
        ocr_calls.append(
            (
                procedure_id,
                dict(values),
                [doc.field_id for doc in received],
            )
        )
        return (
            [
                Issue(
                    field_id="ho_ten",
                    severity="error",
                    code="cross_doc_mismatch",
                    message="Họ tên trên đơn không khớp CCCD.",
                    fix="Sửa cho khớp giấy tờ.",
                )
            ],
            "Đối chiếu lại họ tên trên CT01 và CCCD.",
            {"file_cccd": {"ho_ten": "Nguyễn Văn A"}},
            {"file_cccd": {"ho_ten": "Họ và tên (CCCD)"}},
            {"file_cccd": True},
        )

    async def _semantic(_procedure_id, _values, _received):
        return []

    monkeypatch.setattr(validate_module, "ocr_ai_validate", _ocr)
    monkeypatch.setattr(validate_module, "_semantic_validate", _semantic)
    monkeypatch.setattr(
        validate_module.settings,
        "fpt_marketplace_api_key",
        "test-key",
        raising=False,
    )
    return ocr_calls


async def test_validate_multipart_ocr_pipeline_mock(anon_client, mock_ocr_pipeline):
    """Luồng E2E: multipart → parse → OCR mock → merge → ValidateResponse."""
    payload = {
        "procedureId": "1.004194",
        "values": {"ho_ten": "Nguyễn Văn B"},
        "answers": {},
    }
    files = {"file_cccd": ("cccd.png", PNG, "image/png")}
    r = await anon_client.post(
        "/api/v1/ai/validate",
        data={"payload": json.dumps(payload)},
        files=files,
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ready"] is False
    assert body["ocrFiles"] == 1
    assert body["extracted"]["ho_ten"] == "Nguyễn Văn A"
    assert body["extractedSources"]["ho_ten"] == "Họ và tên (CCCD)"
    assert body["extractedVerdict"]["ho_ten"] == "mismatch"
    assert body["documentOk"]["file_cccd"] is True
    assert body["recommend"] == "Đối chiếu lại họ tên trên CT01 và CCCD."
    assert mock_ocr_pipeline == [
        ("1.004194", {"ho_ten": "Nguyễn Văn B"}, ["file_cccd"]),
    ]


async def test_validate_multipart_khong_file_canh_bao(anon_client, mock_ocr_pipeline):
    """Không upload → cảnh báo trước khi gọi OCR."""
    r = await anon_client.post(
        "/api/v1/ai/validate",
        json={"procedureId": "1.004194", "values": {"ho_ten": "A"}, "answers": {}},
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ocrFiles"] == 0
    assert any("chưa có file" in i["message"].lower() for i in body["issues"])
    assert mock_ocr_pipeline == []


async def test_validate_json_goi_ai_va_tra_shape(anon_client, fake_ai_validate):
    r = await anon_client.post(
        "/api/v1/ai/validate",
        json={
            "procedureId": "1.004194",
            "values": {"ho_ten": "Nguyễn Văn B"},
            "answers": {},
        },
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ready"] is False
    assert body["issues"][0]["fieldId"] == "ho_ten"
    assert body["issues"][0]["code"] == "cross_doc_mismatch"
    assert body["recommend"] == "Đối chiếu lại họ tên trên CT01 và CCCD."
    assert body["extracted"]["ho_ten"] == "Nguyễn Văn A"
    assert fake_ai_validate == [
        ("1.004194", {"ho_ten": "Nguyễn Văn B"}, []),
    ]


async def test_validate_multipart_chuyen_file(anon_client, fake_ai_validate):
    payload = {"procedureId": "1.004194", "values": {"ho_ten": "A"}, "answers": {}}
    files = {"file_cccd": ("cccd.png", PNG, "image/png")}
    r = await anon_client.post(
        "/api/v1/ai/validate",
        data={"payload": json.dumps(payload)},
        files=files,
    )

    assert r.status_code == 200, r.text
    assert r.json()["ocrFiles"] == 1
    assert fake_ai_validate[0][2] == ["file_cccd"]


async def test_validate_thieu_payload_multipart(anon_client, fake_ai_validate):
    r = await anon_client.post(
        "/api/v1/ai/validate",
        data={},
        files={"file_cccd": ("x.png", PNG, "image/png")},
    )
    assert r.status_code == 400
    assert "payload" in r.json()["detail"].lower()
    assert fake_ai_validate == []


async def test_validate_json_khong_hop_le(anon_client, fake_ai_validate):
    r = await anon_client.post(
        "/api/v1/ai/validate",
        content=b"{not-json",
        headers={"content-type": "application/json"},
    )
    assert r.status_code == 400
    assert fake_ai_validate == []


async def test_validate_options_preflight(anon_client):
    r = await anon_client.options("/api/v1/ai/validate")
    assert r.status_code == 204
