-- CreateEnum
CREATE TYPE "LoaiHang" AS ENUM ('THUONG', 'CAN_KY', 'COMBO', 'DICH_VU');

-- CreateEnum
CREATE TYPE "PhuongThucTT" AS ENUM ('TIEN_MAT', 'CHUYEN_KHOAN');

-- CreateEnum
CREATE TYPE "TrangThaiCa" AS ENUM ('DANG_MO', 'CHO_XAC_NHAN', 'DA_KET');

-- CreateEnum
CREATE TYPE "LoaiKhuyenMai" AS ENUM ('GIAM_PHAN_TRAM', 'GIAM_SO_TIEN', 'HA_GIA', 'COMBO', 'GIAM_THEO_HOA_DON');

-- CreateEnum
CREATE TYPE "HinhThucDoiTra" AS ENUM ('HOAN_TIEN', 'DOI_HANG');

-- CreateEnum
CREATE TYPE "KieuKiemKe" AS ENUM ('NHANH', 'CHI_TIET');

-- CreateEnum
CREATE TYPE "KetQuaNhanHang" AS ENUM ('DU', 'THIEU', 'LOI', 'THIEU_VA_LOI', 'SAI_HANG');

-- CreateEnum
CREATE TYPE "TrangThaiPhieu" AS ENUM ('NHAP', 'CHO_DUYET', 'DA_DUYET', 'KHONG_DUYET', 'HOAN_TAT', 'DA_HUY');

-- CreateEnum
CREATE TYPE "TrangThaiDonHang" AS ENUM ('NHAP', 'DA_GUI', 'DU', 'THIEU', 'HONG', 'LOI');

-- CreateEnum
CREATE TYPE "LoaiBienDongDiem" AS ENUM ('TICH_DIEM', 'DOI_DIEM', 'HOAN_DIEM', 'THU_HOI_DIEM', 'DIEU_CHINH');

-- CreateEnum
CREATE TYPE "TrangThaiLo" AS ENUM ('CON_HAN', 'CAN_DATE_2', 'CAN_DATE_1', 'HET_HAN');

-- CreateEnum
CREATE TYPE "TrangThaiHoaDon" AS ENUM ('DA_THANH_TOAN', 'DA_HUY');

-- CreateEnum
CREATE TYPE "TrangThaiTaiKhoan" AS ENUM ('HOAT_DONG', 'BI_KHOA');

-- CreateEnum
CREATE TYPE "TrangThaiQR" AS ENUM ('CHO_THANH_TOAN', 'XAC_NHAN_TU_DONG', 'XAC_NHAN_TAY', 'HET_HAN', 'DA_HUY');

-- CreateEnum
CREATE TYPE "LoaiCanhBao" AS ENUM ('CAN_DATE', 'TON_THAP', 'GIA_NHAP', 'HET_HAN', 'TON_AM');

-- CreateEnum
CREATE TYPE "LoaiBienDongTon" AS ENUM ('NHAP', 'BAN', 'DOI_TRA', 'DIEU_CHINH', 'HUY', 'TRA_NCC');

-- CreateEnum
CREATE TYPE "KenhGuiDon" AS ENUM ('ZALO', 'PDF');

-- CreateEnum
CREATE TYPE "LyDoTraHang" AS ENUM ('THIEU', 'LOI', 'SAI_HANG');

-- CreateEnum
CREATE TYPE "LyDoChiTietHuyHang" AS ENUM ('LOI', 'HET_HAN');

-- CreateEnum
CREATE TYPE "LoaiCongNoNCC" AS ENUM ('GHI_NO', 'GHI_GIAM');

