-- GD17: Kiểm kê giao ca tự động theo mốc kết ca & tính tồn lý thuyết tại thời điểm T từ Thẻ kho (bien_dong_ton)

-- 1. Bổ sung trạng thái CHO_KIEM_DEM và DANG_KIEM_DEM cho TrangThaiPhieu
ALTER TYPE "TrangThaiPhieu" ADD VALUE IF NOT EXISTS 'CHO_KIEM_DEM';
ALTER TYPE "TrangThaiPhieu" ADD VALUE IF NOT EXISTS 'DANG_KIEM_DEM';

-- 2. Phân biệt mốc kết ca chuẩn (moc_ket_ca) và thời điểm thu ngân bấm kết ca (thoi_gian_bam_ket_ca)
ALTER TABLE "ca_lam_viec"
  ADD COLUMN IF NOT EXISTS "moc_ket_ca" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "thoi_gian_bam_ket_ca" TIMESTAMPTZ;

UPDATE "ca_lam_viec"
SET "moc_ket_ca" = "thoi_gian_ket",
    "thoi_gian_bam_ket_ca" = "thoi_gian_ket"
WHERE "thoi_gian_ket" IS NOT NULL
  AND "moc_ket_ca" IS NULL;

-- 3. Nâng cấp phieu_kiem_ke hỗ trợ Lệnh kiểm kê giao ca (không bắt buộc ke_hoach_id)
ALTER TABLE "phieu_kiem_ke"
  ALTER COLUMN "ke_hoach_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "loai_phieu" VARCHAR(30) NOT NULL DEFAULT 'DOT_XUAT',
  ADD COLUMN IF NOT EXISTS "ca_lam_viec_id" UUID,
  ADD COLUMN IF NOT EXISTS "moc_ket_ca" TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'phieu_kiem_ke_ca_lam_viec_id_fkey'
  ) THEN
    ALTER TABLE "phieu_kiem_ke"
      ADD CONSTRAINT "phieu_kiem_ke_ca_lam_viec_id_fkey"
      FOREIGN KEY ("ca_lam_viec_id") REFERENCES "ca_lam_viec"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "phieu_kiem_ke_ca_lam_viec_id_idx"
  ON "phieu_kiem_ke"("ca_lam_viec_id");

-- 4. Nâng cấp chi_tiet_kiem_ke: lưu so_luong_ban_trong_ca & cho phép thoi_gian_dem NULL khi chưa đếm
ALTER TABLE "chi_tiet_kiem_ke"
  ADD COLUMN IF NOT EXISTS "so_luong_ban_trong_ca" DECIMAL(12, 3) NOT NULL DEFAULT 0,
  ALTER COLUMN "thoi_gian_dem" DROP NOT NULL,
  ALTER COLUMN "thoi_gian_dem" DROP DEFAULT;

