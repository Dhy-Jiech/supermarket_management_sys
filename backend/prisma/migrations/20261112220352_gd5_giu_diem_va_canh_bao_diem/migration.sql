-- AlterEnum
ALTER TYPE "LoaiCanhBao" ADD VALUE 'LECH_DIEM';

-- DropForeignKey
ALTER TABLE "giu_diem" DROP CONSTRAINT "giu_diem_hoa_don_id_fkey";

-- CreateIndex
CREATE INDEX "giu_diem_hoa_don_id_idx" ON "giu_diem"("hoa_don_id");
