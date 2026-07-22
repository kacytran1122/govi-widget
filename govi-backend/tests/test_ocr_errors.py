from unittest.mock import MagicMock

from app.services.ai.ocr_errors import is_cloudflare_block, issue_for_ocr_failure
from app.services.ai.ocr_service import ReceivedFile
from openai import APIStatusError


def test_is_cloudflare_block():
    assert is_cloudflare_block("<!DOCTYPE html><title>Attention Required! | Cloudflare</title>")
    assert is_cloudflare_block('{"error":"no"}') is False


def test_issue_for_cloudflare_403():
    doc = ReceivedFile(
        field_id="file_ct01",
        name="image.png",
        content_type="image/png",
        data=b"x",
        size=1,
    )

    response = MagicMock()
    response.status_code = 403
    response.headers = {}
    response.request = MagicMock()
    exc = APIStatusError("<!DOCTYPE html> Cloudflare", response=response, body=None)
    issue = issue_for_ocr_failure(doc, exc)
    assert issue.severity == "error"
    assert "Cloudflare" in issue.message
    assert "govi-backend-env" in issue.fix
