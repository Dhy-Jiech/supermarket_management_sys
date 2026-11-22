-- Thêm cột da_xoa_vinh_vien_luc cho các bảng có Thùng rác và bảng don_vi_quy_doi
ALTER TABLE "nhom_hang" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "hang_hoa" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "don_vi_quy_doi" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "khuyen_mai" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "nha_cung_cap" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "khach_hang" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;
ALTER TABLE "muc_voucher" ADD COLUMN IF NOT EXISTS "da_xoa_vinh_vien_luc" TIMESTAMPTZ;

-- Xóa các unique index toàn bảng cũ
DROP INDEX IF EXISTS "nhom_hang_ma_nhom_key";
DROP INDEX IF EXISTS "hang_hoa_ma_hang_key";
DROP INDEX IF EXISTS "don_vi_quy_doi_ma_vach_key";
DROP INDEX IF EXISTS "khuyen_mai_ma_km_key";
DROP INDEX IF EXISTS "nha_cung_cap_ma_ncc_key";
DROP INDEX IF EXISTS "khach_hang_ma_kh_key";
DROP INDEX IF EXISTS "khach_hang_chi_nhanh_id_so_dien_thoai_key";
DROP INDEX IF EXISTS "muc_voucher_ma_muc_key";

-- Tạo index thường phục vụ truy vấn
CREATE INDEX IF NOT EXISTS "nhom_hang_ma_nhom_idx" ON "nhom_hang"("ma_nhom");
CREATE INDEX IF NOT EXISTS "hang_hoa_ma_hang_idx" ON "hang_hoa"("ma_hang");
CREATE INDEX IF NOT EXISTS "don_vi_quy_doi_ma_vach_idx" ON "don_vi_quy_doi"("ma_vach");
CREATE INDEX IF NOT EXISTS "khuyen_mai_ma_km_idx" ON "khuyen_mai"("ma_km");
CREATE INDEX IF NOT EXISTS "nha_cung_cap_ma_ncc_idx" ON "nha_cung_cap"("ma_ncc");
CREATE INDEX IF NOT EXISTS "khach_hang_ma_kh_idx" ON "khach_hang"("ma_kh");
CREATE INDEX IF NOT EXISTS "khach_hang_chi_nhanh_id_so_dien_thoai_idx" ON "khach_hang"("chi_nhanh_id", "so_dien_thoai");
CREATE INDEX IF NOT EXISTS "muc_voucher_ma_muc_idx" ON "muc_voucher"("ma_muc");

-- Tạo Partial Unique Index: chỉ ràng buộc duy nhất với các bản ghi chưa bị xóa vĩnh viễn
CREATE UNIQUE INDEX IF NOT EXISTS "nhom_hang_ma_nhom_active_uidx"
  ON "nhom_hang"("ma_nhom") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "hang_hoa_ma_hang_active_uidx"
  ON "hang_hoa"("ma_hang") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "don_vi_quy_doi_ma_vach_active_uidx"
  ON "don_vi_quy_doi"("ma_vach") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "khuyen_mai_ma_km_active_uidx"
  ON "khuyen_mai"("ma_km") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "nha_cung_cap_ma_ncc_active_uidx"
  ON "nha_cung_cap"("ma_ncc") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "khach_hang_ma_kh_active_uidx"
  ON "khach_hang"("ma_kh") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "khach_hang_chi_nhanh_sdt_active_uidx"
  ON "khach_hang"("chi_nhanh_id", "so_dien_thoai") WHERE "da_xoa_vinh_vien_luc" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "muc_voucher_ma_muc_active_uidx"
  ON "muc_voucher"("ma_muc") WHERE "da_xoa_vinh_vien_luc" IS NULL;

