"""Đọc gợi ý (công khai) + thao tác duyệt của cán bộ.

BẤT BIẾN: chỉ `status = "approved"` ra tới người dân. Chốt nằm ở repository
(`list_published`), không phải ở đây — để không route nào quên lọc được.
"""

from __future__ import annotations

import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.models.field_insight import FieldInsight
from app.repositories.field_insight import FieldInsightRepository
from app.services.insights import effectiveness
from app.schemas.insights import (
    ApproveRequest,
    InsightPatch,
    InsightPublicRead,
)

logger = logging.getLogger("govi.insights")


class InsightService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = FieldInsightRepository(session)

    # ─────────────────────────── Công khai ───────────────────────────

    async def published_for(self, procedure_id: str) -> list[InsightPublicRead]:
        rows = await self.repo.list_published(procedure_id)
        return [
            InsightPublicRead(
                field_id=r.field_id,
                stat_prefix=r.stat_prefix,
                body=r.body,
                examples=list(r.examples or []),
                warning=r.warning,
                related_field_id=r.related_field_id,
                citation=r.citation,
                trigger_idle_ms=r.trigger_idle_ms,
            )
            for r in rows
        ]

    # ─────────────────────────── Quản trị ────────────────────────────

    async def get(self, insight_id: uuid.UUID) -> FieldInsight:
        obj = await self.repo.get(insight_id)
        if obj is None:
            raise NotFoundError("Không tìm thấy gợi ý.")
        return obj

    async def list(
        self, status: str | None, *, offset: int = 0, limit: int = 50
    ) -> tuple[list[FieldInsight], int]:
        rows = await self.repo.list_by_status(status, offset=offset, limit=limit)
        total = await self.repo.count_by_status(status)
        return rows, total

    async def stats(self) -> dict[str, int]:
        return await self.repo.stats()

    async def effectiveness(self) -> dict[str, effectiveness.Effect]:
        """Đo hiệu quả cho MỌI gợi ý đang phát sóng, một lượt quét (spec §5).

        Cố ý không đo theo từng gợi ý một: mỗi ô chỉ có đúng một bản phát sóng
        nên tập này vốn nhỏ, và gộp lại thành một truy vấn thì màn duyệt lấy
        được cả bảng mà không đẻ ra N+1.
        """
        rows = await self.repo.list_by_status("approved", limit=1000)
        return await effectiveness.collect(self.session, rows)

    def _apply_patch(self, obj: FieldInsight, patch: InsightPatch | None) -> None:
        """Cán bộ sửa chữ ngay lúc duyệt. Không cho sửa `stat_prefix` hay
        `trigger_idle_ms` — đó là số do SQL tính, sửa tay là mở đường cho con số
        không còn khớp bằng chứng bên dưới."""
        if patch is None:
            return
        if patch.body is not None:
            obj.body = patch.body
        if patch.examples is not None:
            obj.examples = patch.examples
        if patch.warning is not None:
            obj.warning = patch.warning
        if patch.citation is not None:
            obj.citation = patch.citation.model_dump()

    async def approve(self, insight_id: uuid.UUID, req: ApproveRequest) -> FieldInsight:
        obj = await self.get(insight_id)
        if obj.status == "approved":
            raise ConflictError("Gợi ý này đã được duyệt rồi.")
        if obj.status == "rejected":
            raise ConflictError(
                "Gợi ý đã bị từ chối — không duyệt lại được. Chạy phân tích để sinh bản mới."
            )

        # Một ô chỉ có MỘT bản phát sóng. Partial unique index lo việc này trên
        # Postgres, nhưng SQLite (test) bỏ qua `postgresql_where` → phải tự kiểm.
        # Retire bản cũ TRƯỚC, cùng transaction, rồi mới duyệt bản mới.
        live = await self.repo.find_live(obj.procedure_id, obj.field_id)
        if live is not None and live.id != obj.id:
            await self.repo.set_status(
                live,
                "retired",
                reviewed_by=req.reviewed_by,
                review_note=f"Thay bằng gợi ý mới {obj.id}.",
                commit=False,
            )
            logger.info(
                "Insights | retire bản cũ %s của %s/%s",
                live.id,
                obj.procedure_id,
                obj.field_id,
            )

        self._apply_patch(obj, req.patch)
        return await self.repo.set_status(
            obj, "approved", reviewed_by=req.reviewed_by, review_note=req.review_note
        )

    async def reject(self, insight_id: uuid.UUID, req: ApproveRequest) -> FieldInsight:
        obj = await self.get(insight_id)
        if obj.status == "approved":
            raise ConflictError("Gợi ý đang phát sóng — dùng 'gỡ' thay vì 'từ chối'.")
        return await self.repo.set_status(
            obj, "rejected", reviewed_by=req.reviewed_by, review_note=req.review_note
        )

    async def retire(
        self, insight_id: uuid.UUID, reviewed_by: str, review_note: str | None = None
    ) -> FieldInsight:
        obj = await self.get(insight_id)
        if obj.status != "approved":
            raise ConflictError("Chỉ gỡ được gợi ý đang phát sóng.")
        return await self.repo.set_status(
            obj, "retired", reviewed_by=reviewed_by, review_note=review_note
        )

    # `list[...]` ở đây HỎNG nếu không có `from __future__ import annotations` đầu
    # file: lớp này có method tên `list`, nên trong thân class cái tên `list` trỏ
    # vào method đó chứ không phải builtin, và annotation bị đánh giá ngay lúc tạo
    # class → TypeError: 'function' object is not subscriptable.
    #
    # Bẫy ở chỗ Python 3.14 (venv dev) đánh giá annotation TRỄ nên không thấy gì,
    # còn container chạy 3.12 thì chết ngay lúc import. Test local xanh, prod đổ.
    async def approve_many(
        self, ids: list[uuid.UUID], reviewed_by: str
    ) -> dict[str, int]:
        """Duyệt hàng loạt trong MỘT lời gọi — portal chạy server action tuần tự,
        lặp ở client sẽ xếp hàng từng cái một."""
        done, skipped = 0, 0
        for insight_id in ids:
            try:
                await self.approve(
                    insight_id, ApproveRequest(reviewed_by=reviewed_by)
                )
                done += 1
            except (NotFoundError, ConflictError):
                skipped += 1
        return {"approved": done, "skipped": skipped}
