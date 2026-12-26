"""Tra cứu + tóm tắt trích dẫn văn bản pháp luật từ nguồn chính phủ."""

from __future__ import annotations

import json
import logging
import re
from html import unescape
from urllib.parse import quote_plus

import httpx

from app.core.config import settings
from app.schemas.legal import LegalExplainResponse, LegalSource
from app.services.ai.fpt_client import get_fpt_client
from app.services.ai.legal_citation import normalize_citation
from app.services.ai.vlm_params import vlm_completion_kwargs

logger = logging.getLogger(__name__)

FETCH_HEADERS = {
    "User-Agent": "Govi-Backend/1.0 (legal-lookup; +https://dichvucong.gov.vn)",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "vi-VN,vi;q=0.9",
}

AGENCY_HINTS: dict[str, str] = {
    "TT-BCA": "Bộ Công an",
    "NĐ-CP": "Chính phủ",
    "QH": "Quốc hội",
    "TT-BTP": "Bộ Tư pháp",
    "TT-BYT": "Bộ Y tế",
    "TTLT": "Liên tịch các bộ/ngành",
    "QĐ-TTg": "Thủ tướng Chính phủ",
}


def official_search_links(citation: str) -> list[LegalSource]:
    q = quote_plus(citation)
    return [
        LegalSource(
            name="Thư viện Pháp luật",
            url=f"https://thuvienphapluat.vn/page/tim-van-ban.aspx?keyword={q}",
        ),
        LegalSource(
            name="Cổng VBPL (Bộ Tư pháp)",
            url=f"https://vbpl.vn/pages/vbpq-van-ban-search.aspx?keyword={q}",
        ),
        LegalSource(
            name="Công báo điện tử",
            url=f"https://congbao.chinhphu.vn/",
        ),
    ]


def _strip_html(html: str, limit: int = 3500) -> str:
    text = re.sub(r"(?is)<script.*?>.*?</script>", " ", html)
    text = re.sub(r"(?is)<style.*?>.*?</style>", " ", text)
    text = re.sub(r"(?is)<[^>]+>", " ", text)
    text = unescape(re.sub(r"\s+", " ", text)).strip()
    return text[:limit]


async def _fetch_thuvienphapluat_snippet(citation: str) -> tuple[str, str | None]:
    search_url = official_search_links(citation)[0].url
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(25.0, connect=10.0),
            follow_redirects=True,
            headers=FETCH_HEADERS,
        ) as client:
            search_resp = await client.get(search_url)
            if search_resp.status_code >= 400:
                return "", None
            html = search_resp.text
            link_m = re.search(
                r'href="(?P<path>/[^"]+\.aspx[^"]*)"[^>]*title="(?P<title>[^"]+)"',
                html,
                re.IGNORECASE,
            )
            if not link_m:
                snippet = _strip_html(html, 1200)
                return snippet, search_url if snippet else ""
            doc_path = link_m.group("path")
            title = unescape(link_m.group("title")).strip()
            doc_url = f"https://thuvienphapluat.vn{doc_path}"
            doc_resp = await client.get(doc_url)
            if doc_resp.status_code >= 400:
                return title, doc_url
            body = _strip_html(doc_resp.text, 4000)
            combined = f"{title}\n\n{body}".strip()
            return combined, doc_url
    except Exception as exc:
        logger.warning("legal fetch thuvienphapluat lỗi | %s: %s", citation, exc)
        return "", None


def _agency_from_citation(citation: str) -> str:
    for suffix, name in AGENCY_HINTS.items():
        if suffix.lower() in citation.lower():
            return name
    return "cơ quan ban hành"


async def _summarize_with_fpt(
    citation: str,
    context: str,
    excerpt: str,
    sources: list[LegalSource],
) -> dict:
    source_lines = "\n".join(f"- {s.name}: {s.url}" for s in sources[:3])
    agency = _agency_from_citation(citation)
    system = (
        "Bạn giúp người dân hiểu trích dẫn văn bản pháp luật Việt Nam trên trang thủ tục hành chính. "
        "Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu, không bịa số điều/khoản nếu không chắc. "
        'Trả JSON: {"summary":"2-4 câu","keyPoints":["bullet 1","bullet 2",...]}'
    )
    user = (
        f"Trích dẫn: {citation}\n"
        f"Cơ quan (ước lượng): {agency}\n"
        f"Ngữ cảnh trên trang thủ tục:\n{context[:2000] or '(không có)'}\n\n"
        f"Đoạn trích từ nguồn chính phủ (nếu có):\n{excerpt[:3500] or '(chưa lấy được nội dung — dựa trên mã văn bản)'}\n\n"
        f"Link tra cứu chính thức:\n{source_lines}\n\n"
        "Giải thích văn bản này liên quan gì tới thủ tục, người dân cần biết gì."
    )
    client = get_fpt_client()
    response = await client.chat.completions.create(
        model=settings.fpt_text_model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        max_tokens=900,
        **vlm_completion_kwargs(),
    )
    raw = (response.choices[0].message.content or "").strip()
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass
    m = re.search(r"\{.*\}", raw, re.DOTALL)
    if m:
        try:
            parsed = json.loads(m.group(0))
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    return {"summary": raw[:800], "keyPoints": []}


async def explain_legal_citation(citation_raw: str, context: str = "") -> LegalExplainResponse:
    citation = normalize_citation(citation_raw) or citation_raw.strip()
    sources = official_search_links(citation)
    excerpt, doc_url = await _fetch_thuvienphapluat_snippet(citation)
    if doc_url and doc_url not in {s.url for s in sources}:
        sources.insert(0, LegalSource(name="Văn bản (Thư viện PL)", url=doc_url))

    parsed = await _summarize_with_fpt(citation, context, excerpt, sources)
    summary = str(parsed.get("summary") or "").strip()
    key_points = parsed.get("keyPoints") or parsed.get("key_points") or []
    if not isinstance(key_points, list):
        key_points = []
    key_points = [str(x).strip() for x in key_points if str(x).strip()][:6]

    note = None
    if not excerpt:
        note = "Chưa truy xuất được toàn văn — tóm tắt dựa trên mã văn bản và ngữ cảnh. Bấm link nguồn để xem bản chính thức."

    return LegalExplainResponse(
        citation=citation,
        summary=summary or "Không tạo được tóm tắt — thử lại hoặc mở link tra cứu bên dưới.",
        key_points=key_points,
        sources=sources,
        note=note,
    )
