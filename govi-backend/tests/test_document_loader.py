import base64

from PIL import Image

from app.services.ai.document_loader import _pil_to_b64


def test_pil_to_b64_returns_jpeg():
    img = Image.new("RGB", (800, 600), color=(240, 240, 240))
    b64, fmt = _pil_to_b64(img)
    assert fmt == "jpeg"
    raw = base64.b64decode(b64)
    assert raw[:2] == b"\xff\xd8"
