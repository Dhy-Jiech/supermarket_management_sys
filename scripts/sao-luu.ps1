# ==============================================================================
# scripts/sao-luu.ps1 — Script Sao Lưu Tự Động CSDL & Thư Mục Ảnh (SRS Mục 10.4)
# Lịch chạy đề xuất: 02:00 mỗi ngày (Windows Task Scheduler / pg-boss job sao-luu)
# Quy tắc giữ bản sao lưu: 14 bản ngày, 8 bản tuần (Chủ nhật), 6 bản tháng (ngày 01)
# Bắt buộc sao chép ra ổ ngoài / dịch vụ lưu trữ ngoài máy chủ ($ThuMucNgoaiMayChu)
# ==============================================================================

param(
    [string]$DbHost = "127.0.0.1",
    [string]$DbPort = "5432",
    [string]$DbUser = "postgres",
    [string]$DbName = "sieuthi_mini",
    [string]$ThuMucTam = "C:\SaoLuuTam\sieuthi_mini",
    [string]$ThuMucNgoaiMayChu = "E:\SaoLuuNgoaiMayChu\sieuthi_mini",
    [string]$ThuMucAnh = "D:\DuLieuSieuThi\anh"
)

$ErrorActionPreference = "Stop"
$TimeStamp = Get-Date -Format "yyyyMMdd_HHmmss"
$NgayTrongTuan = (Get-Date).DayOfWeek
$NgayTrongThang = (Get-Date).Day

New-Item -ItemType Directory -Force -Path "$ThuMucTam" | Out-Null
New-Item -ItemType Directory -Force -Path "$ThuMucNgoaiMayChu\ngay" | Out-Null
New-Item -ItemType Directory -Force -Path "$ThuMucNgoaiMayChu\tuan" | Out-Null
New-Item -ItemType Directory -Force -Path "$ThuMucNgoaiMayChu\thang" | Out-Null
New-Item -ItemType Directory -Force -Path "$ThuMucNgoaiMayChu\anh" | Out-Null

$TenTepDump = "sieuthi_mini_$TimeStamp.dump"
$DuongDanTam = Join-Path $ThuMucTam $TenTepDump
$DuongDanNgay = Join-Path "$ThuMucNgoaiMayChu\ngay" $TenTepDump

Write-Host "[1/4] Dang chay pg_dump -Fc cho CSDL $DbName..."
pg_dump -h $DbHost -p $DbPort -U $DbUser -Fc -f "$DuongDanTam" $DbName
if ($LASTEXITCODE -ne 0) {
    throw "Loi khi chay pg_dump (ma loi: $LASTEXITCODE)"
}

Write-Host "[2/4] Sao chep ban sao luu sang noi khac may chu ($DuongDanNgay)..."
Copy-Item -Path "$DuongDanTam" -Destination "$DuongDanNgay" -Force

if ($NgayTrongTuan -eq "Sunday") {
    Copy-Item -Path "$DuongDanTam" -Destination (Join-Path "$ThuMucNgoaiMayChu\tuan" $TenTepDump) -Force
}
if ($NgayTrongThang -eq 1) {
    Copy-Item -Path "$DuongDanTam" -Destination (Join-Path "$ThuMucNgoaiMayChu\thang" $TenTepDump) -Force
}

Write-Host "[3/4] Dong bo thu muc anh hang hoa/chung tu sang o ngoai..."
if (Test-Path $ThuMucAnh) {
    Copy-Item -Path "$ThuMucAnh\*" -Destination "$ThuMucNgoaiMayChu\anh" -Recurse -Force
}

Write-Host "[4/4] Don dep xoay vong: giu 14 ban ngay, 8 ban tuan, 6 ban thang..."
Get-ChildItem "$ThuMucNgoaiMayChu\ngay\*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 14 | Remove-Item -Force
Get-ChildItem "$ThuMucNgoaiMayChu\tuan\*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 8 | Remove-Item -Force
Get-ChildItem "$ThuMucNgoaiMayChu\thang\*.dump" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 6 | Remove-Item -Force
Remove-Item -Path "$DuongDanTam" -Force -ErrorAction SilentlyContinue

Write-Host "Hoan tat sao luu thanh cong tai: $DuongDanNgay"

