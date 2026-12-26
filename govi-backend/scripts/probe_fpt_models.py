"""Liệt kê model FPT nào key hiện tại gọi được (chỉ in tên + HTTP status)."""

import asyncio

import httpx

from app.core.config import get_settings

CANDIDATES = [
    "Qwen2.5-VL-7B-Instruct",
    "Qwen2.5-7B-instruct",
    "Qwen2.5-7B-Instruct",
    "Qwen2.5-Coder-32B-Instruct",
    "Llama-3.1-8B-Instruct",
    "SaoLa-Llama3.1-planner",
    "QwQ-32B",
]


async def probe(model: str, api_key: str, base_url: str) -> tuple[int, str]:
    url = f"{base_url.rstrip('/')}/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    body = {"model": model, "messages": [{"role": "user", "content": "hi"}], "max_tokens": 3}
    async with httpx.AsyncClient(timeout=45.0) as client:
        response = await client.post(url, headers=headers, json=body)
        snippet = response.text.replace("\n", " ")[:120]
        return response.status_code, snippet


async def main() -> None:
    get_settings.cache_clear()
    settings = get_settings()
    key = settings.fpt_marketplace_api_key.strip()
    print(f"Probing {len(CANDIDATES)} models on {settings.fpt_marketplace_base_url}\n")
    for model in CANDIDATES:
        status, snippet = await probe(model, key, settings.fpt_marketplace_base_url)
        mark = "OK" if status == 200 else "NO"
        print(f"[{mark}] {model} -> HTTP {status} | {snippet}")


if __name__ == "__main__":
    asyncio.run(main())
