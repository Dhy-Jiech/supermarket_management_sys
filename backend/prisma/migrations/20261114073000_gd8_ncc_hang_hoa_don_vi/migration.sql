-- CreateTable: Lưu giá nhập của Nhà cung cấp theo từng Đơn vị tính (UOM) của Mặt hàng
CREATE TABLE "ncc_hang_hoa_don_vi" (
    "nha_cung_cap_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "don_vi_id" UUID NOT NULL,
    "gia_nhap" BIGINT NOT NULL DEFAULT 0,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ncc_hang_hoa_don_vi_pkey" PRIMARY KEY ("nha_cung_cap_id","hang_hoa_id","don_vi_id")
);

-- CreateIndex
CREATE INDEX "idx_ncc_hh_dv_ncc_hh" ON "ncc_hang_hoa_don_vi"("nha_cung_cap_id", "hang_hoa_id");

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa_don_vi" ADD CONSTRAINT "ncc_hang_hoa_don_vi_nha_cung_cap_id_fkey" FOREIGN KEY ("nha_cung_cap_id") REFERENCES "nha_cung_cap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa_don_vi" ADD CONSTRAINT "ncc_hang_hoa_don_vi_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa_don_vi" ADD CONSTRAINT "ncc_hang_hoa_don_vi_don_vi_id_fkey" FOREIGN KEY ("don_vi_id") REFERENCES "don_vi_quy_doi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa_don_vi" ADD CONSTRAINT "ncc_hang_hoa_don_vi_nha_cung_cap_id_hang_hoa_id_fkey" FOREIGN KEY ("nha_cung_cap_id", "hang_hoa_id") REFERENCES "ncc_hang_hoa"("nha_cung_cap_id", "hang_hoa_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Đồng bộ dữ liệu sẵn có từ ncc_hang_hoa sang đơn vị cơ sở (la_co_so = true)
INSERT INTO "ncc_hang_hoa_don_vi" ("nha_cung_cap_id", "hang_hoa_id", "don_vi_id", "gia_nhap", "cap_nhat_luc")
SELECT nhh."nha_cung_cap_id", nhh."hang_hoa_id", dv."id", nhh."don_gia_ncc", nhh."cap_nhat_luc"
FROM "ncc_hang_hoa" nhh
JOIN "don_vi_quy_doi" dv ON dv."hang_hoa_id" = nhh."hang_hoa_id" AND dv."la_co_so" = true
ON CONFLICT ("nha_cung_cap_id", "hang_hoa_id", "don_vi_id") DO NOTHING;

