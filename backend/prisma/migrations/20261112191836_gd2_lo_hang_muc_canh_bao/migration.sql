-- AlterEnum
ALTER TYPE "TrangThaiDonHang" ADD VALUE 'DA_HUY';

-- AlterTable
ALTER TABLE "chi_tiet_phieu_nhan" ADD COLUMN     "la_sai_hang" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "loai_loi" VARCHAR(20);

-- AlterTable
ALTER TABLE "don_dat_hang" ADD COLUMN     "ghi_chu" TEXT;

-- AlterTable
ALTER TABLE "lo_hang" ADD COLUMN     "muc_canh_bao_1" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "muc_canh_bao_2" INTEGER NOT NULL DEFAULT 30;
