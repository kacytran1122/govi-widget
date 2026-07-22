# Upload govi-backend/.env lên GCP Secret Manager (production).
# Cần: gcloud CLI đã login + quyền secretmanager.versions.add trên project.
#
# Usage:
#   cd govi-backend
#   .\scripts\push-backend-env-secret.ps1
#   # rồi redeploy backend (push main hoặc Run workflow trên GitHub)

param(
    [string]$Project = "dailymate-499908",
    [string]$SecretName = "govi-backend-env",
    [string]$EnvFile = ".env"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$path = Join-Path $root $EnvFile

if (-not (Test-Path $path)) {
    Write-Error "Không thấy $path — copy .env.example thành .env và điền key trước."
}

$required = @("FPT_MARKETPLACE_API_KEY", "FPT_MARKETPLACE_BASE_URL", "ENVIRONMENT")
$content = Get-Content $path -Raw
foreach ($name in $required) {
    if ($content -notmatch "(?m)^$name=.+") {
        Write-Error "Thiếu $name= trong $path"
    }
}

Write-Host "Upload $path -> projects/$Project/secrets/$SecretName"
gcloud secrets versions add $SecretName `
    --project $Project `
    --data-file $path

Write-Host "Xong. Redeploy backend để container nạp secret mới:"
Write-Host "  - push lên main govi-backend, hoặc"
Write-Host "  - GitHub Actions -> Build & Deploy -> Run workflow"
