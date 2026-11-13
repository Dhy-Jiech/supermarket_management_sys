-- AlterTable
ALTER TABLE "hang_hoa" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "khach_hang" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "khuyen_mai" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "muc_voucher" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "nha_cung_cap" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "nhom_hang" ADD COLUMN     "da_xoa_luc" TIMESTAMPTZ;
