"""Cổng hiệu chỉnh bằng cross-encoder trên FPT AI Factory.

Vì sao cần: điểm BM25 đo BAO NHIÊU TỪ TRÙNG, không đo CÂU NÀY CÓ NÓI VỀ THỦ TỤC
NÀY KHÔNG. Đo thực tế cho thấy mọi biến đổi của điểm BM25 (tuyệt đối, biên độ,
tỉ lệ, chuẩn hoá độ dài) đều trượt trên cùng một đường đánh đổi: nới ngưỡng để
nhận đúng câu in-scope thì câu ngoài phạm vi lọt vào. Cross-encoder cho tín hiệu
KHÁC LOẠI nên tách được hai quần thể — đo được từ chối 16/16 kể cả ca gần kề.

Reranker CHỈ làm cổng, KHÔNG xếp lại thứ tự: để nó sắp xếp làm Recall@1 tụt từ
0.933 xuống 0.844 và variant accuracy tụt từ 0.864 xuống 0.727.

Giới hạn đã đo: reranker chấm rất thấp câu tiếng Việt KHÔNG DẤU (bốn ca in-scope
tệ nhất đều không dấu, thấp hơn cả câu ngoài phạm vi). Nên câu không dấu phải đi
nhánh riêng — xem `engine.py`.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request

# Cloudflare đứng trước mkp-api chặn User-Agent mặc định của Python và trả
# 403 "error code: 1010". Đây KHÔNG phải lỗi API key — mất rất nhiều thời gian
# nếu gặp mà không biết.
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
)

DEFAULT_BASE_URL = "https://mkp-api.fptcloud.com/v1"
DEFAULT_MODEL = "bge-reranker-v2-m3"


class RerankError(RuntimeError):
    pass


class Reranker:
    """Client tối thiểu cho `POST /rerank`. Chỉ dùng thư viện chuẩn để module
    không kéo thêm phụ thuộc khi copy sang backend."""

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = DEFAULT_BASE_URL,
        model: str = DEFAULT_MODEL,
        timeout: float = 8.0,
        retries: int = 2,
    ) -> None:
        if not api_key:
            raise RerankError("Thiếu API key cho reranker.")
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout = timeout
        self._retries = retries
        self._headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": USER_AGENT,
        }

    def score(self, query: str, documents: list[str]) -> list[float]:
        """Trả relevance_score theo ĐÚNG thứ tự documents đưa vào."""
        if not documents:
            return []
        payload = json.dumps(
            {"model": self._model, "query": query, "documents": documents}
        ).encode()

        last_error: Exception | None = None
        for attempt in range(self._retries + 1):
            request = urllib.request.Request(
                f"{self._base_url}/rerank", data=payload, headers=self._headers, method="POST"
            )
            try:
                with urllib.request.urlopen(request, timeout=self._timeout) as response:
                    body = json.loads(response.read())
                scores = [0.0] * len(documents)
                for item in body["results"]:
                    scores[item["index"]] = float(item["relevance_score"])
                return scores
            except urllib.error.HTTPError as exc:
                last_error = exc
                if exc.code in (429, 500, 502, 503) and attempt < self._retries:
                    time.sleep(0.5 * (attempt + 1))
                    continue
                raise RerankError(f"HTTP {exc.code} từ /rerank") from exc
            except Exception as exc:  # timeout, lỗi mạng
                last_error = exc
                if attempt < self._retries:
                    time.sleep(0.5 * (attempt + 1))
                    continue
        raise RerankError(f"Không gọi được /rerank: {last_error}")
