"""Định nghĩa form của các thủ tục — nguồn ngữ cảnh để LLM suy ràng buộc chéo.

⚠️ NỢ KỸ THUẬT — BẢN SAO CÓ CHỦ Ý:
`app/data/forms.json` là bản sao của `govi-widget/apps/extension/forms.js`. Hai
repo tách rời, extension buildless không xuất được module cho Python đọc, nên
không có cách chia sẻ trực tiếp.

Sinh lại (đừng gõ tay) khi `forms.js` đổi — chạy trong `apps/extension`:

    node -e 'global.window={};const fs=require("fs");
      eval(fs.readFileSync("forms.js","utf8"));
      const defs=window.GOVI.forms,out={};
      for(const [ma,d] of Object.entries(defs)){out[ma]={
        title:d.procedure||null,code:d.code||ma,intro:d.intro||null,
        fields:(d.sections||[]).flatMap(s=>(s.fields||[]).map(f=>({
          id:f.id,label:f.label,type:f.type,required:!!f.required,section:s.title,
          ...(f.hint?{hint:f.hint}:{}),...(f.placeholder?{placeholder:f.placeholder}:{}),
          ...(f.options?{options:f.options}:{})}))),
        uploads:(d.uploads||[]).map(u=>({id:u.id,label:u.label,required:!!u.required,
          ...(u.note?{note:u.note}:{})}))};}
      fs.writeFileSync("<backend>/app/data/forms.json",JSON.stringify(out,null,2)+"\\n")'

Lệch bản sao thì hậu quả nhẹ và tự lộ: `related_field_id` trỏ vào ô không tồn
tại sẽ bị `generator._validate_output` loại thẳng, không lọt tới người dân.
"""

import json
from functools import lru_cache
from pathlib import Path

_FORMS_PATH = Path(__file__).resolve().parents[2] / "data" / "forms.json"


@lru_cache
def all_forms() -> dict[str, dict]:
    if not _FORMS_PATH.exists():
        return {}
    return json.loads(_FORMS_PATH.read_text(encoding="utf-8"))


def get_form(procedure_id: str) -> dict | None:
    return all_forms().get(procedure_id)


def get_field(procedure_id: str, field_id: str) -> dict | None:
    """Tìm ô nhập; nếu không có thì thử trong danh sách giấy tờ (ô upload cũng
    mang `data-govi-field` nên telemetry bắn về lẫn cả hai loại)."""
    form = get_form(procedure_id)
    if not form:
        return None
    for f in form.get("fields", []):
        if f.get("id") == field_id:
            return f
    for u in form.get("uploads", []):
        if u.get("id") == field_id:
            return {**u, "type": "upload"}
    return None


def known_field_ids(procedure_id: str) -> set[str]:
    """Mọi khoá ô hợp lệ của thủ tục — dùng để kiểm `relatedFieldId` LLM trả về."""
    form = get_form(procedure_id)
    if not form:
        return set()
    ids = {f.get("id") for f in form.get("fields", [])}
    ids |= {u.get("id") for u in form.get("uploads", [])}
    return {i for i in ids if i}
