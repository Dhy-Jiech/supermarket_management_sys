-- CreateEnum
CREATE TYPE "DonViGiamGia" AS ENUM ('PHAN_TRAM', 'SO_TIEN');

-- CreateEnum
CREATE TYPE "LoaiDieuKienKhuyenMai" AS ENUM ('TAT_CA', 'DON_TOI_THIEU');

-- AlterTable
ALTER TABLE "khuyen_mai"
  ADD COLUMN "don_vi_giam" "DonViGiamGia" NOT NULL DEFAULT 'SO_TIEN',
  ADD COLUMN "loai_dieu_kien" "LoaiDieuKienKhuyenMai" NOT NULL DEFAULT 'TAT_CA',
  ADD COLUMN "gia_tri_don_toi_thieu" BIGINT NOT NULL DEFAULT 0;

-- Backfill đơn vị giảm cho các khuyến mãi cũ loại GIAM_PHAN_TRAM
UPDATE "khuyen_mai"
SET "don_vi_giam" = 'PHAN_TRAM'
WHERE "loai" = 'GIAM_PHAN_TRAM';

