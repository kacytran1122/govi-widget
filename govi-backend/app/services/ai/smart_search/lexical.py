"""Tầng từ khoá tiếng Việt: gộp âm tiết thành từ, BM25 hai biểu diễn.

Phần lõi port từ `data-pipeline/tools/spike_smart_search.py` (Codex) để module
này tự chứa — không import gì từ data-pipeline hay govi_runtime, nên copy nguyên
thư mục sang govi-backend là chạy được.

Vì sao phải gộp âm tiết: tiếng Việt đặt khoảng trắng giữa ÂM TIẾT chứ không phải
giữa TỪ. Đánh chỉ mục thô thì "hộ kinh doanh" khớp cả "hộ chiếu", "hộ khẩu",
"hộ nghèo", và cả "hỗ trợ" sau khi bỏ dấu. Đo thực tế trên corpus thủ tục: 9/15
tài liệu khớp sai. Từ điển cụm (`domain_lexicon.json`) chặn chuyện đó.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

TOKEN = re.compile(r"[0-9a-zà-ỹ]+", re.IGNORECASE)


def fold(text: str) -> str:
    """Bỏ dấu. Lưu ý: làm mất phân biệt thuế/thuê, sổ/số, hộ/hỗ — nên bản có dấu
    luôn được tính trọng số cao hơn khi xếp hạng."""
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    return text.replace("đ", "d")


def tokens(text: str) -> list[str]:
    return TOKEN.findall(unicodedata.normalize("NFC", text.lower()))


def has_diacritics(text: str) -> bool:
    decomposed = unicodedata.normalize("NFD", text)
    return any(unicodedata.category(ch) == "Mn" for ch in decomposed) or "đ" in text.lower()


class PhraseLexicon:
    """Khớp cụm dài nhất, sinh ra token ghép riêng.

    Tương đương `array_to_tsvector()` bên PostgreSQL mà không phụ thuộc parser mặc
    định — parser đó vẫn tách trên dấu gạch dưới nên mẹo nối `_` không tạo được
    lexeme ghép. Token gốc vẫn giữ để recall không phụ thuộc hoàn toàn vào độ phủ
    của từ điển.
    """

    def __init__(self, phrases: Iterable[str], *, folded: bool) -> None:
        index: dict[str, list[tuple[str, ...]]] = defaultdict(list)
        for phrase in phrases:
            values = tokens(fold(phrase) if folded else phrase)
            if len(values) > 1:
                index[values[0]].append(tuple(values))
        self._index = {
            first: sorted(candidates, key=lambda candidate: (-len(candidate), candidate))
            for first, candidates in index.items()
        }

    def features(self, values: list[str]) -> list[str]:
        result: list[str] = []
        position = 0
        while position < len(values):
            selected: tuple[str, ...] | None = None
            for candidate in self._index.get(values[position], []):
                if values[position : position + len(candidate)] == list(candidate):
                    selected = candidate
                    break
            if selected:
                result.append("phrase:" + "_".join(selected))
                position += len(selected)
            else:
                position += 1
        return result


def enriched_tokens(text: str, lexicon: PhraseLexicon, *, folded: bool) -> list[str]:
    base = tokens(fold(text) if folded else text)
    return base + lexicon.features(base)


@dataclass(frozen=True)
class SearchDocument:
    document_id: str
    procedure_id: str
    variant_id: str | None
    document_type: str
    coverage: str
    intent: str | None
    text: str


class BM25:
    """BM25 tự cài — `ts_rank` của PostgreSQL không có IDF toàn cục nên không dùng
    được làm điểm xếp hạng cho túi âm tiết tiếng Việt."""

    def __init__(self, documents: list[list[str]], *, k1: float = 1.2, b: float = 0.75) -> None:
        self.documents = documents
        self.k1 = k1
        self.b = b
        self.lengths = [len(document) for document in documents]
        self.average_length = sum(self.lengths) / max(len(self.lengths), 1)
        self.term_frequencies = [Counter(document) for document in documents]
        self.document_frequencies: Counter[str] = Counter()
        for document in documents:
            self.document_frequencies.update(set(document))

    def score(self, query: list[str], document_index: int) -> float:
        if not query:
            return 0.0
        score = 0.0
        frequencies = self.term_frequencies[document_index]
        length = self.lengths[document_index]
        total_documents = len(self.documents)
        for term in set(query):
            term_frequency = frequencies.get(term, 0)
            if not term_frequency:
                continue
            document_frequency = self.document_frequencies.get(term, 0)
            inverse_document_frequency = math.log(
                1.0 + (total_documents - document_frequency + 0.5) / (document_frequency + 0.5)
            )
            denominator = term_frequency + self.k1 * (
                1.0 - self.b + self.b * length / max(self.average_length, 1.0)
            )
            score += inverse_document_frequency * (term_frequency * (self.k1 + 1.0) / denominator)
        return score
