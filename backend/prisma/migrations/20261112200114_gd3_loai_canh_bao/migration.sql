-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LoaiCanhBao" ADD VALUE 'GIAM_TAY';
ALTER TYPE "LoaiCanhBao" ADD VALUE 'GIAO_DICH_KHONG_KHOP';
ALTER TYPE "LoaiCanhBao" ADD VALUE 'BO_SUNG_SAU_KET_CA';
