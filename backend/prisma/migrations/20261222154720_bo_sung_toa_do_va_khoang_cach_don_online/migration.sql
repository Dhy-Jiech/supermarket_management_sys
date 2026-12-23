-- DropForeignKey
ALTER TABLE "hoa_don" DROP CONSTRAINT "hoa_don_ca_id_fkey";

-- DropForeignKey
ALTER TABLE "phieu_kiem_ke" DROP CONSTRAINT "phieu_kiem_ke_ke_hoach_id_fkey";

-- AlterTable
ALTER TABLE "chi_tiet_don_hang_online" ALTER COLUMN "cap_nhat_luc" DROP DEFAULT;

-- AlterTable
ALTER TABLE "don_hang_online" ADD COLUMN     "khoang_cach_km" DECIMAL(8,2),
ADD COLUMN     "kinh_do_giao" DECIMAL(10,7),
ADD COLUMN     "vi_do_giao" DECIMAL(10,7),
ALTER COLUMN "cap_nhat_luc" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "phieu_kiem_ke" ADD CONSTRAINT "phieu_kiem_ke_ke_hoach_id_fkey" FOREIGN KEY ("ke_hoach_id") REFERENCES "ke_hoach_kiem_ke"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_ca_id_fkey" FOREIGN KEY ("ca_id") REFERENCES "ca_lam_viec"("id") ON DELETE SET NULL ON UPDATE CASCADE;
