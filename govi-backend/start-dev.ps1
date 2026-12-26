# Chạy backend Govi — giữ cửa sổ này mở để thấy log request.
# Mở trình duyệt: http://127.0.0.1:8000/docs  (KHÔNG dùng localhost:8000 trên Windows)
Set-Location $PSScriptRoot
Write-Host "Govi Backend -> http://127.0.0.1:8000/docs" -ForegroundColor Green
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
