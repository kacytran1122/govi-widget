"""Gọi LLM có ÉP GỌI CÔNG CỤ — dùng chung cho mọi service cần structured output.

Toàn bộ tầng AI của Govi chạy trên FPT AI Marketplace (OpenAI-compatible). File
này là chỗ DUY NHẤT biết hình dạng request/response của nhà cung cấp: service
nghiệp vụ chỉ khai `ToolSpec` phẳng rồi nhận về `dict`.

Vì sao ép gọi công cụ thay vì bảo model "trả JSON": `tool_choice` buộc model đi
qua schema, và schema có `enum` đóng (mã lỗi, tên thuộc tính). Đó là chốt chặn
chống bịa — nếu chỉ xin JSON trong nội dung trả về thì không có gì ràng buộc.

Đổi nhà cung cấp về sau: sửa `_to_openai_tool` và `call_tool` ở đây, không đụng
tới service nào.
"""

from __future__ import annotations

import json
from typing import Any

from app.core.config import settings
from app.core.exceptions import AppError
from app.services.ai.fpt_client import fpt_chat_completion


class ToolCallError(AppError):
    status_code = 502
    code = "llm_tool_call_failed"


#: Khai báo công cụ ở dạng phẳng: tên, mô tả, JSON Schema của tham số.
#: `call_tool` lo việc bọc lại theo đúng định dạng của nhà cung cấp.
ToolSpec = dict[str, Any]


def _to_openai_tool(spec: ToolSpec) -> dict:
    return {
        "type": "function",
        "function": {
            "name": spec["name"],
            "description": spec.get("description", ""),
            "parameters": spec["parameters"],
        },
    }


async def call_tool(
    *,
    system: str,
    user: str,
    tool: ToolSpec,
    client=None,
    model: str | None = None,
    max_tokens: int | None = None,
) -> dict:
    """Gọi model, ép nó gọi đúng `tool`, trả về tham số đã parse.

    `client` tiêm được để test chạy không cần khoá thật (bỏ qua circuit breaker).
    """
    name = tool["name"]
    req = dict(
        model=model or settings.fpt_reasoning_model,
        max_tokens=max_tokens or settings.fpt_max_tokens,
        temperature=0,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        tools=[_to_openai_tool(tool)],
        tool_choice={"type": "function", "function": {"name": name}},
    )

    if client is not None:
        response = await client.chat.completions.create(**req)
    else:
        response = await fpt_chat_completion(**req)

    message = response.choices[0].message
    for call in message.tool_calls or []:
        if call.function.name != name:
            continue
        try:
            return json.loads(call.function.arguments or "{}")
        except json.JSONDecodeError as exc:
            # Model gọi đúng công cụ nhưng tham số không phải JSON hợp lệ. Nói rõ
            # là lỗi tầng model, đừng để nó nổ thành 500 khó hiểu ở tầng trên.
            raise ToolCallError(f"Tham số công cụ '{name}' không phải JSON hợp lệ.") from exc

    raise ToolCallError(
        f"Mô hình không gọi công cụ '{name}'. "
        f"Kiểm tra FPT_REASONING_MODEL='{model or settings.fpt_reasoning_model}' "
        "có hỗ trợ `tools` không."
    )
