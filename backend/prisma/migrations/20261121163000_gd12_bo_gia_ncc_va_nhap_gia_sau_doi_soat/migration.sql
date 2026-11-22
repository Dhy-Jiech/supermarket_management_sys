-- 1. Tạo enum trạng thái quy trình phiếu nhận hàng
CREATE TYPE "TrangThaiPhieuNhan" AS ENUM ('CHO_DOI_SOAT', 'CHO_NHAP_GIA_NCC', 'HOAN_TAT');

-- 2. Xóa bảng giá nhập cố định theo ĐVT của NCC và cột don_gia_ncc trên ncc_hang_hoa
DROP TABLE IF EXISTS "ncc_hang_hoa_don_vi";
ALTER TABLE "ncc_hang_hoa" DROP COLUMN IF EXISTS "don_gia_ncc";

-- 3. Bổ sung trạng thái quy trình & thông tin Quản lý nhập giá NCC trên phieu_nhan_hang
ALTER TABLE "phieu_nhan_hang"
  ADD COLUMN "trang_thai" "TrangThaiPhieuNhan" NOT NULL DEFAULT 'CHO_DOI_SOAT',
  ADD COLUMN "nguoi_nhap_gia_id" UUID,
  ADD COLUMN "nhap_gia_luc" TIMESTAMPTZ;

ALTER TABLE "phieu_nhan_hang"
  ADD CONSTRAINT "phieu_nhan_hang_nguoi_nhap_gia_id_fkey"
  FOREIGN KEY ("nguoi_nhap_gia_id") REFERENCES "tai_khoan"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Đồng bộ trạng thái cho dữ liệu lịch sử phiếu nhận hiện có
UPDATE "phieu_nhan_hang" p
SET "trang_thai" = CASE
  WHEN p."da_doi_soat" = TRUE AND EXISTS (
    SELECT 1 FROM "chi_tiet_phieu_nhan" c
    WHERE c."phieu_id" = p."id" AND c."gia_nhap" > 0
  ) THEN 'HOAN_TAT'::"TrangThaiPhieuNhan"
  WHEN p."da_doi_soat" = TRUE THEN 'CHO_NHAP_GIA_NCC'::"TrangThaiPhieuNhan"
  ELSE 'CHO_DOI_SOAT'::"TrangThaiPhieuNhan"
END;

-- 5. Nạp quyền riêng nhap_hang.nhap_gia và chỉ cấp cho vai trò QUAN_LY
INSERT INTO "quyen" ("ma", "mo_ta", "tao_luc")
VALUES (
  'nhap_hang.nhap_gia',
  'Nhập và cập nhật giá nhập nhà cung cấp sau đối soát phiếu nhận',
  NOW()
)
ON CONFLICT ("ma") DO UPDATE SET "mo_ta" = EXCLUDED."mo_ta";

INSERT INTO "vai_tro_quyen" ("vai_tro_id", "quyen_ma")
SELECT vt."id", 'nhap_hang.nhap_gia'
FROM "vai_tro" vt
WHERE vt."ma" = 'QUAN_LY'
ON CONFLICT ("vai_tro_id", "quyen_ma") DO NOTHING;

