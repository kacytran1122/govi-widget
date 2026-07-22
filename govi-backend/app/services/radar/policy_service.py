"""Soạn / duyệt / xuất bản chính sách.

CHỐT CHẶN NẰM Ở ĐÂY, KHÔNG Ở PORTAL. Publish là ranh giới giữa "AI đề xuất" và
"Nhà nước tuyên bố" — lọt qua đây là công dân nhận một khẳng định pháp lý sai.
Đặt chốt cùng chỗ với dữ liệu thì mọi client (portal hôm nay, đường đẩy mai sau)
đều bị ràng buộc như nhau, không ai đi vòng được.
"""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError, ConflictError, NotFoundError
from app.models.policy import STATUS_DRAFT, STATUS_PUBLISHED, STATUS_RETRACTED, Policy
from app.repositories.policy import PolicyRepository
from app.schemas.policy import (
    DryRunResponse,
    DryRunSample,
    PolicyCreate,
    PolicyUpdate,
    PublishRequest,
)
from app.services.profile_service import fetch_profile, sample_citizen_ids
from app.services.radar import predicate as P
from app.services.radar.vocabulary import build_attributes


class PolicyInvalidError(AppError):
    """Nội dung chính sách không đạt chuẩn để lưu/xuất bản."""

    status_code = 422
    code = "policy_invalid"


