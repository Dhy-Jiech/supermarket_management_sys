-- CreateEnum
CREATE TYPE "VaiTroTinNhanChatbot" AS ENUM ('NGUOI_DUNG', 'TRO_LY');

-- CreateTable
CREATE TABLE "phien_tro_chuyen" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "tai_khoan_id" UUID NOT NULL,
    "tieu_de" VARCHAR(200) NOT NULL DEFAULT 'Cuộc trò chuyện mới',
    "da_xoa_luc" TIMESTAMPTZ,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phien_tro_chuyen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tin_nhan_tro_chuyen" (
    "id" UUID NOT NULL,
    "phien_id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "vai_tro" "VaiTroTinNhanChatbot" NOT NULL,
    "noi_dung" TEXT NOT NULL,
    "nguon_xu_ly" VARCHAR(50),
    "du_lieu_kem" JSONB,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "tin_nhan_tro_chuyen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "phien_tro_chuyen_chi_nhanh_id_tai_khoan_id_da_xoa_luc_cap_n_idx" ON "phien_tro_chuyen"("chi_nhanh_id", "tai_khoan_id", "da_xoa_luc", "cap_nhat_luc");

-- CreateIndex
CREATE INDEX "tin_nhan_tro_chuyen_phien_id_tao_luc_idx" ON "tin_nhan_tro_chuyen"("phien_id", "tao_luc");

-- AddForeignKey
ALTER TABLE "phien_tro_chuyen" ADD CONSTRAINT "phien_tro_chuyen_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phien_tro_chuyen" ADD CONSTRAINT "phien_tro_chuyen_tai_khoan_id_fkey" FOREIGN KEY ("tai_khoan_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tin_nhan_tro_chuyen" ADD CONSTRAINT "tin_nhan_tro_chuyen_phien_id_fkey" FOREIGN KEY ("phien_id") REFERENCES "phien_tro_chuyen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

