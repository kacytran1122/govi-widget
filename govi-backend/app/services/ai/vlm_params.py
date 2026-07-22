"""Tham số gọi VLM/LLM — giảm dao động giữa các lần OCR cùng một file."""

from app.core.config import settings


def vlm_completion_kwargs() -> dict:
    """temperature=0 + top_p=1 — hạn chế sampling ngẫu nhiên."""
    params: dict = {"temperature": 0, "top_p": 1}
    seed = getattr(settings, "fpt_vlm_seed", None)
    if seed is not None:
        params["seed"] = int(seed)
    return params
