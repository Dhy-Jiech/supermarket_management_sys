-- AlterTable
ALTER TABLE "khuyen_mai" ADD COLUMN     "nhom_hang_id" UUID;

-- AddForeignKey
ALTER TABLE "khuyen_mai" ADD CONSTRAINT "khuyen_mai_nhom_hang_id_fkey" FOREIGN KEY ("nhom_hang_id") REFERENCES "nhom_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;
