# ==============================================================================
# scripts/khoi-phuc.ps1 — Script Khôi Phục & Thử Nghiệm Khôi Phục Hàng Tháng (SRS 10.4)
# Lưu ý: Trước khi chạy trên CSDL thật, bắt buộc tạo 1 bản sao lưu mới.
# ==============================================================================

param(
    [Parameter(Mandatory = $true)]
    [string]$DuongDanTepDump,
    [string]$DbHost = "127.0.0.1",
    [string]$DbPort = "5432",
    [string]$DbUser = "postgres",
    [string]$DbNameDich = "sieuthi_mini_khoiphuc_thu"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $DuongDanTepDump)) {
    throw "Khong tim thay tep sao luu: $DuongDanTepDump"
}

Write-Host "[1/2] Dam bao CSDL dich '$DbNameDich' ton tai..."
psql -h $DbHost -p $DbPort -U $DbUser -tc "SELECT 1 FROM pg_database WHERE datname = '$DbNameDich'" | Select-String -Pattern "1" -Quiet | Out-Null
if (-not $?) {
    createdb -h $DbHost -p $DbPort -U $DbUser $DbNameDich
}

Write-Host "[2/2] Dang khoi phuc du lieu bang pg_restore vao '$DbNameDich'..."
pg_restore -h $DbHost -p $DbPort -U $DbUser -d $DbNameDich --clean --if-exists "$DuongDanTepDump"
if ($LASTEXITCODE -ne 0) {
    throw "pg_restore bao loi (ma loi: $LASTEXITCODE)"
}

Write-Host "Khoi phuc thanh cong vao CSDL: $DbNameDich"

