-- CreateEnum
CREATE TYPE "TrangThaiXuLyChenhLech" AS ENUM ('KHONG_CHENH_LECH', 'CHUA_XU_LY', 'DA_TIM_DU', 'DA_XAC_NHAN_CHENH_LECH');

-- DropIndex
DROP INDEX "idx_ca_lam_viec_da_xoa_luc";

-- AlterTable
ALTER TABLE "ca_lam_viec" ADD COLUMN     "ghi_chu_xu_ly_chenh_lech" TEXT,
ADD COLUMN     "ly_do_chenh_lech" TEXT,
ADD COLUMN     "nguoi_xac_nhan_id" UUID,
ADD COLUMN     "thoi_gian_xac_nhan" TIMESTAMPTZ,
ADD COLUMN     "trang_thai_xu_ly_chenh_lech" "TrangThaiXuLyChenhLech" NOT NULL DEFAULT 'KHONG_CHENH_LECH';

-- AlterTable
ALTER TABLE "chuyen_khoan_qr" ADD COLUMN     "du_lieu_hoa_don" JSONB,
ADD COLUMN     "hoa_don_id" UUID;
