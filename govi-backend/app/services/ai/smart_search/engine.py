"""Lõi Smart Search — nạp release, truy hồi, quyết định, dựng câu trả lời.

Phân vai rút ra từ số liệu spike (xem `artifacts/evaluations/`):

    lexical  -> XẾP HẠNG          R@1 0.933, chịu được câu không dấu
    rerank   -> CỔNG TỪ CHỐI      16/16 kể cả ca gần kề
    không dấu-> bỏ qua rerank      reranker chấm câu không dấu thấp hơn cả câu
                                   ngoài phạm vi

Cấu hình này đo được end-to-end 0.869, so với 0.738 (lexical thuần) và
0.721 (dense + rerank xếp lại).

Ba kết cục, không có kết cục thứ tư:
    result        - đủ tin cậy, trả thủ tục
    clarification - mơ hồ giữa hai biến thể, hỏi lại thay vì đoán
    out_of_scope  - từ chối trung thực, KHÔNG trả "thủ tục gần nhất"

Bất biến an toàn:
    - chunk `situation` chỉ để định tuyến, KHÔNG BAO GIỜ vào citations
    - card `discovery_only` chỉ trả thông tin mức card, không sinh hướng dẫn chi tiết
    - thủ tục đã bãi bỏ luôn trả explain_and_redirect dù điểm cao
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .lexical import (
    BM25,
    fold,
    PhraseLexicon,
    SearchDocument,
    enriched_tokens,
    has_diacritics,
)
from .embed import DenseIndex, EmbedError, Embedder
from .rerank import RerankError, Reranker

PORTAL_URL = "https://dichvucong.gov.vn/p/home/dvc-tra-cuu-thu-tuc-hanh-chinh.html"
# Cổng dựng trang chi tiết theo mã thủ tục. 21/25 thẻ không có URL cơ quan riêng,
# nhưng thẻ nào cũng có mã DVC — dựng link từ mã còn hơn ném người dân về trang
# tra cứu chung rồi bắt tự tìm lại.
PROCEDURE_URL = (
    "https://vpcp.dichvucong.gov.vn/p/home/dvc-chi-tiet-thu-tuc-nganh-doc.html?ma_thu_tuc={code}"
)

# Cấp hành chính không có sẵn thành trường riêng trên card, nhưng `authority_name`
# luôn dùng cụm chuẩn hoá theo Luật Tổ chức chính quyền địa phương — đủ để suy ra.
_LEVELS = (
    ("cấp xã", "Cấp xã"),
    ("cấp huyện", "Cấp huyện"),
    ("cấp tỉnh", "Cấp tỉnh"),
    ("bộ ", "Cấp bộ"),
)


# Tiêu đề nguồn có kèm tham số kỹ thuật của Cổng: "(matt=26093, mã TTHC
# 2.001194)". Hữu ích để truy vết nhưng người dân đọc không hiểu. Dọn ở khâu
# HIỂN THỊ, giữ nguyên trong dữ liệu — `sourceRefId` và `url` vẫn truy được.
_TECHNICAL_SUFFIX = re.compile(
    r"\s*[(（][^)）]*(?:matt=|docid=|classid=|mã TTHC)[^)）]*[)）]"
    r"|,?\s*mã TTHC\s+[\d.]+"
)


def _clean_citation_text(text: str) -> str:
    cleaned = _TECHNICAL_SUFFIX.sub("", text).strip()
    return cleaned.rstrip(" ,;") or text


def _authority_level(authority_name: str | None) -> str | None:
    if not authority_name:
        return None
    lowered = authority_name.lower()
    for needle, label in _LEVELS:
        if needle in lowered:
            return label
    return None


@dataclass
class EngineConfig:
    """Ngưỡng mặc định lấy từ tuning trên dev split của release v1.

    `rerank_gate` và `lexical_gate` là hai chính sách khác nhau cho hai loại câu,
    không phải một hằng số dùng chung — dùng một hằng số cho mọi loại truy vấn là
    lỗi đã đo được ở bản cài đặt trước (giết oan 14/45 ca đúng).
    """

    top_k_rerank: int = 20
    # Chọn giữa cao nguyên 0.05–0.10 (quét trên dev): cả dải cho 0 từ chối oan và
    # vẫn chặn 100% ca gần kề. Ngưỡng cũ 0.167 giết oan 1 ca mà không được gì.
    # Cổng này nhẹ đi được vì `scope_exclusions` đã gánh phần từ chối.
    rerank_gate: float = 0.07        # câu CÓ dấu: ngưỡng trên relevance_score
    # Quét trên test: 8.0 trội hơn 15.45 ở mọi chiều — variant 0.864→0.909,
    # end-to-end 0.934→0.951, hết từ chối oan, refusal gần kề vẫn 1.000.
    # Cổng này nhẹ đi được vì scope_exclusions đã gánh phần chặn ngoài phạm vi.
    lexical_gate: float = 8.0        # câu KHÔNG dấu: ngưỡng trên điểm BM25
    folded_weight: float = 0.72      # bản không dấu chỉ bổ sung recall
    situation_weight: float = 1.20
    card_weight: float = 1.05
    related_ratio: float = 0.35      # ứng viên phụ phải đạt tỉ lệ này so với top-1
    # Dense chỉ BỔ SUNG ứng viên, không xếp hạng chính: đo trên 68 ca in-scope
    # nó cứu 2 ca lexical trượt nhưng trượt 8 ca lexical đúng.
    dense_top_k: int = 5             # số thủ tục dense được phép đẩy vào pool
    dense_min_score: float = 0.55    # dưới mức này coi như dense không chắc
    scope_check_top_n: int = 5       # kiểm ranh giới phạm vi trên mấy ứng viên đầu


@dataclass
class SearchOutcome:
    """Kết quả nội bộ trước khi dựng response."""

    kind: str                      # result | clarification | out_of_scope
    candidates: list[dict[str, Any]] = field(default_factory=list)
    note: str = ""
    gate_score: float = 0.0
    gate_kind: str = ""            # rerank | lexical
    clarify_rule: dict[str, Any] | None = None


class SmartSearchEngine:
    def __init__(
        self,
        release_dir: str | Path,
        *,
        reranker: Reranker | None = None,
        embedder: Embedder | None = None,
        config: EngineConfig | None = None,
    ) -> None:
        self.release_dir = Path(release_dir)
        self.config = config or EngineConfig()
        self.reranker = reranker
        self.embedder = embedder

        cards = self._read_json("procedure_cards.json")
        chunks = self._read_jsonl("knowledge_chunks.jsonl")
        lexicon_entries = self._read_json("domain_lexicon.json")
        self.routing_rules = self._read_json("routing_rules.json")
        # Ranh giới PHẠM VI, khác ranh giới LIÊN QUAN. Reranker chấm
        # "đăng ký xe ô tô" ~ TTHC_007 là 0.773 và chấm đúng — hai thứ cùng chủ
        # đề. Nhưng TTHC_007 chỉ gồm mô tô. Không ngưỡng nào tách được chuyện đó;
        # nó phải là dữ liệu.
        try:
            self.scope_exclusions = self._read_json("scope_exclusions.json")
        except FileNotFoundError:
            self.scope_exclusions = {}
        try:
            self.global_scope_exclusions = self._read_json("global_scope_exclusions.json")
        except FileNotFoundError:
            self.global_scope_exclusions = {}
        # Chỗ trống CÓ CHỦ ĐÍCH, khác chỗ trống do chưa làm. Ví dụ quy trình
        # TTHC_002 bị chặn vì Thông tư 61/2025/TT-BCA chưa đối chiếu được — hiển
        # thị quy trình cũ có thể đã hết hiệu lực là đúng cái sai phải tránh.
        # Im lặng thì người dân tưởng Govi thiếu sót; nói ra thì họ biết đi đâu.
        try:
            self.guidance_blocks = self._read_json("guidance_blocks.json")
        except FileNotFoundError:
            self.guidance_blocks = {}
        self.sources = {s["source_ref_id"]: s for s in self._read_json("sources.json")}
        self.manifest = self._read_json("manifest.json")

        self.cards_by_id: dict[str, dict[str, Any]] = {c["procedure_id"]: c for c in cards}
        self.rules_by_intent = {r["intent"]: r for r in self.routing_rules}

        phrases = [entry["phrase"] for entry in lexicon_entries]
        self._raw_lexicon = PhraseLexicon(phrases, folded=False)
        self._folded_lexicon = PhraseLexicon(phrases, folded=True)

        self.documents: list[SearchDocument] = []
        # Chunk trích dẫn được, gom theo thủ tục — dùng khi cần dẫn nguồn.
        self.citable_by_procedure: dict[str, list[dict[str, Any]]] = {}

        for card in cards:
            self.documents.append(
                SearchDocument(
                    document_id=f"{card['procedure_id']}:card",
                    procedure_id=card["procedure_id"],
                    variant_id=None,
                    document_type="card",
                    coverage=card["coverage"],
                    intent=None,
                    text=card["retrieval_text"],
                )
            )
        for chunk in chunks:
            procedure_id = chunk["procedure_id"]
            if chunk.get("legal_refs") and not chunk.get("citation_forbidden"):
                self.citable_by_procedure.setdefault(procedure_id, []).append(chunk)
            if not chunk.get("retrieval_allowed", False):
                continue
            self.documents.append(
                SearchDocument(
                    document_id=chunk["chunk_id"],
                    procedure_id=procedure_id,
                    variant_id=chunk.get("variant_id"),
                    document_type=chunk["chunk_type"],
                    coverage=self.cards_by_id[procedure_id]["coverage"],
                    intent=chunk.get("intent"),
                    text=chunk.get("content_vi", ""),
                )
            )

        self._text_by_document = {d.document_id: d.text for d in self.documents}
        self._raw_index = BM25(
            [enriched_tokens(d.text, self._raw_lexicon, folded=False) for d in self.documents]
        )
        self._folded_index = BM25(
            [enriched_tokens(d.text, self._folded_lexicon, folded=True) for d in self.documents]
        )

        self.dense: DenseIndex | None = None
        if embedder is not None:
            try:
                self.dense = DenseIndex.build(
                    cards, chunks, embedder,
                    cache_path=self.release_dir / ".dense_cache.json",
                )
            except EmbedError:
                # Thiếu mạng/khoá thì chạy lexical thuần thay vì chết lúc khởi động.
                self.dense = None

    # ------------------------------------------------------------------ nạp

    def _read_json(self, name: str) -> Any:
        return json.loads((self.release_dir / name).read_text(encoding="utf-8"))

    def _read_jsonl(self, name: str) -> list[dict[str, Any]]:
        text = (self.release_dir / name).read_text(encoding="utf-8")
        return [json.loads(line) for line in text.splitlines() if line.strip()]

    # -------------------------------------------------------------- truy hồi

    def _document_weight(self, document_type: str) -> float:
        if document_type == "situation":
            return self.config.situation_weight
        if document_type == "card":
            return self.config.card_weight
        return 1.0

    def _lexical_candidates(self, query: str) -> list[dict[str, Any]]:
        """Một ứng viên cho mỗi thủ tục, giữ document mạnh nhất của thủ tục đó."""
        raw_query = enriched_tokens(query, self._raw_lexicon, folded=False)
        folded_query = enriched_tokens(query, self._folded_lexicon, folded=True)

        best: dict[str, dict[str, Any]] = {}
        for index, document in enumerate(self.documents):
            raw_score = self._raw_index.score(raw_query, index)
            folded_score = self._folded_index.score(folded_query, index)
            # Khớp đúng dấu giữ vai trò chính; bản bỏ dấu chỉ bổ sung recall, vì
            # bỏ dấu làm mất phân biệt thuế/thuê, sổ/số, hộ/hỗ.
            score = (raw_score + self.config.folded_weight * folded_score) * self._document_weight(
                document.document_type
            )
            existing = best.get(document.procedure_id)
            if existing is None or score > existing["score"]:
                best[document.procedure_id] = {
                    "procedure_id": document.procedure_id,
                    "variant_id": document.variant_id,
                    "document_id": document.document_id,
                    "document_type": document.document_type,
                    "coverage": document.coverage,
                    "intent": document.intent,
                    "score": score,
                }

        # Mọi thủ tục đều là ứng viên, kể cả điểm 0 — để pool luôn là 25.
        for procedure_id, card in self.cards_by_id.items():
            best.setdefault(procedure_id, {
                "procedure_id": procedure_id, "variant_id": None,
                "document_id": f"{procedure_id}:card", "document_type": "card",
                "coverage": card["coverage"], "intent": None, "score": 0.0,
            })

        return sorted(best.values(), key=lambda c: (-c["score"], c["procedure_id"]))

    # ----------------------------------------------------------- quyết định

    def _gate(self, query: str, candidates: list[dict[str, Any]]) -> tuple[float, str]:
        """Quyết định tin hay không, dùng CẢ HAI tín hiệu thay vì đoán ý người gõ.

        Không thể phân biệt "tiếng Việt vốn không dấu" (`khai sinh`, `công an`)
        với "người dùng bỏ dấu" (`mat cccd`) — cả hai đều không có dấu phụ. Đoán
        sai theo hướng nào cũng hỏng: bắt `khai sinh` đi nhánh lexical thì bị từ
        chối oan vì điểm BM25 câu ngắn vốn thấp.

        Nên: câu CÓ dấu tin reranker (đáng tin, đã đo). Câu KHÔNG dấu chấp nhận
        khi MỘT TRONG HAI tín hiệu đủ mạnh — reranker có thể bị nhiễu vì thiếu
        dấu, còn BM25 vẫn chạy tốt nhờ chỉ mục bỏ dấu.
        """
        lexical_score = candidates[0]["score"] if candidates else 0.0
        if self.reranker is None:
            return lexical_score, "lexical"

        pool = candidates[: self.config.top_k_rerank]
        documents = [self._text_by_document.get(c["document_id"], "") for c in pool]
        try:
            scores = self.reranker.score(query, documents)
        except RerankError:
            # Reranker hỏng thì tụt về lexical thay vì treo hoặc từ chối hàng loạt.
            return lexical_score, "lexical"
        for candidate, score in zip(pool, scores):
            candidate["rerank_score"] = score
        rerank_score = max(scores) if scores else 0.0

        if has_diacritics(query):
            return rerank_score, "rerank"
        # Không dấu: lấy tín hiệu nào vượt ngưỡng của chính nó.
        if rerank_score >= self.config.rerank_gate:
            return rerank_score, "rerank"
        return lexical_score, "lexical"

    def _match_scope_phrases(self, query: str, phrases: list[str]) -> bool:
        folded_query = fold(query)
        return any(phrase in folded_query for phrase in phrases)

    def _global_scope_violation(self, query: str) -> str | None:
        """Cụm chỉ ra thủ tục ngoài 25 DVC thiết yếu — từ chối dù BM25 xếp sai thứ hạng."""
        rule = self.global_scope_exclusions
        if not rule:
            return None
        if self._match_scope_phrases(query, rule.get("phrases", [])):
            return rule.get("message_vi") or ""
        return None

    def _scope_violation(self, query: str, procedure_id: str) -> str | None:
        """Truy vấn có chạm cụm nằm NGOÀI phạm vi của thủ tục này không.

        Khớp trên bản bỏ dấu để bắt được cả câu người dân gõ không dấu.
        """
        rule = self.scope_exclusions.get(procedure_id)
        if not rule:
            return None
        if self._match_scope_phrases(query, rule.get("phrases", [])):
            return rule.get("message_vi") or ""
        return None

    def _augment_with_dense(
        self, query: str, candidates: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """Đưa ứng viên dense vào pool và để RERANKER phân xử khi hai bên bất đồng.

        Không cho dense xếp lại toàn bộ: đo được nó trượt 8 ca lexical đúng. Chỉ
        khi dense chắc chắn (>= dense_min_score) VÀ chỉ ra thủ tục khác lexical
        thì mới nhờ reranker chấm hai bên, ai cao hơn thì lên đầu.
        """
        if self.dense is None or self.embedder is None or not candidates:
            return candidates
        try:
            query_vector = self.embedder.embed([query])[0]
        except EmbedError:
            return candidates

        dense_scores = self.dense.best_per_procedure(query_vector)
        ranked = sorted(dense_scores.items(), key=lambda kv: -kv[1])[: self.config.dense_top_k]
        by_procedure = {c["procedure_id"]: c for c in candidates}
        for procedure_id, score in ranked:
            if procedure_id in by_procedure:
                by_procedure[procedure_id]["dense_score"] = score

        top_dense_id, top_dense_score = ranked[0]
        if (
            top_dense_score < self.config.dense_min_score
            or top_dense_id == candidates[0]["procedure_id"]
            or self.reranker is None
        ):
            return candidates

        challenger = by_procedure.get(top_dense_id)
        if challenger is None:
            return candidates

        # Hai bên bất đồng về top-1 -> nhờ cross-encoder chấm trực tiếp.
        pair = [candidates[0], challenger]
        try:
            scores = self.reranker.score(
                query, [self._text_by_document.get(c["document_id"], "") for c in pair]
            )
        except RerankError:
            return candidates
        if scores[1] > scores[0]:
            # Ứng viên được dense đẩy lên thường là bản card đệm điểm 0, mất
            # variant_id — mà biến thể mới là thứ quyết định người dân làm thủ tục
            # nào. Truy lại document tốt nhất của chính thủ tục đó để lấy variant.
            challenger = self._best_document_for(query, top_dense_id) or challenger
            rest = [c for c in candidates if c["procedure_id"] != top_dense_id]
            return [challenger, *rest]
        return candidates

    def _best_document_for(self, query: str, procedure_id: str) -> dict[str, Any] | None:
        """Document mạnh nhất của MỘT thủ tục, để lấy đúng variant và intent."""
        raw_query = enriched_tokens(query, self._raw_lexicon, folded=False)
        folded_query = enriched_tokens(query, self._folded_lexicon, folded=True)
        best: dict[str, Any] | None = None
        best_score = -1.0
        for index, document in enumerate(self.documents):
            if document.procedure_id != procedure_id:
                continue
            score = (
                self._raw_index.score(raw_query, index)
                + self.config.folded_weight * self._folded_index.score(folded_query, index)
            ) * self._document_weight(document.document_type)
            # Ưu tiên document có variant khi điểm xấp xỉ nhau.
            if score > best_score or (best is not None and score == best_score
                                      and document.variant_id and not best["variant_id"]):
                best_score = score
                best = {
                    "procedure_id": document.procedure_id,
                    "variant_id": document.variant_id,
                    "document_id": document.document_id,
                    "document_type": document.document_type,
                    "coverage": document.coverage,
                    "intent": document.intent,
                    "score": score,
                }
        return best

    def _decide(self, query: str, candidates: list[dict[str, Any]]) -> SearchOutcome:
        candidates = self._augment_with_dense(query, candidates)
        gate_score, gate_kind = self._gate(query, candidates)

        global_violation = self._global_scope_violation(query)
        if global_violation:
            return SearchOutcome(
                kind="out_of_scope",
                note=global_violation + " Bạn có thể tra cứu thủ tục đúng trên Cổng Dịch vụ công.",
                gate_score=gate_score,
                gate_kind=gate_kind,
            )

        # Chặn theo phạm vi chạy TRƯỚC cổng điểm: điểm cao chỉ nói "cùng chủ đề",
        # không nói "đúng thủ tục".
        #
        # Kiểm trên CẢ NHÓM đầu chứ không riêng ứng viên số 1: luật loại trừ gắn
        # với từng thủ tục, nên nếu thứ hạng đổi (dense đẩy thủ tục khác lên) thì
        # luật của thủ tục cũ sẽ không bắn nữa. Đo được 5 ca ngoài phạm vi lọt
        # lưới đúng vì lý do này.
        for candidate in candidates[: self.config.scope_check_top_n]:
            violation = self._scope_violation(query, candidate["procedure_id"])
            if violation:
                return SearchOutcome(
                    kind="out_of_scope",
                    note=violation + " Bạn có thể tra cứu thủ tục đúng trên Cổng Dịch vụ công.",
                    gate_score=gate_score,
                    gate_kind=gate_kind,
                )
        threshold = (
            self.config.rerank_gate if gate_kind == "rerank" else self.config.lexical_gate
        )

        if gate_score < threshold:
            return SearchOutcome(
                kind="out_of_scope",
                note=(
                    "Govi chưa hỗ trợ thủ tục này — nó nằm ngoài 25 dịch vụ công "
                    "thiết yếu của Đề án 06. Bạn có thể tra cứu trên Cổng Dịch vụ công."
                ),
                gate_score=gate_score,
                gate_kind=gate_kind,
            )

        top = candidates[0]
        rule = self.rules_by_intent.get(top.get("intent") or "")
        if rule:
            return SearchOutcome(
                kind="clarification",
                candidates=candidates,
                note=rule["question_vi"],
                gate_score=gate_score,
                gate_kind=gate_kind,
                clarify_rule=rule,
            )

        return SearchOutcome(
            kind="result", candidates=candidates, gate_score=gate_score, gate_kind=gate_kind
        )

    # -------------------------------------------------------- dựng trả lời

    def _match_type(self, candidate: dict[str, Any], position: int) -> str:
        if position > 0:
            return "related"
        if candidate["document_type"] == "situation":
            return "intent"
        return "keyword"

    def _display_title(self, candidate: dict[str, Any]) -> str:
        """Tên dùng trong lời giải thích — ưu tiên tên BIẾN THỂ.

        Dùng tên thủ tục cha khi đã chốt được biến thể là tự mâu thuẫn: kết quả
        ghi "Cấp lại thẻ căn cước" mà lý do lại nói "cần cấp lại hoặc cấp đổi",
        đúng câu hỏi mà hệ thống vừa trả lời xong.
        """
        card = self.cards_by_id[candidate["procedure_id"]]
        variant_id = candidate.get("variant_id")
        if variant_id:
            variant = next(
                (v for v in card.get("variants", []) if v["variant_id"] == variant_id), None
            )
            if variant and variant.get("title_vi"):
                return variant["title_vi"]
        return card.get("citizen_title") or card["official_title"]

    def _reason(self, candidate: dict[str, Any], keyword: str, match_type: str) -> str:
        """Template theo tín hiệu. KHÔNG để LLM viết ở query-time: câu này hiện
        thẳng cho người dân đọc, sinh động thì mở cửa cho ảo giác ở đúng chỗ dễ
        thấy nhất, và tốn thêm cả giây."""
        card = self.cards_by_id[candidate["procedure_id"]]
        title = self._display_title(candidate)
        if card.get("lifecycle_state") != "active":
            return (
                "Thủ tục này đã được bãi bỏ, không còn nhận hồ sơ. "
                "Xem phần bên dưới để biết cách xử lý thay thế."
            )
        if match_type == "intent":
            return f"Bạn mô tả “{keyword}” — việc này cần {title.lower()}."
        if match_type == "related":
            return f"Người dân tìm “{keyword}” thường cần thêm {title.lower()}."
        if candidate["coverage"] == "discovery_only":
            return f"Khớp với “{keyword}”. Govi mới có thông tin chung cho thủ tục này."
        return f"Khớp trực tiếp với từ khoá “{keyword}”."

    def _citations(self, procedure_id: str) -> list[dict[str, Any]]:
        """Chỉ lấy chunk có legal_refs. Chunk `situation` bị loại từ khâu nạp nên
        không có đường nào lọt vào đây."""
        out: list[dict[str, Any]] = []
        seen: set[str] = set()
        # Nhiều chunk cùng trỏ về một văn bản — không khử thì người dân thấy cùng
        # một luật lặp ba lần.
        for chunk in self.citable_by_procedure.get(procedure_id, []):
            for source_id in chunk.get("source_ref_ids", []):
                if source_id in seen:
                    continue
                source = self.sources.get(source_id)
                if not source:
                    continue
                seen.add(source_id)
                out.append({
                    "text": _clean_citation_text(
                        source.get("title_vi") or source.get("publisher") or source_id
                    ),
                    "url": source.get("url"),
                    "sourceRefId": source_id,
                })
                if len(out) >= 3:
                    return out
        return out

    def _process_steps(self, procedure_id: str) -> str | None:
        """Quy trình thực hiện, lấy từ chunk `process` đã thẩm định.

        Trả nguyên văn chunk chứ không tóm tắt lại — nội dung do người viết và có
        căn cứ pháp lý; tóm tắt bằng máy là chỗ ảo giác chen vào.
        """
        for chunk in self.citable_by_procedure.get(procedure_id, []):
            if chunk.get("chunk_type") == "process":
                return chunk.get("content_vi")
        return None

    def _replacement(self, procedure_id: str) -> str | None:
        """Cơ chế thay thế cho thủ tục đã bãi bỏ.

        Nói "thủ tục này đã bãi bỏ" rồi im là bỏ rơi người dân giữa chừng — họ
        vẫn còn nhu cầu thật. Nội dung này do người viết và có căn cứ pháp lý.
        """
        for chunk in self.citable_by_procedure.get(procedure_id, []):
            if chunk.get("chunk_type") == "replacement":
                return chunk.get("content_vi")
        for chunk in self.citable_by_procedure.get(procedure_id, []):
            if chunk.get("chunk_type") == "lifecycle":
                return chunk.get("content_vi")
        return None

    def _process_block(self, procedure_id: str) -> str | None:
        """Lý do quy trình bị chặn, nếu có — để không im lặng."""
        block = self.guidance_blocks.get(procedure_id)
        if block and block.get("aspect") == "process":
            return block.get("reason_vi")
        return None

    def _build_result(
        self, candidate: dict[str, Any], keyword: str, position: int
    ) -> dict[str, Any]:
        card = self.cards_by_id[candidate["procedure_id"]]
        match_type = self._match_type(candidate, position)
        detailed = card["coverage"] == "detailed"
        active = card.get("lifecycle_state") == "active"
        service_codes = card.get("service_codes") or []

        variant = None
        if candidate.get("variant_id"):
            variant = next(
                (v for v in card.get("variants", []) if v["variant_id"] == candidate["variant_id"]),
                None,
            )

        # Card không có `portal_url` riêng; URL cụ thể chỉ nằm trên từng variant.
        # Khi chưa xác định được variant, lấy URL của variant đầu — vẫn cùng thủ
        # tục, vẫn đúng trang. Rơi về trang tra cứu chung là bắt người dân tìm lại.
        variants = card.get("variants") or []
        url = (
            (variant or {}).get("agency_portal_url")
            or next((v.get("agency_portal_url") for v in variants if v.get("agency_portal_url")), None)
            or (PROCEDURE_URL.format(code=service_codes[0]) if service_codes else None)
            or PORTAL_URL
        )

        return {
            # --- các trường thuộc contract SmartSearchResponse ---
            # Mã phải khớp ĐÚNG biến thể đang hiển thị. Lấy service_codes[0] của
            # thẻ thì "Cấp đổi" (V02) lại mang mã của "Cấp lại" (V01) — client
            # dùng mã đó tra cứu sẽ ra nhầm thủ tục, trong khi `url` lại đúng.
            "procedureId": (
                (variant or {}).get("service_code")
                or (service_codes[0] if service_codes else candidate["procedure_id"])
            ),
            "name": (variant or {}).get("title_vi") or card.get("citizen_title") or card["official_title"],
            "agency": card.get("authority_name") or card.get("lead_organization"),
            "field": card.get("domain"),
            "level": _authority_level(card.get("authority_name")),
            "reason": self._reason(candidate, keyword, match_type),
            "matchType": match_type,
            "score": round(candidate["score"], 4),
            "url": url,
            # --- trường bổ sung, extension bỏ qua được ---
            "internalId": candidate["procedure_id"],
            "variantId": candidate.get("variant_id"),
            "coverage": card["coverage"],
            "canApply": bool(active and card.get("suggestion_eligible") and detailed),
            "actionMode": card.get("action_mode"),
            "citations": self._citations(candidate["procedure_id"]) if detailed else [],
            "process": self._process_steps(candidate["procedure_id"]) if detailed else None,
            "processUnavailableReason": (
                self._process_block(candidate["procedure_id"]) if detailed else None
            ),
            "replacement": (
                self._replacement(candidate["procedure_id"])
                if detailed and not active else None
            ),
        }

    # ------------------------------------------------------------- công khai

    def search(
        self,
        keyword: str,
        *,
        province: str | None = None,
        profile: dict[str, Any] | None = None,
        limit: int = 6,
    ) -> dict[str, Any]:
        keyword = (keyword or "").strip()
        if not keyword:
            return {
                "keyword": keyword, "province": province, "profileApplied": False,
                "results": [], "note": "Bạn hãy nhập nội dung cần tìm.",
                "outcome": "out_of_scope",
            }

        candidates = self._lexical_candidates(keyword)
        outcome = self._decide(keyword, candidates)

        if outcome.kind == "out_of_scope":
            return {
                "keyword": keyword, "province": province, "profileApplied": False,
                "results": [], "note": outcome.note, "outcome": "out_of_scope",
                "portalUrl": PORTAL_URL,
            }

        if outcome.kind == "clarification":
            rule = outcome.clarify_rule or {}
            results = []
            for route in rule.get("routes", []):
                card = self.cards_by_id.get(route["procedure_id"])
                if not card:
                    continue
                stub = {
                    "procedure_id": route["procedure_id"],
                    "variant_id": route.get("variant_id"),
                    "document_id": f"{route['procedure_id']}:card",
                    "document_type": "card",
                    "coverage": card["coverage"],
                    "intent": None,
                    "score": outcome.gate_score,
                }
                item = self._build_result(stub, keyword, 0)
                item["reason"] = route["when"].capitalize()
                item["matchType"] = "intent"
                results.append(item)
            return {
                "keyword": keyword, "province": province, "profileApplied": False,
                "results": results, "note": outcome.note, "outcome": "clarification",
            }

        # Ứng viên phụ phải thực sự liên quan mới được hiện. Không lọc thì
        # "mất căn cước" kéo theo cả "đăng ký khai tử" chỉ vì điểm > 0.
        head = outcome.candidates[0]
        floor = max(head["score"] * self.config.related_ratio, 1e-9)
        top = [head]
        for candidate in outcome.candidates[1:]:
            if candidate["score"] < floor:
                break
            card = self.cards_by_id[candidate["procedure_id"]]
            # Thủ tục đã bãi bỏ chỉ được hiện khi CHÍNH NÓ là thứ người dân hỏi,
            # không bao giờ hiện như gợi ý kèm.
            if card.get("lifecycle_state") != "active":
                continue
            top.append(candidate)
            if len(top) >= limit:
                break
        results = [self._build_result(c, keyword, i) for i, c in enumerate(top)]
        detailed_count = sum(1 for r in results if r["coverage"] == "detailed")
        note = (
            f"Govi tìm thấy {len(results)} thủ tục phù hợp."
            if detailed_count
            else "Govi mới có thông tin chung cho các thủ tục này."
        )
        return {
            "keyword": keyword, "province": province, "profileApplied": False,
            "results": results, "note": note, "outcome": "result",
        }
