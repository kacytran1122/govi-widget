"""Schema giải thích trích dẫn văn bản pháp luật (Thông tư, Nghị định, …)."""

from pydantic import Field

from app.schemas.common import CamelModel


class LegalExplainRequest(CamelModel):
    citation: str = Field(..., min_length=3, max_length=500)
    context: str = Field(default="", max_length=4000)


class LegalSource(CamelModel):
    name: str
    url: str


class LegalExplainResponse(CamelModel):
    citation: str
    summary: str
    key_points: list[str] = Field(default_factory=list)
    sources: list[LegalSource] = Field(default_factory=list)
    note: str | None = None
