-- 1. Bổ sung giá trị mới vào enum LoaiCanhBao và tạo các enum cho Kênh Bán Hàng Online
ALTER TYPE "LoaiCanhBao" ADD VALUE IF NOT EXISTS 'DON_ONLINE_MOI';

CREATE TYPE "KenhBanHang" AS ENUM ('POS', 'ONLINE');
CREATE TYPE "HinhThucNhanHangOnline" AS ENUM ('GIAO_TAN_NOI', 'NHAN_TAI_QUAY');
CREATE TYPE "PhuongThucThanhToanOnline" AS ENUM ('COD', 'SEPAY_QR');
CREATE TYPE "TrangThaiDonHangOnline" AS ENUM ('CHO_XAC_NHAN', 'DANG_CHUAN_BI', 'DANG_GIAO', 'HOAN_THANH', 'DA_HUY');
CREATE TYPE "TrangThaiThanhToanOnline" AS ENUM ('CHUA_THANH_TOAN', 'CHO_THANH_TOAN', 'DA_THANH_TOAN', 'HOAN_TIEN');

-- 2. Mở rộng bảng hang_hoa với cờ hien_thi_online (mặc định true)
ALTER TABLE "hang_hoa"
  ADD COLUMN IF NOT EXISTS "hien_thi_online" BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Tạo bảng don_hang_online và chi_tiet_don_hang_online
