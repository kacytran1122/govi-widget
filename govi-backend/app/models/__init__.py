"""Gom mọi model để SQLModel.metadata biết đủ bảng (Alembic + create_all cần)."""

from app.models.field_event import FieldEvent
from app.models.field_insight import FieldInsight
from app.models.policy import Policy
from app.models.submission import Submission, SubmissionDocument

__all__ = [
    "FieldEvent",
    "FieldInsight",
    "Policy",
    "Submission",
    "SubmissionDocument",
]
