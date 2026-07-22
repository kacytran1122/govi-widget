"""Tầng ngữ nghĩa — bắt cách nói mà không ai viết sẵn trong alias.

Vì sao cần, đo được: trong bộ eval có đúng hai câu KHÔNG nằm trong alias
(diễn đạt lại khi khử trùng lặp). Lexical trượt cả hai, dense bắt được cả hai.
Đó chính là tình huống người dân thật gõ theo cách của họ — và cũng là điểm mù
của bộ eval nội bộ, vì alias và câu hỏi cùng một nguồn.

Dense KHÔNG thay lexical: đo trên 68 ca in-scope, dense cứu 2 ca lexical trượt
nhưng lại trượt 8 ca lexical đúng. Nên nó chỉ được BỔ SUNG ứng viên.

Độ hạt quyết định chất lượng — sai lầm đã mắc một lần:
    nhúng `retrieval_text` gộp 862 ký tự  ->  R@1 0.574
    nhúng từng alias một vector riêng     ->  R@1 0.868
Khối văn bản hỗn tạp bị trung bình hoá về chỗ chung chung và mất hết độ sắc.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from pathlib import Path

from .rerank import USER_AGENT

DEFAULT_BASE_URL = "https://mkp-api.fptcloud.com/v1"
DEFAULT_MODEL = "Vietnamese_Embedding"
BATCH = 64


class EmbedError(RuntimeError):
    pass


class Embedder:
    """Client nhúng tối thiểu. Vector của Vietnamese_Embedding đã chuẩn hoá L2
    (đo được 1.0000) nên tích vô hướng chính là cosine — không cần chuẩn hoá lại."""

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = DEFAULT_BASE_URL,
        model: str = DEFAULT_MODEL,
        timeout: float = 20.0,
        retries: int = 2,
    ) -> None:
        if not api_key:
            raise EmbedError("Thiếu API key cho embedder.")
        self._base_url = base_url.rstrip("/")
        self.model = model
        self._timeout = timeout
        self._retries = retries
        self._headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,  # Cloudflare chặn UA mặc định của Python
        }

    def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for offset in range(0, len(texts), BATCH):
            vectors.extend(self._embed_batch(texts[offset : offset + BATCH]))
        return vectors

    def _embed_batch(self, batch: list[str]) -> list[list[float]]:
        payload = json.dumps({"model": self.model, "input": batch}).encode()
        last_error: Exception | None = None
        for attempt in range(self._retries + 1):
            request = urllib.request.Request(
                f"{self._base_url}/embeddings", data=payload, headers=self._headers, method="POST"
            )
            try:
                with urllib.request.urlopen(request, timeout=self._timeout) as response:
                    body = json.loads(response.read())
                ordered = sorted(body["data"], key=lambda item: item["index"])
                return [item["embedding"] for item in ordered]
            except urllib.error.HTTPError as exc:
                last_error = exc
                if exc.code in (429, 500, 502, 503) and attempt < self._retries:
                    time.sleep(0.5 * (attempt + 1))
                    continue
                raise EmbedError(f"HTTP {exc.code} từ /embeddings") from exc
            except Exception as exc:
                last_error = exc
                if attempt < self._retries:
                    time.sleep(0.5 * (attempt + 1))
                    continue
        raise EmbedError(f"Không gọi được /embeddings: {last_error}")


def build_dense_units(cards: list[dict], chunks: list[dict]) -> list[tuple[str, str]]:
    """(procedure_id, text) ở ĐỘ HẠT MỊN — mỗi alias/tiêu đề/situation một đơn vị.

    Không gộp thành `retrieval_text`: xem docstring đầu file.
    """
    units: list[tuple[str, str]] = []
    for card in cards:
        procedure_id = card["procedure_id"]
        for key in ("official_title", "citizen_title", "summary_plain_vi"):
            value = card.get(key)
            if value and value.strip():
                units.append((procedure_id, value.strip()))
        for alias in card.get("aliases") or []:
            if alias.strip():
                units.append((procedure_id, alias.strip()))
    for chunk in chunks:
        if not chunk.get("retrieval_allowed", False):
            continue
        text = (chunk.get("content_vi") or "").strip()
        if text:
            units.append((chunk["procedure_id"], text))
    # Khử trùng: alias trùng tiêu đề thân thiện là chuyện thường.
    seen: set[tuple[str, str]] = set()
    unique: list[tuple[str, str]] = []
    for unit in units:
        if unit in seen:
            continue
        seen.add(unit)
        unique.append(unit)
    return unique


class DenseIndex:
    """Chỉ mục vector trong bộ nhớ. Ở quy mô vài trăm vector thì quét toàn bộ là
    đủ — AWS khuyến nghị parallel seq scan tới 10.000–50.000 vector, nên không
    dựng HNSW/IVFFlat cho corpus này."""

    def __init__(self, units: list[tuple[str, str]], vectors: list[list[float]]) -> None:
        if len(units) != len(vectors):
            raise EmbedError("Số đơn vị và số vector không khớp.")
        self.units = units
        self.vectors = vectors

    @classmethod
    def build(
        cls,
        cards: list[dict],
        chunks: list[dict],
        embedder: Embedder,
        *,
        cache_path: Path | None = None,
    ) -> "DenseIndex":
        units = build_dense_units(cards, chunks)
        texts = [text for _, text in units]

        if cache_path and cache_path.exists():
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            if cached.get("model") == embedder.model and cached.get("texts") == texts:
                return cls(units, cached["vectors"])

        vectors = embedder.embed(texts)
        if cache_path:
            cache_path.parent.mkdir(parents=True, exist_ok=True)
            cache_path.write_text(
                json.dumps({"model": embedder.model, "texts": texts, "vectors": vectors},
                           ensure_ascii=False),
                encoding="utf-8",
            )
        return cls(units, vectors)

    def best_per_procedure(self, query_vector: list[float]) -> dict[str, float]:
        """Điểm cao nhất của mỗi thủ tục. Vector đã chuẩn hoá nên dot = cosine."""
        best: dict[str, float] = {}
        for (procedure_id, _), vector in zip(self.units, self.vectors):
            score = sum(a * b for a, b in zip(query_vector, vector))
            if score > best.get(procedure_id, -2.0):
                best[procedure_id] = score
        return best
