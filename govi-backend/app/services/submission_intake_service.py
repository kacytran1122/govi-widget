"""Nhận hồ sơ người dân nộp từ extension: AI soát → lưu giấy tờ → ghi DB.

ĐÂY LÀ ĐƯỜNG MỞ (không đăng nhập), giống `/ai/validate` và `/radar/signals`:
người dân trên Cổng Dịch vụ công không có tài khoản Govi. Nên mọi giới hạn về
cỡ file, số file và loại file phải siết ở ĐÂY, không dựa vào việc "extension
của mình sẽ gửi tử tế".

Thứ tự các bước là cố ý:

1. Soát cỡ/loại file TRƯỚC KHI đọc hết vào RAM.
2. Chạy AI soát — tốn thời gian nhất, nên làm trước khi mở transaction DB.
3. Ghi hồ sơ + giấy tờ.

AI soát hỏng thì hồ sơ VẪN được nhận, chỉ là không có `ai_issues`. Mất kết quả
soát là phiền cho cán bộ; mất hồ sơ người dân vừa ngồi khai xong là hỏng việc.
"""

import hashlib
import logging
import mimetypes
import uuid
from datetime import UTC, datetime

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import ValidationError
from app.models.submission import Submission, SubmissionDocument
from app.schemas.common import ValidateResponse
from app.services.ai.validate_service import ai_validate
from app.services.storage import get_document_store

logger = logging.getLogger("govi.intake")

# Đuôi file suy từ MIME, để object trên GCS mở bằng trình xem ảnh/PDF được ngay.
_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/heic": ".heic",
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
}


class SubmissionIntakeService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.store = get_document_store()

    async def submit(
        self,
        *,
        procedure_id: str,
        values: dict[str, str],
        citizen_name: str | None,
        files: dict[str, UploadFile],
    ) -> tuple[Submission, ValidateResponse | None]:
        payloads = await self._read_and_check(files)

        # AI soát trước khi chạm DB: nó là bước lâu nhất (OCR + LLM), giữ
        # transaction mở suốt quãng đó là ôm connection của Neon vô ích.
        result: ValidateResponse | None = None
        try:
            for upload in files.values():
                await upload.seek(0)  # ai_validate đọc lại từ đầu
            result = await ai_validate(procedure_id, values, files)
        except Exception:
            # Không nuốt im: hồ sơ vào DB mà không ai biết vì sao thiếu ai_issues
            # thì cán bộ tưởng AI đã soát và thấy sạch.
            logger.exception("AI soát hỏng | procedure=%s — vẫn nhận hồ sơ", procedure_id)

        submission = Submission(
            procedure_id=procedure_id,
            citizen_name=citizen_name,
            values=values,
            status="validated" if result else "submitted",
            ai_issues=(
                [i.model_dump(by_alias=True, mode="json") for i in result.issues]
                if result
                else None
            ),
            ai_scanned_at=datetime.now(UTC) if result else None,
        )
        self.session.add(submission)
        await self.session.flush()  # cần `submission.id` để đặt tên object

        for field_id, name, mime, data in payloads:
            digest = hashlib.sha256(data).hexdigest()
            ext = _EXT.get(mime) or mimetypes.guess_extension(mime) or ""
            object_name = f"submissions/{submission.id}/{field_id}-{digest[:8]}{ext}"
            await self.store.put(object_name, data, mime)
            self.session.add(
                SubmissionDocument(
                    submission_id=submission.id,
                    field_id=field_id,
                    object_name=object_name,
                    file_name=name,
                    mime=mime,
                    size=len(data),
                    sha256=digest,
                )
            )

        await self.session.commit()
        await self.session.refresh(submission)
        logger.info(
            "Nhận hồ sơ %s | procedure=%s | files=%d | ai_issues=%s",
            submission.id,
            procedure_id,
            len(payloads),
            len(result.issues) if result else "không soát được",
        )
        return submission, result

    async def _read_and_check(
        self, files: dict[str, UploadFile]
    ) -> list[tuple[str, str, str, bytes]]:
        """Đọc file vào RAM sau khi đã kiểm loại và cỡ.

        Trả `(field_id, file_name, mime, data)`. Ném ValidationError nếu vi phạm —
        thà từ chối cả lần nộp còn hơn nhận nửa vời rồi để cán bộ mở ra thấy thiếu.
        """
        out: list[tuple[str, str, str, bytes]] = []
        total = 0
        for field_id, upload in files.items():
            mime = (upload.content_type or "").split(";")[0].strip().lower()
            if mime not in settings.submission_allowed_mimes:
                raise ValidationError(
                    f"Giấy tờ ở ô «{field_id}» có định dạng không nhận ({mime or 'không rõ'}). "
                    "Chỉ nhận ảnh (JPG/PNG/WEBP/HEIC), PDF hoặc Word."
                )

            await upload.seek(0)
            data = await upload.read()
            if not data:
                continue

            if len(data) > settings.submission_max_file_bytes:
                raise ValidationError(
                    f"Giấy tờ ở ô «{field_id}» nặng "
                    f"{len(data) / 1024 / 1024:.1f}MB, vượt mức "
                    f"{settings.submission_max_file_bytes // 1024 // 1024}MB cho một file."
                )
            total += len(data)
            if total > settings.submission_max_total_bytes:
                raise ValidationError(
                    "Tổng dung lượng giấy tờ vượt mức "
                    f"{settings.submission_max_total_bytes // 1024 // 1024}MB."
                )

            out.append((field_id, upload.filename or field_id, mime, data))
        return out

    async def document(
        self, submission_id: uuid.UUID, document_id: uuid.UUID
    ) -> tuple[SubmissionDocument, bytes]:
        """Lấy một giấy tờ để phục vụ cán bộ xem.

        Đối chiếu `submission_id` chứ không chỉ tra `document_id`: thiếu bước này
        thì ai đoán trúng một UUID giấy tờ là đọc được, bất kể nó thuộc hồ sơ nào.
        """
        doc = await self.session.get(SubmissionDocument, document_id)
        if doc is None or doc.submission_id != submission_id:
            raise FileNotFoundError("Không tìm thấy giấy tờ trong hồ sơ này.")
        return doc, await self.store.get(doc.object_name)
