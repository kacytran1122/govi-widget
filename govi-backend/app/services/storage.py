"""Kho giấy tờ đính kèm hồ sơ — bọc quanh Google Cloud Storage.

VÌ SAO KHÔNG DÙNG SIGNED URL (kế hoạch ban đầu định vậy, đã đổi):

1. Ký được URL đòi khoá riêng. Trên VM chạy bằng credential mặc định thì KHÔNG có
   khoá riêng nào — muốn ký phải đi đường IAM SignBlob, tức là SA phải tự cấp
   `serviceAccountTokenCreator` cho chính nó. Thêm một quyền, thêm một đường gọi,
   để tiết kiệm vài trăm mili giây.
2. Quan trọng hơn: signed URL là cái link ai cầm cũng mở được, sống độc lập với
   phiên đăng nhập. Dán vào chat nội bộ là ảnh CCCD của người dân rời khỏi vòng
   kiểm soát. Cho backend tự phục vụ file thì mỗi lần xem đều đi qua `require_admin`
   và ghi được dấu vết ai xem hồ sơ nào.

Chưa cấu hình bucket (máy dev, CI) thì rơi về `NullDocumentStore`: hồ sơ vẫn nộp
được, vẫn được AI soát, chỉ là không lưu file. Im lặng bỏ file mà không báo là
cách tệ nhất, nên nó ghi log mức WARNING mỗi lần.
"""

import asyncio
import logging
from typing import Protocol

from app.core.config import settings

logger = logging.getLogger("govi.storage")


class DocumentStore(Protocol):
    async def put(self, object_name: str, data: bytes, content_type: str) -> None: ...

    async def get(self, object_name: str) -> bytes: ...

    @property
    def enabled(self) -> bool: ...


class NullDocumentStore:
    """Không có bucket — nhận rồi bỏ, nhưng nói to là mình đang bỏ."""

    @property
    def enabled(self) -> bool:
        return False

    async def put(self, object_name: str, data: bytes, content_type: str) -> None:
        logger.warning(
            "KHÔNG lưu giấy tờ %s (%d bytes): chưa cấu hình GOVI_SUBMISSIONS_BUCKET.",
            object_name,
            len(data),
        )

    async def get(self, object_name: str) -> bytes:
        raise FileNotFoundError(
            f"Không đọc được {object_name}: chưa cấu hình GOVI_SUBMISSIONS_BUCKET."
        )


class GcsDocumentStore:
    """SDK của GCS là ĐỒNG BỘ, nên mọi lệnh đẩy qua threadpool.

    Gọi thẳng trong hàm async sẽ khoá cả event loop trong lúc upload — một người
    dân nộp hồ sơ 5MB là cả backend đứng hình.
    """

    def __init__(self, bucket_name: str) -> None:
        from google.cloud import storage  # import trong hàm: máy dev không cần cài

        self._bucket = storage.Client().bucket(bucket_name)
        self._name = bucket_name

    @property
    def enabled(self) -> bool:
        return True

    async def put(self, object_name: str, data: bytes, content_type: str) -> None:
        def _upload() -> None:
            blob = self._bucket.blob(object_name)
            blob.upload_from_string(data, content_type=content_type)

        await asyncio.to_thread(_upload)
        logger.info("Đã lưu %s/%s (%d bytes)", self._name, object_name, len(data))

    async def get(self, object_name: str) -> bytes:
        def _download() -> bytes:
            return self._bucket.blob(object_name).download_as_bytes()

        return await asyncio.to_thread(_download)


_store: DocumentStore | None = None


def get_document_store() -> DocumentStore:
    """Một instance dùng chung — client GCS giữ connection pool, đừng tạo mỗi request."""
    global _store
    if _store is None:
        bucket = settings.submissions_bucket.strip()
        if not bucket:
            logger.warning("Chưa cấu hình GOVI_SUBMISSIONS_BUCKET — giấy tờ sẽ KHÔNG được lưu.")
            _store = NullDocumentStore()
        else:
            _store = GcsDocumentStore(bucket)
    return _store


def reset_document_store(store: DocumentStore | None = None) -> None:
    """Cho test thay kho giả. Không dùng trong code chạy thật."""
    global _store
    _store = store
