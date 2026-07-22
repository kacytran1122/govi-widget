"""Danh mục thủ tục đã cấu hình biểu mẫu — trang `/thu-tuc` của portal gọi.

ĐÃ CÓ AUTH: cả nhóm nằm sau `require_admin` khai ngay ở dòng `APIRouter(...)`,
cùng khuôn với `/policies` và `/admin/form-health`. Đây là số liệu vận hành nội
bộ (độ phủ sản phẩm), không phải đường của extension — nên nó đóng, khác với
`/insights` và `/radar/signals` cố ý để mở.

Router KHÔNG chứa logic: chỉ nhận tham số, gọi service, trả về.
"""

from fastapi import APIRouter, Depends

from app.api.deps import require_admin
from app.schemas.procedure import ProcedureCatalog
from app.services.procedure_catalog_service import list_catalog

router = APIRouter(
    prefix="/admin/procedures",
    tags=["procedures"],
    dependencies=[Depends(require_admin)],
)


@router.get("", response_model=ProcedureCatalog)
async def list_procedures() -> ProcedureCatalog:
    """Danh mục thủ tục Govi đã cấu hình biểu mẫu kê khai.

    Không phân trang, không tham số lọc: 135 mục đọc từ file trong RAM, gửi trọn
    một lần rồi để portal lọc tại chỗ. Thêm offset/limit/`q` khi danh mục lớn tới
    mức đó thành vấn đề thật.
    """
    return list_catalog()