CREATE TABLE "don_hang_online" (
  "id" UUID NOT NULL,
  "chi_nhanh_id" UUID NOT NULL,
  "ma_don" VARCHAR(50) NOT NULL,
  "khach_hang_id" UUID,
  "ho_ten_nguoi_nhan" VARCHAR(120) NOT NULL,
  "so_dien_thoai" VARCHAR(20) NOT NULL,
  "hinh_thuc_nhan" "HinhThucNhanHangOnline" NOT NULL DEFAULT 'GIAO_TAN_NOI',
  "dia_chi_giao" VARCHAR(500),
  "khung_gio_nhan" VARCHAR(100),
  "ghi_chu" TEXT,
  "phuong_thuc_thanh_toan" "PhuongThucThanhToanOnline" NOT NULL DEFAULT 'COD',
  "trang_thai" "TrangThaiDonHangOnline" NOT NULL DEFAULT 'CHO_XAC_NHAN',
  "trang_thai_thanh_toan" "TrangThaiThanhToanOnline" NOT NULL DEFAULT 'CHUA_THANH_TOAN',
  "tam_tinh_goc" BIGINT NOT NULL DEFAULT 0,
  "giam_gia_dong" BIGINT NOT NULL DEFAULT 0,
  "giam_gia_hoa_don" BIGINT NOT NULL DEFAULT 0,
  "tong_giam_gia" BIGINT NOT NULL DEFAULT 0,
  "phi_giao_hang" BIGINT NOT NULL DEFAULT 0,
  "tong_thanh_toan" BIGINT NOT NULL DEFAULT 0,
  "khuyen_mai_hoa_don_id" UUID,
  "ma_khuyen_mai" VARCHAR(50),
  "xac_nhan_luc" TIMESTAMPTZ,
  "giao_hang_luc" TIMESTAMPTZ,
  "hoan_thanh_luc" TIMESTAMPTZ,
  "huy_luc" TIMESTAMPTZ,
  "ly_do_huy" TEXT,
  "nguoi_xu_ly_id" UUID,
  "nguoi_huy_id" UUID,
  "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cap_nhat_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "tao_boi" VARCHAR(100),
  "phien_ban" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "don_hang_online_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "don_hang_online_ma_don_key" ON "don_hang_online"("ma_don");
CREATE INDEX "don_hang_online_chi_nhanh_id_trang_thai_tao_luc_idx" ON "don_hang_online"("chi_nhanh_id", "trang_thai", "tao_luc");
CREATE INDEX "don_hang_online_so_dien_thoai_idx" ON "don_hang_online"("so_dien_thoai");

CREATE TABLE "chi_tiet_don_hang_online" (
  "id" UUID NOT NULL,
  "chi_nhanh_id" UUID NOT NULL,
  "don_hang_online_id" UUID NOT NULL,
  "hang_hoa_id" UUID NOT NULL,
  "don_vi_id" UUID NOT NULL,
  "ten_hang_snapshot" VARCHAR(255) NOT NULL,
  "ten_don_vi_snapshot" VARCHAR(50) NOT NULL,
  "so_luong" DECIMAL(12, 3) NOT NULL,
  "he_so_quy_doi" DECIMAL(12, 3) NOT NULL DEFAULT 1,
  "so_luong_quy_doi" DECIMAL(12, 3) NOT NULL,
  "don_gia_goc" BIGINT NOT NULL DEFAULT 0,
  "tien_giam_dong" BIGINT NOT NULL DEFAULT 0,
  "thanh_tien" BIGINT NOT NULL DEFAULT 0,
  "khuyen_mai_id" UUID,
  "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cap_nhat_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "tao_boi" VARCHAR(100),
  "phien_ban" INTEGER NOT NULL DEFAULT 1,

  CONSTRAINT "chi_tiet_don_hang_online_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "chi_tiet_don_hang_online_don_hang_online_id_idx" ON "chi_tiet_don_hang_online"("don_hang_online_id");
CREATE INDEX "chi_tiet_don_hang_online_hang_hoa_id_idx" ON "chi_tiet_don_hang_online"("hang_hoa_id");

-- 4. Mở rộng bảng hoa_don (cho phép ca_id NULL cho kênh ONLINE, thêm kenh_ban, phi_giao_hang, don_hang_online_id)
ALTER TABLE "hoa_don"
  ALTER COLUMN "ca_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "kenh_ban" "KenhBanHang" NOT NULL DEFAULT 'POS',
  ADD COLUMN IF NOT EXISTS "phi_giao_hang" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "don_hang_online_id" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "hoa_don_don_hang_online_id_key" ON "hoa_don"("don_hang_online_id");

-- 5. Mở rộng bảng chuyen_khoan_qr thêm don_hang_online_id
ALTER TABLE "chuyen_khoan_qr"
  ADD COLUMN IF NOT EXISTS "don_hang_online_id" UUID;

-- 6. Ràng buộc khóa ngoại (Foreign Keys)
ALTER TABLE "don_hang_online"
  ADD CONSTRAINT "don_hang_online_chi_nhanh_id_fkey"
    FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "don_hang_online_khach_hang_id_fkey"
    FOREIGN KEY ("khach_hang_id") REFERENCES "khach_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "don_hang_online_khuyen_mai_hoa_don_id_fkey"
    FOREIGN KEY ("khuyen_mai_hoa_don_id") REFERENCES "khuyen_mai"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "don_hang_online_nguoi_xu_ly_id_fkey"
    FOREIGN KEY ("nguoi_xu_ly_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "don_hang_online_nguoi_huy_id_fkey"
    FOREIGN KEY ("nguoi_huy_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "chi_tiet_don_hang_online"
  ADD CONSTRAINT "chi_tiet_don_hang_online_chi_nhanh_id_fkey"
    FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "chi_tiet_don_hang_online_don_hang_online_id_fkey"
    FOREIGN KEY ("don_hang_online_id") REFERENCES "don_hang_online"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "chi_tiet_don_hang_online_hang_hoa_id_fkey"
    FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "chi_tiet_don_hang_online_don_vi_id_fkey"
    FOREIGN KEY ("don_vi_id") REFERENCES "don_vi_quy_doi"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "chi_tiet_don_hang_online_khuyen_mai_id_fkey"
    FOREIGN KEY ("khuyen_mai_id") REFERENCES "khuyen_mai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "hoa_don"
  ADD CONSTRAINT "hoa_don_don_hang_online_id_fkey"
    FOREIGN KEY ("don_hang_online_id") REFERENCES "don_hang_online"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "chuyen_khoan_qr"
  ADD CONSTRAINT "chuyen_khoan_qr_don_hang_online_id_fkey"
    FOREIGN KEY ("don_hang_online_id") REFERENCES "don_hang_online"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Nạp quyền don_online.xu_ly và cấp cho cả QUAN_LY lẫn NHAN_VIEN
INSERT INTO "quyen" ("ma", "mo_ta", "tao_luc")
VALUES (
  'don_online.xu_ly',
  'Xem và xử lý đơn hàng đặt từ Website Online',
  NOW()
)
ON CONFLICT ("ma") DO UPDATE SET "mo_ta" = EXCLUDED."mo_ta";

INSERT INTO "vai_tro_quyen" ("vai_tro_id", "quyen_ma")
SELECT vt."id", 'don_online.xu_ly'
FROM "vai_tro" vt
WHERE vt."ma" IN ('QUAN_LY', 'NHAN_VIEN')
ON CONFLICT ("vai_tro_id", "quyen_ma") DO NOTHING;

-- 8. Bổ sung tham số cấu hình cửa hàng & phí giao hàng online cho các chi nhánh hiện có (idempotent)
INSERT INTO "cau_hinh" ("id", "chi_nhanh_id", "nhom", "ten_tham_so", "gia_tri", "kieu", "mo_ta", "tao_luc", "cap_nhat_luc", "tao_boi", "phien_ban")
SELECT gen_random_uuid(), cn."id", v.nhom, v.ten_tham_so, v.gia_tri, v.kieu, v.mo_ta, NOW(), NOW(), 'MIGRATION_GD16', 1
FROM "chi_nhanh" cn
CROSS JOIN (
  VALUES
    ('CUA_HANG', 'cua_hang.ten', 'KeyMart — Siêu thị tươi sạch mỗi ngày', 'STRING', 'Tên hiển thị chính thức của cửa hàng trên Website & Hóa đơn'),
    ('CUA_HANG', 'cua_hang.dia_chi', '128 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh', 'STRING', 'Địa chỉ cửa hàng hiển thị trên Website'),
    ('CUA_HANG', 'cua_hang.hotline', '1900 8899', 'STRING', 'Số điện thoại Hotline CSKH trên Website'),
    ('CUA_HANG', 'cua_hang.email', 'hotro@keymart.vn', 'STRING', 'Email liên hệ CSKH trên Website'),
    ('CUA_HANG', 'cua_hang.gio_mo_cua', '07:00 - 22:00 (Thứ 2 - Chủ nhật)', 'STRING', 'Khung giờ hoạt động cửa hàng trên Website'),
    ('ONLINE', 'online.phi_giao_hang', '15000', 'NUMBER', 'Phí giao hàng tận nơi mặc định cho đơn online (VND)'),
    ('ONLINE', 'online.mien_phi_giao_tu', '200000', 'NUMBER', 'Mức tạm tính tối thiểu được miễn phí giao hàng tận nơi (VND)')
) AS v(nhom, ten_tham_so, gia_tri, kieu, mo_ta)
ON CONFLICT ("chi_nhanh_id", "ten_tham_so") DO NOTHING;

