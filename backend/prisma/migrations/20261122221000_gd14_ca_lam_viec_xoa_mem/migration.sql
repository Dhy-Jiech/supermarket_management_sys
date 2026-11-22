-- Migration: Thêm cột da_xoa_luc (xóa mềm) cho bảng ca_lam_viec
ALTER TABLE "ca_lam_viec"
ADD COLUMN IF NOT EXISTS "da_xoa_luc" TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS "idx_ca_lam_viec_da_xoa_luc"
ON "ca_lam_viec" ("chi_nhanh_id", "da_xoa_luc");

