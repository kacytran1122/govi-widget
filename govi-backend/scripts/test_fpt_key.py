"""Kiểm tra FPT API key — chỉ in status, không in key."""

import asyncio
import sys

import httpx

from app.core.config import get_settings


async def post(base: str, path: str, model: str, api_key: str) -> tuple[int, str]:
    url = f"{base.rstrip('/')}{path}"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": model,
        "messages": [{"role": "user", "content": "ping"}],
        "max_tokens": 5,
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(url, headers=headers, json=body)
        return response.status_code, response.text[:500]


async def main() -> int:
    get_settings.cache_clear()
    settings = get_settings()
    key = settings.fpt_marketplace_api_key.strip()
    if not key:
        print("FAIL: FPT_MARKETPLACE_API_KEY trống trong .env")
        return 1

    print(f"base_url={settings.fpt_marketplace_base_url}")
    print(f"text_model={settings.fpt_text_model}")
    print(f"vlm_model={settings.fpt_vlm_model}")
    print(f"key_length={len(key)}")

    for label, model in [("text", settings.fpt_text_model), ("vlm", settings.fpt_vlm_model)]:
        for path in ["/chat/completions", "/v1/chat/completions"]:
            status, body = await post(settings.fpt_marketplace_base_url, path, model, key)
            print(f"{label} {path} -> HTTP {status}: {body.replace(chr(10), ' ')[:280]}")

    # OpenAI SDK path (cách backend đang gọi)
    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=key, base_url=settings.fpt_marketplace_base_url)
        response = await client.chat.completions.create(
            model=settings.fpt_text_model,
            messages=[{"role": "user", "content": "ping"}],
            max_tokens=5,
        )
        print("openai_sdk text -> OK:", (response.choices[0].message.content or "")[:80])
    except Exception as exc:
        print("openai_sdk text -> FAIL:", type(exc).__name__, str(exc)[:280])

    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
