-- GD18: Hạn sử dụng điểm tích lũy khách hàng (mặc định 6 tháng, quá hạn không dùng tự reset về 0)

-- 1. Thêm loại biến động điểm HET_HAN_RESET
ALTER TYPE "LoaiBienDongDiem" ADD VALUE IF NOT EXISTS 'HET_HAN_RESET';

-- 2. Thêm cột ngay_su_dung_diem_cuoi và han_su_dung_diem trên bảng khach_hang
ALTER TABLE "khach_hang"
  ADD COLUMN IF NOT EXISTS "ngay_su_dung_diem_cuoi" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "han_su_dung_diem" TIMESTAMPTZ;

-- Khởi tạo hạn 6 tháng kể từ hiện tại cho các khách cũ đang có điểm > 0
UPDATE "khach_hang"
SET "han_su_dung_diem" = NOW() + INTERVAL '6 months'
WHERE "diem_hien_co" > 0
  AND "han_su_dung_diem" IS NULL;

-- 3. Nạp cấu hình diem.han_dung_thang = 6 cho toàn bộ chi nhánh hiện có
INSERT INTO "cau_hinh" ("id", "chi_nhanh_id", "nhom", "ten_tham_so", "gia_tri", "kieu", "mo_ta", "tao_luc", "cap_nhat_luc", "tao_boi", "phien_ban")
SELECT
  gen_random_uuid(),
  cn."id",
  'DIEM',
  'diem.han_dung_thang',
  '6',
  'NUMBER',
  'Thời hạn sử dụng điểm tích lũy (tháng, mặc định 6 tháng; quá hạn không tiêu điểm sẽ tự reset về 0)',
  NOW(),
  NOW(),
  'MIGRATION_GD18',
  1
FROM "chi_nhanh" cn
ON CONFLICT ("chi_nhanh_id", "ten_tham_so") DO NOTHING;

