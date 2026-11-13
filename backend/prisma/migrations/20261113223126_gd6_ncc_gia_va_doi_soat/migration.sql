-- AlterTable
ALTER TABLE "don_dat_hang" ADD COLUMN     "cho_phep_nhan_bo_sung" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ncc_hang_hoa" ADD COLUMN     "cap_nhat_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "don_gia_ncc" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "phieu_nhan_hang" ADD COLUMN     "da_doi_soat" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "doi_soat_luc" TIMESTAMPTZ;
