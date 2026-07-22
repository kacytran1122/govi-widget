"""Cấu hình tập trung, đọc từ biến môi trường / file .env (12-factor).

Mọi thứ có thể đổi theo môi trường (DB, CORS, khoá AI) đều nằm ở đây — code
nghiệp vụ chỉ import `settings`, không đọc os.environ rải rác.
"""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_name: str = "Govi Backend"
    environment: str = "development"  # development | test | production
    debug: bool = True
    log_level: str = "INFO"  # DEBUG | INFO | WARNING | ERROR
    api_prefix: str = "/api/v1"

    # Database (async driver bắt buộc: postgresql+asyncpg://...)
    database_url: str = "postgresql+asyncpg://govi:govi@localhost:5432/govi"

    # CORS — extension gọi từ cổng DVC.
    #
    # KHÔNG để "*" nữa: từ khi có đăng nhập, "*" buộc allow_credentials=False và
    # quan trọng hơn là cho phép mọi trang web trên đời gọi API này bằng trình duyệt
    # của người dùng. Danh sách dưới là ĐÚNG những origin thật sự cần:
    #   - hai cổng dịch vụ công: content script chạy trong ngữ cảnh trang.
    #   - localhost:3000: portal lúc dev.
    # Extension gọi qua background service worker thì KHÔNG cần có mặt ở đây —
    # `host_permissions` trong manifest đã cho nó đi vòng qua CORS.
    cors_origins: list[str] = [
        "https://vpcp.dichvucong.gov.vn",
        "https://dichvucong.gov.vn",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # Telemetry — chặn body ingest quá cỡ (chống lạm dụng). Xem telemetry-spec §3.4.
    telemetry_max_body_bytes: int = 32 * 1024

    # Rate limit endpoint AI / nộp hồ sơ — theo IP, cửa sổ 60 giây.
    # 0 = tắt (dev/test). Production khuyến nghị 20–30/phút/IP.
    ai_rate_limit_per_minute: int = 30

    # Circuit breaker FPT Marketplace — sau N lỗi liên tiếp, ngưng gọi T giây.
    # 0 = tắt. Extension vẫn nhận kết quả tầng thuần FE khi validate trả warning.
    fpt_circuit_failure_threshold: int = 5
    fpt_circuit_recovery_seconds: int = 60

    # ── Giấy tờ đính kèm hồ sơ kê khai ──────────────────────────────────────
    # Bucket GCS do govi-infra/terraform/storage.tf tạo. Để TRỐNG (máy dev, CI) thì
    # hồ sơ vẫn nộp và vẫn được AI soát, chỉ không lưu file — xem app/services/storage.py.
    submissions_bucket: str = ""

    # Trần cỡ MỘT file và trần TỔNG một lần nộp. Không có hai con số này thì một
    # request multipart 500MB đủ để đánh sập backend, mà đường nộp hồ sơ lại CỐ Ý
    # để mở (extension gọi được, nên ai cũng gọi được).
    submission_max_file_bytes: int = 10 * 1024 * 1024
    submission_max_total_bytes: int = 30 * 1024 * 1024
    # Chặn hẳn thứ không phải giấy tờ. Cho phép ảnh + PDF + Word (mẫu đơn tải về
    # từ chính extension là .docx).
    submission_allowed_mimes: list[str] = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/heic",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]

    # FPT AI Marketplace — TOÀN BỘ tầng AI (https://marketplace.fptcloud.com).
    # OpenAI-compatible, nên dùng SDK `openai` trỏ base_url sang đây.
    fpt_marketplace_api_key: str = ""
    fpt_marketplace_base_url: str = "https://mkp-api.fptcloud.com"

    # VLM đọc giấy tờ (ảnh scan) + đối chiếu form. Xem model-status trên marketplace.
    fpt_vlm_model: str = "Qwen2.5-VL-7B-Instruct"

    # VLM thứ hai — so khớp/consensus với fpt_vlm_model. Để trống = tắt dual OCR.
    fpt_vlm_model_secondary: str = "gemma-3-27b-it"
    # Tuỳ chọn — nếu marketplace hỗ trợ seed thì OCR ổn định hơn giữa các lần gọi.
    fpt_vlm_seed: int | None = None

    # LLM text — PDF/Word có text layer, và job sinh gợi ý.
    # Để TRÙNG fpt_vlm_model: khoá marketplace hiện chỉ được tick quyền VLM, model
    # text riêng sẽ gọi không được. Có quyền text rồi thì đổi sang model text thật.
    fpt_text_model: str = "Qwen2.5-VL-7B-Instruct"

    # LLM suy luận có GỌI CÔNG CỤ — soát hồ sơ ngữ nghĩa và trích chính sách.
    #
    # PHẢI là model có `tools` trong `supported_parameters` (xem `GET /v1/models`):
    # cả hai service đó ép model gọi tool với schema `enum` đóng, đó chính là chốt
    # chặn không cho model bịa mã lỗi / bịa tên thuộc tính. Model không gọi được
    # tool thì chốt chặn biến mất.
    #
    # Đo bằng chính bài trích chính sách (3 điều kiện, đếm số ánh xạ đúng):
    #   gpt-oss-120b      3/3, toán tử đúng (eq/gte/in)   — $0.14/$0.61 mỗi M token
    #   GLM-5.2           3/3, toán tử đúng               — $1.40/$4.40, đắt gấp ~10
    #   gemma-4-31B-it    3/3 nhưng sai một toán tử (gt thay vì gte)
    #   DeepSeek-V4-Flash 1/3 — bỏ sót cả điều kiện dễ, ĐỪNG dùng cho việc này
    #   Qwen3.6-27B       khai có `tools` nhưng không chịu gọi
    #   Qwen2.5-VL-7B     không hỗ trợ `tools`
    # Chọn gpt-oss-120b: ngang GLM-5.2 ở bài này mà rẻ hơn hẳn. Cần chất lượng
    # cao hơn cho văn bản dài/rối thì đổi sang GLM-5.2 (ctx 1M).
    fpt_reasoning_model: str = "gpt-oss-120b"
    fpt_max_tokens: int = 2048

    # Insights — job sinh gợi ý tại chỗ. Xem docs/insight-spec.md §2.2.
    insight_lookback_days: int = 90
    # DƯỚI ngưỡng này KHÔNG sinh gì cả. Với n nhỏ mọi "insight" đều là bịa —
    # thà trống còn hơn để cán bộ duyệt một kết luận rút từ 5 phiên.
    insight_min_sessions: int = 30
    # Trần số lần gọi LLM một lượt — chặn hoá đơn bất ngờ khi dữ liệu tăng vọt.
    insight_max_per_run: int = 20
    # Tỉ lệ nín gợi ý để đo hiệu quả (holdout). Xem spec §5.
    insight_holdout_rate: float = 0.10
    # Ngưỡng ĐỦ MẪU để dám hiện con số hiệu quả cho cán bộ. Hai ngưỡng lệch nhau
    # vì holdout chỉ 10%: nhóm đối chứng lớn chậm hơn nhóm thấy callout ~9 lần,
    # đòi hai bên bằng nhau thì không bao giờ đủ mẫu.
    insight_effect_min_shown: int = 100
    insight_effect_min_held: int = 20
    # Chạy đủ ngần này phiên mà lỗi KHÔNG giảm thì tự gỡ khỏi cổng (spec §5).
    # Để cao là cố ý: gỡ nhầm một gợi ý đang tốt tệ hơn để nó chạy thêm ít lâu.
    insight_effect_retire_after: int = 500

    # ── Keycloak (xác thực) ──────────────────────────────────────────────────
    # Người dùng KHÔNG bao giờ thấy giao diện Keycloak: portal tự vẽ form đăng nhập
    # → POST về /api/v1/auth/login → backend đổi user/mật khẩu lấy token bằng
    # Direct Access Grant. Cấu hình realm/client nằm ở govi-infra/terraform/keycloak.
    keycloak_server_url: str = ""  # vd https://auth.vietnamaichallenge-govi.team
    keycloak_realm: str = "govi"
    keycloak_client_id: str = "govi-portal"
    keycloak_client_secret: str = ""
    # Khoá công khai đổi rất hiếm (chỉ khi xoay khoá realm) nên cache được lâu.
    keycloak_jwks_cache_seconds: int = 600

    # ⚠️ CÔNG TẮC TẮT XÁC THỰC — CHỈ ĐỂ DEV LÚC KEYCLOAK CHƯA DỰNG XONG ⚠️
    #
    # Bật lên thì MỌI route được bảo vệ coi như có một cán bộ admin đang đăng nhập,
    # KHÔNG cần token. Nghĩa là /policies và /admin/insights mở toang ra Internet.
    #
    # Có mặt ở đây thay vì gỡ tạm mấy dòng `dependencies=[...]` là cố ý: gỡ code
    # thì lúc bật lại rất dễ sót một router, còn cái cờ này tắt là mọi chốt về
    # nguyên trạng cùng lúc. Startup log hét rất to khi nó đang bật.
    #
    # TẮT LẠI (đặt về false) NGAY SAU KHI KEYCLOAK CHẠY ĐƯỢC.
    auth_bypass: bool = False

    @field_validator("fpt_marketplace_api_key", mode="before")
    @classmethod
    def normalize_api_keys(cls, value: object) -> str:
        """Khoá rỗng / chỉ khoảng trắng = tắt tầng AI tương ứng."""
        if value is None:
            return ""
        return str(value).strip()

    @property
    def fpt_enabled(self) -> bool:
        return bool(self.fpt_marketplace_api_key)

    @property
    def dual_vlm_enabled(self) -> bool:
        secondary = (self.fpt_vlm_model_secondary or "").strip()
        primary = (self.fpt_vlm_model or "").strip()
        return bool(secondary) and secondary.lower() != primary.lower()

    @property
    def is_dev(self) -> bool:
        return self.environment == "development"

    @property
    def auth_configured(self) -> bool:
        """Thiếu cấu hình thì route được bảo vệ trả 503 chứ KHÔNG mở ra.

        Fail-closed là cố ý: một backend cấu hình lỗi mà vẫn phục vụ dữ liệu quản
        trị thì tệ hơn hẳn một backend báo hỏng.
        """
        return bool(self.keycloak_server_url and self.keycloak_client_secret)

    @property
    def keycloak_realm_url(self) -> str:
        return f"{self.keycloak_server_url.rstrip('/')}/realms/{self.keycloak_realm}"

    @property
    def keycloak_issuer(self) -> str:
        """Giá trị `iss` Keycloak ghi vào token — phải khớp TUYỆT ĐỐI."""
        return self.keycloak_realm_url

    @property
    def keycloak_token_endpoint(self) -> str:
        return f"{self.keycloak_realm_url}/protocol/openid-connect/token"

    @property
    def keycloak_logout_endpoint(self) -> str:
        return f"{self.keycloak_realm_url}/protocol/openid-connect/logout"

    @property
    def keycloak_jwks_uri(self) -> str:
        return f"{self.keycloak_realm_url}/protocol/openid-connect/certs"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


def reload_settings() -> Settings:
    """Nạp lại .env — gọi lúc startup sau khi user đổi key."""
    global settings
    get_settings.cache_clear()
    settings = get_settings()
    return settings