-- CreateTable
CREATE TABLE "chi_nhanh" (
    "id" UUID NOT NULL,
    "ma" VARCHAR(50) NOT NULL,
    "ten" VARCHAR(255) NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_nhanh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vai_tro" (
    "id" UUID NOT NULL,
    "ma" VARCHAR(50) NOT NULL,
    "ten" VARCHAR(100) NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "vai_tro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quyen" (
    "ma" VARCHAR(100) NOT NULL,
    "mo_ta" VARCHAR(255) NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quyen_pkey" PRIMARY KEY ("ma")
);

-- CreateTable
CREATE TABLE "vai_tro_quyen" (
    "vai_tro_id" UUID NOT NULL,
    "quyen_ma" VARCHAR(100) NOT NULL,

    CONSTRAINT "vai_tro_quyen_pkey" PRIMARY KEY ("vai_tro_id","quyen_ma")
);

-- CreateTable
CREATE TABLE "tai_khoan" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_tk" VARCHAR(50) NOT NULL,
    "ho_ten" VARCHAR(100) NOT NULL,
    "ten_dang_nhap" VARCHAR(50) NOT NULL,
    "mat_khau_bam" VARCHAR(255) NOT NULL,
    "ma_pin_bam" VARCHAR(255),
    "vai_tro_id" UUID NOT NULL,
    "trang_thai" "TrangThaiTaiKhoan" NOT NULL DEFAULT 'HOAT_DONG',
    "so_dien_thoai" VARCHAR(20),
    "ngay_vao_lam" DATE,
    "so_lan_sai" INTEGER NOT NULL DEFAULT 0,
    "khoa_den" TIMESTAMPTZ,
    "bat_buoc_doi_mk" BOOLEAN NOT NULL DEFAULT false,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "tai_khoan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phien_lam_moi" (
    "id" UUID NOT NULL,
    "tai_khoan_id" UUID NOT NULL,
    "bam_token" VARCHAR(255) NOT NULL,
    "het_han" TIMESTAMPTZ NOT NULL,
    "thu_hoi" BOOLEAN NOT NULL DEFAULT false,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phien_lam_moi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nhat_ky_he_thong" (
    "id" BIGSERIAL NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tai_khoan_id" UUID,
    "hanh_dong" VARCHAR(100) NOT NULL,
    "doi_tuong" VARCHAR(100) NOT NULL,
    "doi_tuong_id" VARCHAR(100),
    "gia_tri_truoc" JSONB,
    "gia_tri_sau" JSONB,
    "ly_do" TEXT,
    "may_id" VARCHAR(50),

    CONSTRAINT "nhat_ky_he_thong_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lich_lam_viec" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "tai_khoan_id" UUID NOT NULL,
    "ngay" DATE NOT NULL,
    "gio_bat_dau" VARCHAR(5) NOT NULL,
    "gio_ket_thuc" VARCHAR(5) NOT NULL,
    "ghi_chu" VARCHAR(255),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "lich_lam_viec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cau_hinh" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "nhom" VARCHAR(50) NOT NULL,
    "ten_tham_so" VARCHAR(100) NOT NULL,
    "gia_tri" TEXT NOT NULL,
    "kieu" VARCHAR(20) NOT NULL,
    "mo_ta" VARCHAR(255),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "cau_hinh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ca_lam_viec" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_ca" VARCHAR(50) NOT NULL,
    "nhan_vien_id" UUID NOT NULL,
    "may_id" VARCHAR(50) NOT NULL,
    "thoi_gian_mo" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "thoi_gian_ket" TIMESTAMPTZ,
    "quy_dau_ca" BIGINT NOT NULL DEFAULT 0,
    "tien_mat_dem_duoc" BIGINT,
    "trang_thai" "TrangThaiCa" NOT NULL DEFAULT 'DANG_MO',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ca_lam_viec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dong_doi_soat" (
    "id" UUID NOT NULL,
    "ca_id" UUID NOT NULL,
    "phuong_thuc" "PhuongThucTT" NOT NULL,
    "so_tien_he_thong" BIGINT NOT NULL DEFAULT 0,
    "so_tien_thuc_te" BIGINT NOT NULL DEFAULT 0,
    "chenh_lech" BIGINT NOT NULL DEFAULT 0,
    "ly_do_giai_trinh" TEXT,
    "da_xac_nhan" BOOLEAN NOT NULL DEFAULT false,
    "nguoi_xac_nhan_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "dong_doi_soat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bien_ban_ket_ca" (
    "id" UUID NOT NULL,
    "ca_id" UUID NOT NULL,
    "ma_bb" VARCHAR(50) NOT NULL,
    "thoi_gian_lap" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tong_doanh_thu" BIGINT NOT NULL DEFAULT 0,
    "tong_chenh_lech" BIGINT NOT NULL DEFAULT 0,
    "ghi_chu" TEXT,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "bien_ban_ket_ca_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "su_kien_outbox" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ten_su_kien" VARCHAR(100) NOT NULL,
    "noi_dung" JSONB NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "da_phat_luc" TIMESTAMPTZ,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'CHO_PHAT',
    "so_lan_thu" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "su_kien_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "khoa_chong_trung" (
    "id" UUID NOT NULL,
    "khoa" VARCHAR(255) NOT NULL,
    "pham_vi" VARCHAR(100) NOT NULL,
    "ket_qua" JSONB,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "het_han" TIMESTAMPTZ,

    CONSTRAINT "khoa_chong_trung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lan_chay_job" (
    "id" UUID NOT NULL,
    "ten_job" VARCHAR(100) NOT NULL,
    "bat_dau_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ket_thuc_luc" TIMESTAMPTZ,
    "trang_thai" VARCHAR(20) NOT NULL,
    "ket_qua" JSONB,
    "thong_diep_loi" TEXT,

    CONSTRAINT "lan_chay_job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nhom_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_nhom" VARCHAR(50) NOT NULL,
    "ten_nhom" VARCHAR(100) NOT NULL,
    "mo_ta" VARCHAR(255),
    "bat_buoc_lo" BOOLEAN NOT NULL DEFAULT false,
    "bat_buoc_han_dung" BOOLEAN NOT NULL DEFAULT false,
    "kieu_kiem_ke" "KieuKiemKe" NOT NULL DEFAULT 'NHANH',
    "muc_canh_bao_1" INTEGER NOT NULL DEFAULT 7,
    "muc_canh_bao_2" INTEGER NOT NULL DEFAULT 30,
    "chu_ky_kiem_ke" INTEGER NOT NULL DEFAULT 30,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "nhom_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hang_hoa" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "nhom_hang_id" UUID NOT NULL,
    "ma_hang" VARCHAR(50) NOT NULL,
    "ten_hang" VARCHAR(255) NOT NULL,
    "ten_khong_dau" VARCHAR(255) NOT NULL,
    "ma_vach" VARCHAR(50),
    "loai_hang" "LoaiHang" NOT NULL DEFAULT 'THUONG',
    "don_vi_co_so" VARCHAR(50) NOT NULL,
    "ton_toi_thieu" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "trang_thai" VARCHAR(30) NOT NULL DEFAULT 'DANG_BAN',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "hang_hoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "don_vi_quy_doi" (
    "id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "ma_dv" VARCHAR(50) NOT NULL,
    "ten_dv" VARCHAR(50) NOT NULL,
    "he_so_quy_doi" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "ma_vach" VARCHAR(50) NOT NULL,
    "gia_ban" BIGINT NOT NULL DEFAULT 0,
    "la_co_so" BOOLEAN NOT NULL DEFAULT false,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "don_vi_quy_doi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lich_su_doi_gia" (
    "id" UUID NOT NULL,
    "don_vi_id" UUID NOT NULL,
    "gia_cu" BIGINT NOT NULL,
    "gia_moi" BIGINT NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_doi_id" UUID NOT NULL,
    "ly_do" TEXT,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "lich_su_doi_gia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anh_hang" (
    "id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "duong_dan" VARCHAR(255) NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "anh_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combo" (
    "id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "gia_combo" BIGINT NOT NULL,
    "ngay_bat_dau" TIMESTAMPTZ NOT NULL,
    "ngay_ket_thuc" TIMESTAMPTZ,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "combo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_combo" (
    "id" UUID NOT NULL,
    "combo_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_combo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "khuyen_mai" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_km" VARCHAR(50) NOT NULL,
    "ten_km" VARCHAR(255) NOT NULL,
    "loai" "LoaiKhuyenMai" NOT NULL,
    "muc_giam" DECIMAL(12,3) NOT NULL,
    "muc_giam_toi_da" BIGINT,
    "ngay_bd" TIMESTAMPTZ NOT NULL,
    "ngay_kt" TIMESTAMPTZ NOT NULL,
    "ap_dung_theo_lo" BOOLEAN NOT NULL DEFAULT false,
    "hang_hoa_id" UUID,
    "lo_hang_id" UUID,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'HIEU_LUC',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "khuyen_mai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nha_cung_cap" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_ncc" VARCHAR(50) NOT NULL,
    "ten_ncc" VARCHAR(255) NOT NULL,
    "so_dien_thoai" VARCHAR(20),
    "dia_chi" VARCHAR(255),
    "dieu_khoan_tt" VARCHAR(255),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "nha_cung_cap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ncc_hang_hoa" (
    "nha_cung_cap_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,

    CONSTRAINT "ncc_hang_hoa_pkey" PRIMARY KEY ("nha_cung_cap_id","hang_hoa_id")
);

-- CreateTable
CREATE TABLE "don_dat_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_don" VARCHAR(50) NOT NULL,
    "ngay_lap" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_lap_id" UUID NOT NULL,
    "ncc_id" UUID NOT NULL,
    "tong_tien" BIGINT NOT NULL DEFAULT 0,
    "trang_thai" "TrangThaiDonHang" NOT NULL DEFAULT 'NHAP',
    "kenh_gui" "KenhGuiDon",
    "gui_luc" TIMESTAMPTZ,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "don_dat_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_don_dat" (
    "id" UUID NOT NULL,
    "don_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "sl_de_xuat" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_dat" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "don_gia_du_kien" BIGINT NOT NULL DEFAULT 0,
    "da_xem_xet" BOOLEAN NOT NULL DEFAULT false,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_don_dat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phieu_nhan_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "don_dat_hang_id" UUID,
    "ncc_id" UUID NOT NULL,
    "ngay_nhan" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_nhan_id" UUID NOT NULL,
    "ket_qua" "KetQuaNhanHang" NOT NULL DEFAULT 'DU',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_nhan_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_phieu_nhan" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "lo_hang_id" UUID,
    "sl_dat" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_thuc_nhan" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_thieu" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_loi" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "han_su_dung" DATE,
    "gia_nhap" BIGINT NOT NULL DEFAULT 0,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_phieu_nhan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phieu_tra_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "phieu_nhan_id" UUID NOT NULL,
    "ngay_tra" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ly_do" TEXT,
    "trang_thai" "TrangThaiPhieu" NOT NULL DEFAULT 'CHO_DUYET',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_tra_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_phieu_tra" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "lo_hang_id" UUID,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "ly_do_tra" "LyDoTraHang" NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_phieu_tra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cong_no_ncc" (
    "id" BIGSERIAL NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ncc_id" UUID NOT NULL,
    "phieu_nhan_id" UUID,
    "phieu_tra_id" UUID,
    "loai" "LoaiCongNoNCC" NOT NULL,
    "so_tien" BIGINT NOT NULL,
    "ngay_ghi" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tao_boi" VARCHAR(100),

    CONSTRAINT "cong_no_ncc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lo_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "ma_lo" VARCHAR(50) NOT NULL,
    "so_luong_ton" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "han_su_dung" DATE,
    "gia_von" BIGINT NOT NULL DEFAULT 0,
    "ngay_nhap" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trang_thai" "TrangThaiLo" NOT NULL DEFAULT 'CON_HAN',
    "chi_tiet_nhan_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "lo_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bien_dong_ton" (
    "id" BIGSERIAL NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lo_hang_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "loai" "LoaiBienDongTon" NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "ton_sau" DECIMAL(12,3) NOT NULL,
    "chung_tu_loai" VARCHAR(50) NOT NULL,
    "chung_tu_id" VARCHAR(100) NOT NULL,
    "tao_boi" VARCHAR(100),

    CONSTRAINT "bien_dong_ton_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "canh_bao" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "loai" "LoaiCanhBao" NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "muc_do" INTEGER NOT NULL DEFAULT 1,
    "noi_dung" TEXT NOT NULL,
    "da_xem" BOOLEAN NOT NULL DEFAULT false,
    "hang_hoa_id" UUID,
    "lo_hang_id" UUID,
    "so_ngay_con_lai" INTEGER,
    "ton_hien_tai" DECIMAL(12,3),
    "ton_toi_thieu" DECIMAL(12,3),
    "sl_de_xuat_mua" DECIMAL(12,3),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "canh_bao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phieu_huy_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ly_do" TEXT,
    "nguoi_lap_id" UUID NOT NULL,
    "nguoi_xac_nhan_id" UUID,
    "chi_phi_hao_hut" BIGINT NOT NULL DEFAULT 0,
    "trang_thai" "TrangThaiPhieu" NOT NULL DEFAULT 'CHO_DUYET',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_huy_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_huy_hang" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "lo_hang_id" UUID NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "ly_do_chi_tiet" "LyDoChiTietHuyHang" NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_huy_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ke_hoach_kiem_ke" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_kh" VARCHAR(50) NOT NULL,
    "ngay_bat_dau" DATE NOT NULL,
    "ngay_ket_thuc" DATE,
    "loai_kiem_ke" "KieuKiemKe" NOT NULL DEFAULT 'NHANH',
    "nhom_hang_id" UUID,
    "khu_vuc" VARCHAR(100),
    "nguoi_lap_id" UUID NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ke_hoach_kiem_ke_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ke_hoach_nguoi_thuc_hien" (
    "ke_hoach_id" UUID NOT NULL,
    "tai_khoan_id" UUID NOT NULL,

    CONSTRAINT "ke_hoach_nguoi_thuc_hien_pkey" PRIMARY KEY ("ke_hoach_id","tai_khoan_id")
);

-- CreateTable
CREATE TABLE "phieu_kiem_ke" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "ke_hoach_id" UUID NOT NULL,
    "thoi_gian_bat_dau" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "chot_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_kiem_id" UUID NOT NULL,
    "trang_thai" "TrangThaiPhieu" NOT NULL DEFAULT 'CHO_DUYET',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_kiem_ke_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_kiem_ke" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "lo_hang_id" UUID,
    "ton_chot" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "thoi_gian_dem" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sl_so_sach" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_thuc_te" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "chenh_lech" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "ghi_chu" VARCHAR(255),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_kiem_ke_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phieu_dieu_chinh" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "phieu_kiem_ke_id" UUID,
    "dong_soat_han_id" UUID,
    "ly_do" TEXT NOT NULL,
    "gia_tri_truoc" BIGINT NOT NULL DEFAULT 0,
    "gia_tri_sau" BIGINT NOT NULL DEFAULT 0,
    "nguoi_lap_id" UUID NOT NULL,
    "nguoi_duyet_id" UUID,
    "trang_thai" "TrangThaiPhieu" NOT NULL DEFAULT 'CHO_DUYET',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_dieu_chinh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_dieu_chinh" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "lo_hang_id" UUID NOT NULL,
    "chenh_lech" DECIMAL(12,3) NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_dieu_chinh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "danh_sach_soat_han" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ngay" DATE NOT NULL,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'CHO_SOAT',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "danh_sach_soat_han_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dong_soat_han" (
    "id" UUID NOT NULL,
    "danh_sach_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "lo_hang_id" UUID NOT NULL,
    "han_su_dung" DATE,
    "muc" VARCHAR(20) NOT NULL,
    "sl_so_sach" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "sl_thuc_te_da_go" DECIMAL(12,3),
    "da_soat" BOOLEAN NOT NULL DEFAULT false,
    "nguoi_soat_id" UUID,
    "soat_luc" TIMESTAMPTZ,
    "phieu_huy_id" UUID,
    "phieu_dieu_chinh_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "dong_soat_han_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hoa_don" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_hd" VARCHAR(50) NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nguoi_ban_id" UUID NOT NULL,
    "ca_id" UUID NOT NULL,
    "may_id" VARCHAR(50) NOT NULL,
    "khach_hang_id" UUID,
    "tong_tien" BIGINT NOT NULL DEFAULT 0,
    "tien_giam" BIGINT NOT NULL DEFAULT 0,
    "tien_giam_voucher" BIGINT NOT NULL DEFAULT 0,
    "muc_voucher_id" UUID,
    "diem_dung" INTEGER NOT NULL DEFAULT 0,
    "diem_tich" INTEGER NOT NULL DEFAULT 0,
    "trang_thai" "TrangThaiHoaDon" NOT NULL DEFAULT 'DA_THANH_TOAN',
    "so_lan_in" INTEGER NOT NULL DEFAULT 1,
    "huy_boi_id" UUID,
    "huy_ly_do" TEXT,
    "bo_sung_sau_ket_ca" BOOLEAN NOT NULL DEFAULT false,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "hoa_don_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_hoa_don" (
    "id" UUID NOT NULL,
    "hoa_don_id" UUID NOT NULL,
    "hang_hoa_id" UUID NOT NULL,
    "don_vi_id" UUID NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "don_gia" BIGINT NOT NULL,
    "thanh_tien" BIGINT NOT NULL,
    "khuyen_mai_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_hoa_don_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phan_bo_lo" (
    "id" UUID NOT NULL,
    "chi_tiet_id" UUID NOT NULL,
    "lo_hang_id" UUID NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "gia_von" BIGINT NOT NULL,

    CONSTRAINT "phan_bo_lo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thanh_toan" (
    "id" UUID NOT NULL,
    "hoa_don_id" UUID NOT NULL,
    "phuong_thuc" "PhuongThucTT" NOT NULL,
    "so_tien" BIGINT NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'THANH_CONG',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "thanh_toan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tien_mat" (
    "id" UUID NOT NULL,
    "thanh_toan_id" UUID NOT NULL,
    "tien_khach_dua" BIGINT NOT NULL,
    "tien_thoi_lai" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "tien_mat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chuyen_khoan_qr" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_qr" VARCHAR(255) NOT NULL,
    "noi_dung_ck" VARCHAR(100) NOT NULL,
    "so_tien" BIGINT NOT NULL,
    "trang_thai_qr" "TrangThaiQR" NOT NULL DEFAULT 'CHO_THANH_TOAN',
    "thoi_gian_het_han" TIMESTAMPTZ NOT NULL,
    "ma_giao_dich" VARCHAR(100),
    "tu_dong" BOOLEAN NOT NULL DEFAULT true,
    "ly_do_xac_nhan_tay" TEXT,
    "nguoi_xac_nhan_id" UUID,
    "may_id" VARCHAR(50) NOT NULL,
    "thanh_toan_id" UUID,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chuyen_khoan_qr_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giao_dich_ngan_hang" (
    "id" UUID NOT NULL,
    "ma_giao_dich" VARCHAR(100) NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL,
    "so_tien" BIGINT NOT NULL,
    "noi_dung" TEXT NOT NULL,
    "trang_thai_khop" VARCHAR(20) NOT NULL DEFAULT 'CHUA_KHOP',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "giao_dich_ngan_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "phieu_doi_tra" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_phieu" VARCHAR(50) NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hoa_don_goc_id" UUID NOT NULL,
    "hinh_thuc" "HinhThucDoiTra" NOT NULL,
    "ly_do" TEXT,
    "nguoi_lap_id" UUID NOT NULL,
    "nguoi_duyet_id" UUID,
    "tong_tien_hoan" BIGINT NOT NULL DEFAULT 0,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "phieu_doi_tra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chi_tiet_doi_tra" (
    "id" UUID NOT NULL,
    "phieu_id" UUID NOT NULL,
    "chi_tiet_hoa_don_id" UUID NOT NULL,
    "so_luong" DECIMAL(12,3) NOT NULL,
    "tinh_trang_hang" VARCHAR(50) NOT NULL,
    "thanh_tien" BIGINT NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "chi_tiet_doi_tra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "khach_hang" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_kh" VARCHAR(50) NOT NULL,
    "so_dien_thoai" VARCHAR(20) NOT NULL,
    "ho_ten" VARCHAR(100),
    "ngay_sinh" DATE,
    "ngay_dang_ky" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diem_hien_co" INTEGER NOT NULL DEFAULT 0,
    "tong_tien_da_mua" BIGINT NOT NULL DEFAULT 0,
    "dong_y_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "khach_hang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lich_su_diem" (
    "id" BIGSERIAL NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "khach_hang_id" UUID NOT NULL,
    "thoi_gian" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "loai" "LoaiBienDongDiem" NOT NULL,
    "so_diem" INTEGER NOT NULL,
    "so_du_sau" INTEGER NOT NULL,
    "hoa_don_id" UUID,
    "phieu_doi_tra_id" UUID,
    "nguoi_thuc_hien_id" UUID,
    "ly_do" TEXT,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lich_su_diem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "muc_voucher" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "ma_muc" VARCHAR(50) NOT NULL,
    "so_diem_can" INTEGER NOT NULL,
    "so_tien_giam" BIGINT NOT NULL,
    "kich_hoat" BOOLEAN NOT NULL DEFAULT true,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),
    "phien_ban" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "muc_voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "giu_diem" (
    "id" UUID NOT NULL,
    "khach_hang_id" UUID NOT NULL,
    "muc_voucher_id" UUID NOT NULL,
    "hoa_don_id" UUID NOT NULL,
    "so_diem" INTEGER NOT NULL,
    "het_han" TIMESTAMPTZ NOT NULL,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'DANG_GIU',
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "giu_diem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bao_cao_xuat" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "loai_bc" VARCHAR(50) NOT NULL,
    "tu_ngay" DATE NOT NULL,
    "den_ngay" DATE NOT NULL,
    "dinh_dang" VARCHAR(10) NOT NULL,
    "trang_thai" VARCHAR(20) NOT NULL DEFAULT 'DANG_XU_LY',
    "duong_dan_tep" VARCHAR(255),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cap_nhat_luc" TIMESTAMPTZ NOT NULL,
    "tao_boi" VARCHAR(100),

    CONSTRAINT "bao_cao_xuat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ket_qua_phan_tich" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "loai" VARCHAR(100) NOT NULL,
    "du_lieu" JSONB NOT NULL,
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ket_qua_phan_tich_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anh_hang_loi" (
    "id" UUID NOT NULL,
    "chi_nhanh_id" UUID NOT NULL,
    "duong_dan" VARCHAR(255) NOT NULL,
    "ket_luan" VARCHAR(255),
    "do_tin_cay" DECIMAL(5,2),
    "tao_luc" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tao_boi" VARCHAR(100),

    CONSTRAINT "anh_hang_loi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "chi_nhanh_ma_key" ON "chi_nhanh"("ma");

-- CreateIndex
CREATE UNIQUE INDEX "vai_tro_ma_key" ON "vai_tro"("ma");

-- CreateIndex
CREATE UNIQUE INDEX "tai_khoan_ma_tk_key" ON "tai_khoan"("ma_tk");

-- CreateIndex
CREATE UNIQUE INDEX "tai_khoan_ten_dang_nhap_key" ON "tai_khoan"("ten_dang_nhap");

-- CreateIndex
CREATE UNIQUE INDEX "phien_lam_moi_bam_token_key" ON "phien_lam_moi"("bam_token");

-- CreateIndex
CREATE INDEX "nhat_ky_he_thong_doi_tuong_doi_tuong_id_idx" ON "nhat_ky_he_thong"("doi_tuong", "doi_tuong_id");

-- CreateIndex
CREATE INDEX "nhat_ky_he_thong_thoi_gian_idx" ON "nhat_ky_he_thong"("thoi_gian");

-- CreateIndex
CREATE UNIQUE INDEX "cau_hinh_chi_nhanh_id_ten_tham_so_key" ON "cau_hinh"("chi_nhanh_id", "ten_tham_so");

-- CreateIndex
CREATE UNIQUE INDEX "ca_lam_viec_ma_ca_key" ON "ca_lam_viec"("ma_ca");

-- CreateIndex
CREATE UNIQUE INDEX "dong_doi_soat_ca_id_phuong_thuc_key" ON "dong_doi_soat"("ca_id", "phuong_thuc");

-- CreateIndex
CREATE UNIQUE INDEX "bien_ban_ket_ca_ca_id_key" ON "bien_ban_ket_ca"("ca_id");

-- CreateIndex
CREATE UNIQUE INDEX "bien_ban_ket_ca_ma_bb_key" ON "bien_ban_ket_ca"("ma_bb");

-- CreateIndex
CREATE INDEX "su_kien_outbox_trang_thai_tao_luc_idx" ON "su_kien_outbox"("trang_thai", "tao_luc");

-- CreateIndex
CREATE UNIQUE INDEX "khoa_chong_trung_khoa_pham_vi_key" ON "khoa_chong_trung"("khoa", "pham_vi");

-- CreateIndex
CREATE INDEX "lan_chay_job_ten_job_bat_dau_luc_idx" ON "lan_chay_job"("ten_job", "bat_dau_luc");

-- CreateIndex
CREATE UNIQUE INDEX "nhom_hang_ma_nhom_key" ON "nhom_hang"("ma_nhom");

-- CreateIndex
CREATE UNIQUE INDEX "hang_hoa_ma_hang_key" ON "hang_hoa"("ma_hang");

-- CreateIndex
CREATE INDEX "hang_hoa_ten_khong_dau_idx" ON "hang_hoa"("ten_khong_dau");

-- CreateIndex
CREATE INDEX "hang_hoa_ma_vach_idx" ON "hang_hoa"("ma_vach");

-- CreateIndex
CREATE UNIQUE INDEX "don_vi_quy_doi_ma_vach_key" ON "don_vi_quy_doi"("ma_vach");

-- CreateIndex
CREATE UNIQUE INDEX "combo_hang_hoa_id_key" ON "combo"("hang_hoa_id");

-- CreateIndex
CREATE UNIQUE INDEX "khuyen_mai_ma_km_key" ON "khuyen_mai"("ma_km");

-- CreateIndex
CREATE UNIQUE INDEX "nha_cung_cap_ma_ncc_key" ON "nha_cung_cap"("ma_ncc");

-- CreateIndex
CREATE UNIQUE INDEX "don_dat_hang_ma_don_key" ON "don_dat_hang"("ma_don");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_nhan_hang_ma_phieu_key" ON "phieu_nhan_hang"("ma_phieu");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_tra_hang_ma_phieu_key" ON "phieu_tra_hang"("ma_phieu");

-- CreateIndex
CREATE INDEX "lo_hang_hang_hoa_id_han_su_dung_ngay_nhap_idx" ON "lo_hang"("hang_hoa_id", "han_su_dung", "ngay_nhap");

-- CreateIndex
CREATE INDEX "bien_dong_ton_hang_hoa_id_lo_hang_id_idx" ON "bien_dong_ton"("hang_hoa_id", "lo_hang_id");

-- CreateIndex
CREATE INDEX "bien_dong_ton_thoi_gian_idx" ON "bien_dong_ton"("thoi_gian");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_huy_hang_ma_phieu_key" ON "phieu_huy_hang"("ma_phieu");

-- CreateIndex
CREATE UNIQUE INDEX "ke_hoach_kiem_ke_ma_kh_key" ON "ke_hoach_kiem_ke"("ma_kh");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_kiem_ke_ma_phieu_key" ON "phieu_kiem_ke"("ma_phieu");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_dieu_chinh_ma_phieu_key" ON "phieu_dieu_chinh"("ma_phieu");

-- CreateIndex
CREATE UNIQUE INDEX "danh_sach_soat_han_chi_nhanh_id_ngay_key" ON "danh_sach_soat_han"("chi_nhanh_id", "ngay");

-- CreateIndex
CREATE UNIQUE INDEX "hoa_don_ma_hd_key" ON "hoa_don"("ma_hd");

-- CreateIndex
CREATE INDEX "hoa_don_ca_id_idx" ON "hoa_don"("ca_id");

-- CreateIndex
CREATE INDEX "hoa_don_thoi_gian_idx" ON "hoa_don"("thoi_gian");

-- CreateIndex
CREATE INDEX "hoa_don_khach_hang_id_idx" ON "hoa_don"("khach_hang_id");

-- CreateIndex
CREATE UNIQUE INDEX "tien_mat_thanh_toan_id_key" ON "tien_mat"("thanh_toan_id");

-- CreateIndex
CREATE UNIQUE INDEX "chuyen_khoan_qr_noi_dung_ck_key" ON "chuyen_khoan_qr"("noi_dung_ck");

-- CreateIndex
CREATE UNIQUE INDEX "chuyen_khoan_qr_ma_giao_dich_key" ON "chuyen_khoan_qr"("ma_giao_dich");

-- CreateIndex
CREATE UNIQUE INDEX "giao_dich_ngan_hang_ma_giao_dich_key" ON "giao_dich_ngan_hang"("ma_giao_dich");

-- CreateIndex
CREATE UNIQUE INDEX "phieu_doi_tra_ma_phieu_key" ON "phieu_doi_tra"("ma_phieu");

-- CreateIndex
CREATE UNIQUE INDEX "khach_hang_ma_kh_key" ON "khach_hang"("ma_kh");

-- CreateIndex
CREATE UNIQUE INDEX "khach_hang_chi_nhanh_id_so_dien_thoai_key" ON "khach_hang"("chi_nhanh_id", "so_dien_thoai");

-- CreateIndex
CREATE UNIQUE INDEX "lich_su_diem_hoa_don_id_loai_key" ON "lich_su_diem"("hoa_don_id", "loai");

-- CreateIndex
CREATE UNIQUE INDEX "muc_voucher_ma_muc_key" ON "muc_voucher"("ma_muc");

-- AddForeignKey
ALTER TABLE "vai_tro_quyen" ADD CONSTRAINT "vai_tro_quyen_vai_tro_id_fkey" FOREIGN KEY ("vai_tro_id") REFERENCES "vai_tro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vai_tro_quyen" ADD CONSTRAINT "vai_tro_quyen_quyen_ma_fkey" FOREIGN KEY ("quyen_ma") REFERENCES "quyen"("ma") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tai_khoan" ADD CONSTRAINT "tai_khoan_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tai_khoan" ADD CONSTRAINT "tai_khoan_vai_tro_id_fkey" FOREIGN KEY ("vai_tro_id") REFERENCES "vai_tro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phien_lam_moi" ADD CONSTRAINT "phien_lam_moi_tai_khoan_id_fkey" FOREIGN KEY ("tai_khoan_id") REFERENCES "tai_khoan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nhat_ky_he_thong" ADD CONSTRAINT "nhat_ky_he_thong_tai_khoan_id_fkey" FOREIGN KEY ("tai_khoan_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_lam_viec" ADD CONSTRAINT "lich_lam_viec_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_lam_viec" ADD CONSTRAINT "lich_lam_viec_tai_khoan_id_fkey" FOREIGN KEY ("tai_khoan_id") REFERENCES "tai_khoan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cau_hinh" ADD CONSTRAINT "cau_hinh_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ca_lam_viec" ADD CONSTRAINT "ca_lam_viec_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ca_lam_viec" ADD CONSTRAINT "ca_lam_viec_nhan_vien_id_fkey" FOREIGN KEY ("nhan_vien_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_doi_soat" ADD CONSTRAINT "dong_doi_soat_ca_id_fkey" FOREIGN KEY ("ca_id") REFERENCES "ca_lam_viec"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_doi_soat" ADD CONSTRAINT "dong_doi_soat_nguoi_xac_nhan_id_fkey" FOREIGN KEY ("nguoi_xac_nhan_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bien_ban_ket_ca" ADD CONSTRAINT "bien_ban_ket_ca_ca_id_fkey" FOREIGN KEY ("ca_id") REFERENCES "ca_lam_viec"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "su_kien_outbox" ADD CONSTRAINT "su_kien_outbox_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nhom_hang" ADD CONSTRAINT "nhom_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hang_hoa" ADD CONSTRAINT "hang_hoa_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hang_hoa" ADD CONSTRAINT "hang_hoa_nhom_hang_id_fkey" FOREIGN KEY ("nhom_hang_id") REFERENCES "nhom_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "don_vi_quy_doi" ADD CONSTRAINT "don_vi_quy_doi_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_doi_gia" ADD CONSTRAINT "lich_su_doi_gia_don_vi_id_fkey" FOREIGN KEY ("don_vi_id") REFERENCES "don_vi_quy_doi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_doi_gia" ADD CONSTRAINT "lich_su_doi_gia_nguoi_doi_id_fkey" FOREIGN KEY ("nguoi_doi_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anh_hang" ADD CONSTRAINT "anh_hang_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combo" ADD CONSTRAINT "combo_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_combo" ADD CONSTRAINT "chi_tiet_combo_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "combo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_combo" ADD CONSTRAINT "chi_tiet_combo_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khuyen_mai" ADD CONSTRAINT "khuyen_mai_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khuyen_mai" ADD CONSTRAINT "khuyen_mai_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khuyen_mai" ADD CONSTRAINT "khuyen_mai_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nha_cung_cap" ADD CONSTRAINT "nha_cung_cap_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa" ADD CONSTRAINT "ncc_hang_hoa_nha_cung_cap_id_fkey" FOREIGN KEY ("nha_cung_cap_id") REFERENCES "nha_cung_cap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ncc_hang_hoa" ADD CONSTRAINT "ncc_hang_hoa_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "don_dat_hang" ADD CONSTRAINT "don_dat_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "don_dat_hang" ADD CONSTRAINT "don_dat_hang_nguoi_lap_id_fkey" FOREIGN KEY ("nguoi_lap_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "don_dat_hang" ADD CONSTRAINT "don_dat_hang_ncc_id_fkey" FOREIGN KEY ("ncc_id") REFERENCES "nha_cung_cap"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_don_dat" ADD CONSTRAINT "chi_tiet_don_dat_don_id_fkey" FOREIGN KEY ("don_id") REFERENCES "don_dat_hang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_don_dat" ADD CONSTRAINT "chi_tiet_don_dat_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_nhan_hang" ADD CONSTRAINT "phieu_nhan_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_nhan_hang" ADD CONSTRAINT "phieu_nhan_hang_don_dat_hang_id_fkey" FOREIGN KEY ("don_dat_hang_id") REFERENCES "don_dat_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_nhan_hang" ADD CONSTRAINT "phieu_nhan_hang_ncc_id_fkey" FOREIGN KEY ("ncc_id") REFERENCES "nha_cung_cap"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_nhan_hang" ADD CONSTRAINT "phieu_nhan_hang_nguoi_nhan_id_fkey" FOREIGN KEY ("nguoi_nhan_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_nhan" ADD CONSTRAINT "chi_tiet_phieu_nhan_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_nhan_hang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_nhan" ADD CONSTRAINT "chi_tiet_phieu_nhan_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_nhan" ADD CONSTRAINT "chi_tiet_phieu_nhan_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_tra_hang" ADD CONSTRAINT "phieu_tra_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_tra_hang" ADD CONSTRAINT "phieu_tra_hang_phieu_nhan_id_fkey" FOREIGN KEY ("phieu_nhan_id") REFERENCES "phieu_nhan_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_tra" ADD CONSTRAINT "chi_tiet_phieu_tra_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_tra_hang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_tra" ADD CONSTRAINT "chi_tiet_phieu_tra_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_phieu_tra" ADD CONSTRAINT "chi_tiet_phieu_tra_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cong_no_ncc" ADD CONSTRAINT "cong_no_ncc_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cong_no_ncc" ADD CONSTRAINT "cong_no_ncc_ncc_id_fkey" FOREIGN KEY ("ncc_id") REFERENCES "nha_cung_cap"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cong_no_ncc" ADD CONSTRAINT "cong_no_ncc_phieu_nhan_id_fkey" FOREIGN KEY ("phieu_nhan_id") REFERENCES "phieu_nhan_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cong_no_ncc" ADD CONSTRAINT "cong_no_ncc_phieu_tra_id_fkey" FOREIGN KEY ("phieu_tra_id") REFERENCES "phieu_tra_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lo_hang" ADD CONSTRAINT "lo_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lo_hang" ADD CONSTRAINT "lo_hang_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bien_dong_ton" ADD CONSTRAINT "bien_dong_ton_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bien_dong_ton" ADD CONSTRAINT "bien_dong_ton_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bien_dong_ton" ADD CONSTRAINT "bien_dong_ton_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "canh_bao" ADD CONSTRAINT "canh_bao_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "canh_bao" ADD CONSTRAINT "canh_bao_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "canh_bao" ADD CONSTRAINT "canh_bao_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_huy_hang" ADD CONSTRAINT "phieu_huy_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_huy_hang" ADD CONSTRAINT "phieu_huy_hang_nguoi_lap_id_fkey" FOREIGN KEY ("nguoi_lap_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_huy_hang" ADD CONSTRAINT "phieu_huy_hang_nguoi_xac_nhan_id_fkey" FOREIGN KEY ("nguoi_xac_nhan_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_huy_hang" ADD CONSTRAINT "chi_tiet_huy_hang_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_huy_hang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_huy_hang" ADD CONSTRAINT "chi_tiet_huy_hang_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ke_hoach_kiem_ke" ADD CONSTRAINT "ke_hoach_kiem_ke_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ke_hoach_kiem_ke" ADD CONSTRAINT "ke_hoach_kiem_ke_nhom_hang_id_fkey" FOREIGN KEY ("nhom_hang_id") REFERENCES "nhom_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ke_hoach_kiem_ke" ADD CONSTRAINT "ke_hoach_kiem_ke_nguoi_lap_id_fkey" FOREIGN KEY ("nguoi_lap_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ke_hoach_nguoi_thuc_hien" ADD CONSTRAINT "ke_hoach_nguoi_thuc_hien_ke_hoach_id_fkey" FOREIGN KEY ("ke_hoach_id") REFERENCES "ke_hoach_kiem_ke"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ke_hoach_nguoi_thuc_hien" ADD CONSTRAINT "ke_hoach_nguoi_thuc_hien_tai_khoan_id_fkey" FOREIGN KEY ("tai_khoan_id") REFERENCES "tai_khoan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_kiem_ke" ADD CONSTRAINT "phieu_kiem_ke_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_kiem_ke" ADD CONSTRAINT "phieu_kiem_ke_ke_hoach_id_fkey" FOREIGN KEY ("ke_hoach_id") REFERENCES "ke_hoach_kiem_ke"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_kiem_ke" ADD CONSTRAINT "phieu_kiem_ke_nguoi_kiem_id_fkey" FOREIGN KEY ("nguoi_kiem_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_kiem_ke" ADD CONSTRAINT "chi_tiet_kiem_ke_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_kiem_ke"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_kiem_ke" ADD CONSTRAINT "chi_tiet_kiem_ke_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_kiem_ke" ADD CONSTRAINT "chi_tiet_kiem_ke_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_dieu_chinh" ADD CONSTRAINT "phieu_dieu_chinh_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_dieu_chinh" ADD CONSTRAINT "phieu_dieu_chinh_phieu_kiem_ke_id_fkey" FOREIGN KEY ("phieu_kiem_ke_id") REFERENCES "phieu_kiem_ke"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_dieu_chinh" ADD CONSTRAINT "phieu_dieu_chinh_dong_soat_han_id_fkey" FOREIGN KEY ("dong_soat_han_id") REFERENCES "dong_soat_han"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_dieu_chinh" ADD CONSTRAINT "phieu_dieu_chinh_nguoi_lap_id_fkey" FOREIGN KEY ("nguoi_lap_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_dieu_chinh" ADD CONSTRAINT "phieu_dieu_chinh_nguoi_duyet_id_fkey" FOREIGN KEY ("nguoi_duyet_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_dieu_chinh" ADD CONSTRAINT "chi_tiet_dieu_chinh_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_dieu_chinh"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_dieu_chinh" ADD CONSTRAINT "chi_tiet_dieu_chinh_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_dieu_chinh" ADD CONSTRAINT "chi_tiet_dieu_chinh_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "danh_sach_soat_han" ADD CONSTRAINT "danh_sach_soat_han_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_soat_han" ADD CONSTRAINT "dong_soat_han_danh_sach_id_fkey" FOREIGN KEY ("danh_sach_id") REFERENCES "danh_sach_soat_han"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_soat_han" ADD CONSTRAINT "dong_soat_han_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_soat_han" ADD CONSTRAINT "dong_soat_han_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_soat_han" ADD CONSTRAINT "dong_soat_han_nguoi_soat_id_fkey" FOREIGN KEY ("nguoi_soat_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dong_soat_han" ADD CONSTRAINT "dong_soat_han_phieu_huy_id_fkey" FOREIGN KEY ("phieu_huy_id") REFERENCES "phieu_huy_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_nguoi_ban_id_fkey" FOREIGN KEY ("nguoi_ban_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_huy_boi_id_fkey" FOREIGN KEY ("huy_boi_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_ca_id_fkey" FOREIGN KEY ("ca_id") REFERENCES "ca_lam_viec"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_khach_hang_id_fkey" FOREIGN KEY ("khach_hang_id") REFERENCES "khach_hang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hoa_don" ADD CONSTRAINT "hoa_don_muc_voucher_id_fkey" FOREIGN KEY ("muc_voucher_id") REFERENCES "muc_voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_hoa_don" ADD CONSTRAINT "chi_tiet_hoa_don_hoa_don_id_fkey" FOREIGN KEY ("hoa_don_id") REFERENCES "hoa_don"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_hoa_don" ADD CONSTRAINT "chi_tiet_hoa_don_hang_hoa_id_fkey" FOREIGN KEY ("hang_hoa_id") REFERENCES "hang_hoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_hoa_don" ADD CONSTRAINT "chi_tiet_hoa_don_don_vi_id_fkey" FOREIGN KEY ("don_vi_id") REFERENCES "don_vi_quy_doi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_hoa_don" ADD CONSTRAINT "chi_tiet_hoa_don_khuyen_mai_id_fkey" FOREIGN KEY ("khuyen_mai_id") REFERENCES "khuyen_mai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phan_bo_lo" ADD CONSTRAINT "phan_bo_lo_chi_tiet_id_fkey" FOREIGN KEY ("chi_tiet_id") REFERENCES "chi_tiet_hoa_don"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phan_bo_lo" ADD CONSTRAINT "phan_bo_lo_lo_hang_id_fkey" FOREIGN KEY ("lo_hang_id") REFERENCES "lo_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thanh_toan" ADD CONSTRAINT "thanh_toan_hoa_don_id_fkey" FOREIGN KEY ("hoa_don_id") REFERENCES "hoa_don"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tien_mat" ADD CONSTRAINT "tien_mat_thanh_toan_id_fkey" FOREIGN KEY ("thanh_toan_id") REFERENCES "thanh_toan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chuyen_khoan_qr" ADD CONSTRAINT "chuyen_khoan_qr_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chuyen_khoan_qr" ADD CONSTRAINT "chuyen_khoan_qr_nguoi_xac_nhan_id_fkey" FOREIGN KEY ("nguoi_xac_nhan_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chuyen_khoan_qr" ADD CONSTRAINT "chuyen_khoan_qr_thanh_toan_id_fkey" FOREIGN KEY ("thanh_toan_id") REFERENCES "thanh_toan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_doi_tra" ADD CONSTRAINT "phieu_doi_tra_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_doi_tra" ADD CONSTRAINT "phieu_doi_tra_hoa_don_goc_id_fkey" FOREIGN KEY ("hoa_don_goc_id") REFERENCES "hoa_don"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_doi_tra" ADD CONSTRAINT "phieu_doi_tra_nguoi_lap_id_fkey" FOREIGN KEY ("nguoi_lap_id") REFERENCES "tai_khoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phieu_doi_tra" ADD CONSTRAINT "phieu_doi_tra_nguoi_duyet_id_fkey" FOREIGN KEY ("nguoi_duyet_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_doi_tra" ADD CONSTRAINT "chi_tiet_doi_tra_phieu_id_fkey" FOREIGN KEY ("phieu_id") REFERENCES "phieu_doi_tra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chi_tiet_doi_tra" ADD CONSTRAINT "chi_tiet_doi_tra_chi_tiet_hoa_don_id_fkey" FOREIGN KEY ("chi_tiet_hoa_don_id") REFERENCES "chi_tiet_hoa_don"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "khach_hang" ADD CONSTRAINT "khach_hang_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_diem" ADD CONSTRAINT "lich_su_diem_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_diem" ADD CONSTRAINT "lich_su_diem_khach_hang_id_fkey" FOREIGN KEY ("khach_hang_id") REFERENCES "khach_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_diem" ADD CONSTRAINT "lich_su_diem_hoa_don_id_fkey" FOREIGN KEY ("hoa_don_id") REFERENCES "hoa_don"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_diem" ADD CONSTRAINT "lich_su_diem_phieu_doi_tra_id_fkey" FOREIGN KEY ("phieu_doi_tra_id") REFERENCES "phieu_doi_tra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lich_su_diem" ADD CONSTRAINT "lich_su_diem_nguoi_thuc_hien_id_fkey" FOREIGN KEY ("nguoi_thuc_hien_id") REFERENCES "tai_khoan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "muc_voucher" ADD CONSTRAINT "muc_voucher_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giu_diem" ADD CONSTRAINT "giu_diem_khach_hang_id_fkey" FOREIGN KEY ("khach_hang_id") REFERENCES "khach_hang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giu_diem" ADD CONSTRAINT "giu_diem_muc_voucher_id_fkey" FOREIGN KEY ("muc_voucher_id") REFERENCES "muc_voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "giu_diem" ADD CONSTRAINT "giu_diem_hoa_don_id_fkey" FOREIGN KEY ("hoa_don_id") REFERENCES "hoa_don"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bao_cao_xuat" ADD CONSTRAINT "bao_cao_xuat_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ket_qua_phan_tich" ADD CONSTRAINT "ket_qua_phan_tich_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anh_hang_loi" ADD CONSTRAINT "anh_hang_loi_chi_nhanh_id_fkey" FOREIGN KEY ("chi_nhanh_id") REFERENCES "chi_nhanh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
