-- CreateEnum
CREATE TYPE "TrangThaiDanhGia" AS ENUM ('HIEN_THI', 'DA_AN');

-- CreateTable
CREATE TABLE "danh_gia_san_pham" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "don_hang_online_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "khach_hang_id" UUID NOT NULL,
    "so_sao" INTEGER NOT NULL,
    "noi_dung" TEXT,
    "trang_thai" "TrangThaiDanhGia" NOT NULL DEFAULT 'HIEN_THI',
    "phan_hoi_cua_hang" TEXT,
    "phan_hoi_luc" TIMESTAMPTZ,
    "nguoi_phan_hoi_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "danh_gia_san_pham_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "danh_gia_san_pham_hang_hoa_id_trang_thai_tao_luc_idx" ON "danh_gia_san_pham"("hang_hoa_id", "trang_thai", "tao_luc");

-- CreateIndex
CREATE INDEX "danh_gia_san_pham_chi_nhanh_id_trang_thai_tao_luc_idx" ON "danh_gia_san_pham"("chi_nhanh_id", "trang_thai", "tao_luc");

-- CreateIndex
CREATE INDEX "danh_gia_san_pham_khach_hang_id_idx" ON "danh_gia_san_pham"("khach_hang_id");

-- CreateIndex
CREATE UNIQUE INDEX "danh_gia_san_pham_don_hang_online_id_hang_hoa_id_key" ON "danh_gia_san_pham"("don_hang_online_id", "hang_hoa_id");

-- AddForeignKey
ALTER TABLE "danh_gia_san_pham" ADD CONSTRAINT "danh_gia_san_pham_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "danh_gia_san_pham" ADD CONSTRAINT "danh_gia_san_pham_don_hang_online_id_fkey" FOREIGN KEY ("don_hang_online_id") REFERENCES "don_hang_online"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "danh_gia_san_pham" ADD CONSTRAINT "danh_gia_san_pham_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "danh_gia_san_pham" ADD CONSTRAINT "danh_gia_san_pham_khach_hang_id_fkey" FOREIGN KEY ("khach_hang_id") REFERENCES "khach_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "danh_gia_san_pham" ADD CONSTRAINT "danh_gia_san_pham_nguoi_phan_hoi_id_fkey" FOREIGN KEY ("nguoi_phan_hoi_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