class PolicyAdminService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = PolicyRepository(session)
        self.session = session

    # ── Đọc ──────────────────────────────────────────────────────────────

    async def get(self, slug: str) -> Policy:
        policy = await self.repo.get_by_slug(slug)
        if policy is None:
            raise NotFoundError(f"Không tìm thấy chính sách '{slug}'.")
        return policy

    async def list(
        self, *, status: str | None = None, offset: int = 0, limit: int = 50
    ) -> tuple[list[Policy], int]:
        return await self.repo.list_by_status(status=status, offset=offset, limit=limit)

    # ── Ghi ──────────────────────────────────────────────────────────────

    async def create(self, data: PolicyCreate) -> Policy:
        self._require_valid_predicate(data.predicate)
        if await self.repo.get_by_slug(data.slug) is not None:
            raise ConflictError(f"Đã có chính sách với mã '{data.slug}'.")

        payload = data.model_dump()
        payload["citations"] = [c.model_dump() for c in data.citations]
        payload["linked_procedures"] = [p.model_dump() for p in data.linked_procedures]
        return await self.repo.create(Policy(**payload, status=STATUS_DRAFT))

    async def update(self, slug: str, data: PolicyUpdate) -> Policy:
        policy = await self.get(slug)
        changes = data.model_dump(exclude_unset=True)

        if "predicate" in changes and changes["predicate"] is not None:
            self._require_valid_predicate(changes["predicate"])
        for key in ("citations", "linked_procedures"):
            if changes.get(key) is not None:
                changes[key] = [x.model_dump() for x in getattr(data, key)]

        # Sửa bản ĐANG CHẠY thì phải duyệt lại: đưa về nháp và rút khỏi lưu thông
        # ngay lập tức. Không bao giờ sửa đè nội dung đang tới tay công dân.
        if policy.status == STATUS_PUBLISHED:
            changes["status"] = STATUS_DRAFT

        return await self.repo.update(policy, changes)

    async def publish(self, slug: str, req: PublishRequest) -> Policy:
        policy = await self.get(slug)
        if policy.status == STATUS_PUBLISHED:
            return policy  # đang chạy rồi, không làm gì thêm

        self._require_publishable(policy, req)

        changes: dict = {
            "status": STATUS_PUBLISHED,
            "reviewed_by": req.reviewed_by,
            "reviewed_at": datetime.now(),
            "second_reviewed_by": req.second_reviewed_by,
            "retract_reason": None,
        }
        # Từng xuất bản rồi mà nay xuất bản lại (sau khi sửa) -> bản mới.
        # `version` nằm trong slug của thẻ nên bản sửa không bị bộ chống-nhắc-trùng nuốt.
        if policy.reviewed_at is not None:
            changes["version"] = policy.version + 1

        return await self.repo.update(policy, changes)

    async def retract(self, slug: str, reason: str) -> Policy:
        policy = await self.get(slug)
        return await self.repo.update(
            policy, {"status": STATUS_RETRACTED, "retract_reason": reason}
        )

    # ── "Xem thử ai sẽ nhận" ─────────────────────────────────────────────

    async def dry_run(self, slug: str, as_of: date | None = None) -> DryRunResponse:
        policy = await self.get(slug)
        today = as_of or date.today()

        samples: list[DryRunSample] = []
        match_count = insufficient_count = 0

        for citizen_id in sample_citizen_ids():
            profile = fetch_profile(citizen_id)
            attrs = build_attributes(profile, today=today)
            verdict = P.evaluate(policy.predicate, attrs)

            if verdict is True:
                kind, match_count = "match", match_count + 1
            elif verdict is None:
                kind, insufficient_count = "insufficient_data", insufficient_count + 1
            else:
                kind = "no_match"

            samples.append(
                DryRunSample(
                    citizen_id=citizen_id,
                    label=_describe(attrs),
                    verdict=kind,
                    why=P.explain(policy.predicate, attrs) if verdict is True else [],
                )
            )

        return DryRunResponse(
            samples=samples,
            match_count=match_count,
            insufficient_count=insufficient_count,
        )

    # ── Chốt chặn ────────────────────────────────────────────────────────

    def _require_valid_predicate(self, predicate: dict) -> P.ValidationResult:
        result = P.validate(predicate)
        if result.errors:
            raise PolicyInvalidError(
                "Điều kiện thụ hưởng không hợp lệ: " + "; ".join(result.errors)
            )
        return result

    def _require_publishable(self, policy: Policy, req: PublishRequest) -> None:
        result = self._require_valid_predicate(policy.predicate)

        if not policy.citations:
            raise PolicyInvalidError(
                "Chưa có trích dẫn điều khoản. Không được công bố một diễn giải "
                "pháp luật mà người dân không tự kiểm chứng được."
            )

        if policy.unmapped_conditions:
            raise PolicyInvalidError(
                "Còn điều kiện chưa ánh xạ được sang từ vựng: "
                + "; ".join(policy.unmapped_conditions)
                + ". Điều kiện thụ hưởng hiện chưa phản ánh đủ văn bản."
            )

        if not (req.reviewed_by or "").strip():
            raise PolicyInvalidError(
                "Phải có người duyệt chịu trách nhiệm — AI không được tự công bố "
                "diễn giải pháp luật."
            )

        if result.locked_attrs:
            names = ", ".join(sorted(result.locked_attrs))
            if policy.sensitivity != "elevated":
                raise PolicyInvalidError(
                    f"Điều kiện chạm thuộc tính nhạy cảm ({names}). Phải đánh dấu "
                    "mức nhạy cảm 'elevated' và nêu cơ sở pháp lý cho phép phân biệt."
                )
            second = (req.second_reviewed_by or "").strip()
            if not second:
                raise PolicyInvalidError(
                    f"Điều kiện chạm thuộc tính nhạy cảm ({names}) nên cần HAI người duyệt."
                )
            if second == (req.reviewed_by or "").strip():
                raise PolicyInvalidError("Người duyệt thứ hai phải khác người duyệt thứ nhất.")


def _describe(attrs: dict) -> str:
    """Mô tả hoàn cảnh hồ sơ mẫu cho người duyệt — CỐ Ý không dùng họ tên."""
    parts: list[str] = []
    if (age := attrs.get("person.age")) is not None:
        parts.append(f"{age} tuổi")
    if attrs.get("person.is_foreigner"):
        parts.append("người nước ngoài")
    if province := attrs.get("residence.province"):
        parts.append(province)
    if attrs.get("business.count"):
        parts.append("có hộ kinh doanh")
    if occupation := attrs.get("occupation.raw"):
        parts.append(occupation.lower())
    return ", ".join(parts) or "hồ sơ mẫu"
