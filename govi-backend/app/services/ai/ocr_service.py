"""Đọc file giấy tờ từ extension — PDF, Word (.docx), ảnh.

Extension gửi multipart: field `payload` (JSON) + mỗi upload là một part
đặt tên theo fieldId (file_ct01, file_cho_o, ...).
"""

import logging
from dataclasses import dataclass

from fastapi import UploadFile

logger = logging.getLogger("govi.ocr")


@dataclass(frozen=True)
class ReceivedFile:
    field_id: str
    name: str
    content_type: str | None
    size: int
    data: bytes


async def read_submission_files(files: dict[str, UploadFile]) -> list[ReceivedFile]:
    out: list[ReceivedFile] = []
    for field_id, upload in files.items():
        data = await upload.read()
        if not data:
            continue
        magic = data[:8].hex()
        logger.info(
            "Nhận file | field=%s | name=%s | size=%d | type=%s | magic=%s",
            field_id,
            upload.filename or field_id,
            len(data),
            upload.content_type,
            magic,
        )
        out.append(
            ReceivedFile(
                field_id=field_id,
                name=upload.filename or field_id,
                content_type=upload.content_type,
                size=len(data),
                data=data,
            )
        )
    return out
