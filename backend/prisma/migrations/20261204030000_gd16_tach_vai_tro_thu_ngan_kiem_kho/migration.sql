-- GD16: Tách vai trò NHAN_VIEN thành THU_NGAN (Thu ngân) và KIEM_KHO (Kiểm kho)
-- An toàn cho cả CSDL đang vận hành lẫn CSDL mới hoàn toàn (idempotent).

-- 1. Bổ sung 3 mã quyền chuyên biệt để tách chặt POS bán hàng, xem kho FEFO và duyệt/hoàn thành đơn Online
INSERT INTO "quyen" ("ma", "mo_ta", "tao_luc") VALUES
  ('ban_hang.ban', 'Mở/kết ca, tạo hóa đơn bán hàng, thanh toán QR và in lại hóa đơn tại POS', NOW()),
  ('kho.xem', 'Xem tồn kho, danh sách lô hàng FEFO và cảnh báo cận date (ẩn giá nhập/giá vốn)', NOW()),
  ('don_online.hoan_thanh', 'Hoàn thành xuất hóa đơn, xác nhận thanh toán tay và hủy đơn hàng Online', NOW())
ON CONFLICT ("ma") DO UPDATE SET "mo_ta" = EXCLUDED."mo_ta";

-- 2. Đảm bảo 3 vai trò chuẩn: QUAN_LY, THU_NGAN, KIEM_KHO
INSERT INTO "vai_tro" ("id", "ma", "ten", "tao_luc", "cap_nhat_luc") VALUES
  (gen_random_uuid(), 'QUAN_LY', 'Quản lý / Chủ cửa hàng', NOW(), NOW()),
  (gen_random_uuid(), 'THU_NGAN', 'Thu ngân', NOW(), NOW()),
  (gen_random_uuid(), 'KIEM_KHO', 'Kiểm kho', NOW(), NOW())
ON CONFLICT ("ma") DO UPDATE SET
  "ten" = EXCLUDED."ten",
  "cap_nhat_luc" = NOW();

-- 3. Chuyển đổi tài khoản cũ đang gán vai trò NHAN_VIEN:
--    - Tài khoản kho (kho01, kho02 hoặc họ tên chứa 'Kho') -> KIEM_KHO
--    - Các tài khoản nhân viên còn lại (thungan01, thungan02, Nguyễn Thị Lan...) -> THU_NGAN
UPDATE "tai_khoan" tk
SET "vai_tro_id" = (SELECT "id" FROM "vai_tro" WHERE "ma" = 'KIEM_KHO' LIMIT 1),
    "cap_nhat_luc" = NOW()
WHERE tk."vai_tro_id" IN (SELECT "id" FROM "vai_tro" WHERE "ma" = 'NHAN_VIEN')
  AND (
    LOWER(tk."ten_dang_nhap") LIKE 'kho%'
    OR LOWER(tk."ten_dang_nhap") LIKE 'kiemkho%'
    OR tk."ho_ten" ILIKE '%kho%'
  );

UPDATE "tai_khoan" tk
SET "vai_tro_id" = (SELECT "id" FROM "vai_tro" WHERE "ma" = 'THU_NGAN' LIMIT 1),
    "cap_nhat_luc" = NOW()
WHERE tk."vai_tro_id" IN (SELECT "id" FROM "vai_tro" WHERE "ma" = 'NHAN_VIEN');

-- 4. Xóa vai trò chung NHAN_VIEN (khi không còn tài khoản nào tham chiếu)
DELETE FROM "vai_tro"
WHERE "ma" = 'NHAN_VIEN'
  AND NOT EXISTS (
    SELECT 1 FROM "tai_khoan" tk WHERE tk."vai_tro_id" = "vai_tro"."id"
  );

-- 5. Gán toàn bộ quyền hiện có cho QUAN_LY
INSERT INTO "vai_tro_quyen" ("vai_tro_id", "quyen_ma")
SELECT vt."id", q."ma"
FROM "vai_tro" vt
CROSS JOIN "quyen" q
WHERE vt."ma" = 'QUAN_LY'
ON CONFLICT ("vai_tro_id", "quyen_ma") DO NOTHING;

-- 6. Thiết lập chính xác quyền cho THU_NGAN (chỉ POS bán hàng, tích điểm, giảm tay trong hạn mức)
DELETE FROM "vai_tro_quyen"
WHERE "vai_tro_id" IN (SELECT "id" FROM "vai_tro" WHERE "ma" = 'THU_NGAN');

INSERT INTO "vai_tro_quyen" ("vai_tro_id", "quyen_ma")
SELECT vt."id", q."ma"
FROM "vai_tro" vt
JOIN "quyen" q ON q."ma" IN ('ban_hang.ban', 'ban_hang.tich_diem', 'gia.giam_tay')
WHERE vt."ma" = 'THU_NGAN'
ON CONFLICT ("vai_tro_id", "quyen_ma") DO NOTHING;

-- 7. Thiết lập chính xác quyền cho KIEM_KHO (kiểm kê, xem kho FEFO, nhận hàng ẩn giá, soạn đơn Online)
DELETE FROM "vai_tro_quyen"
WHERE "vai_tro_id" IN (SELECT "id" FROM "vai_tro" WHERE "ma" = 'KIEM_KHO');

INSERT INTO "vai_tro_quyen" ("vai_tro_id", "quyen_ma")
SELECT vt."id", q."ma"
FROM "vai_tro" vt
JOIN "quyen" q ON q."ma" IN ('kiem_ke.thuc_hien', 'kho.xem', 'nhan_hang.ghi', 'don_online.xu_ly')
WHERE vt."ma" = 'KIEM_KHO'
ON CONFLICT ("vai_tro_id", "quyen_ma") DO NOTHING;

