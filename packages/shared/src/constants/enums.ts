/**
 * @file enums.ts
 * @description Các kiểu liệt kê (Enum) dùng chung cho toàn hệ thống
 * Căn cứ: docs/SRS.md mục 5.2 & 5.3
 */

export enum LoaiHang {
  THUONG = 'THUONG',
  CAN_KY = 'CAN_KY',
  COMBO = 'COMBO',
  DICH_VU = 'DICH_VU'
}

export enum PhuongThucTT {
  TIEN_MAT = 'TIEN_MAT',
  CHUYEN_KHOAN = 'CHUYEN_KHOAN'
}

export enum TrangThaiCa {
  DANG_MO = 'DANG_MO',
  CHO_XAC_NHAN = 'CHO_XAC_NHAN',
  DA_KET = 'DA_KET'
}

export enum LoaiKhuyenMai {
  GIAM_PHAN_TRAM = 'GIAM_PHAN_TRAM',
  GIAM_SO_TIEN = 'GIAM_SO_TIEN',
  HA_GIA = 'HA_GIA',
  COMBO = 'COMBO',
  GIAM_THEO_HOA_DON = 'GIAM_THEO_HOA_DON'
}

export enum HinhThucDoiTra {
  HOAN_TIEN = 'HOAN_TIEN',
  DOI_HANG = 'DOI_HANG'
}

export enum KieuKiemKe {
  NHANH = 'NHANH',
  CHI_TIET = 'CHI_TIET'
}

export enum KetQuaNhanHang {
  DU = 'DU',
  THIEU = 'THIEU',
  LOI = 'LOI',
  THIEU_VA_LOI = 'THIEU_VA_LOI',
  SAI_HANG = 'SAI_HANG'
}

export enum TrangThaiPhieuNhan {
  CHO_DOI_SOAT = 'CHO_DOI_SOAT',
  CHO_NHAP_GIA_NCC = 'CHO_NHAP_GIA_NCC',
  HOAN_TAT = 'HOAN_TAT'
}

export enum TrangThaiPhieu {
  NHAP = 'NHAP',
  CHO_DUYET = 'CHO_DUYET',
  DA_DUYET = 'DA_DUYET',
  KHONG_DUYET = 'KHONG_DUYET',
  HOAN_TAT = 'HOAN_TAT',
  DA_HUY = 'DA_HUY'
}

export enum TrangThaiDonHang {
  NHAP = 'NHAP',
  DA_GUI = 'DA_GUI',
  DU = 'DU',
  THIEU = 'THIEU',
  HONG = 'HONG',
  LOI = 'LOI',
  DA_HUY = 'DA_HUY'
}

export enum LoaiBienDongDiem {
  TICH_DIEM = 'TICH_DIEM',
  DOI_DIEM = 'DOI_DIEM',
  HOAN_DIEM = 'HOAN_DIEM',
  THU_HOI_DIEM = 'THU_HOI_DIEM',
  DIEU_CHINH = 'DIEU_CHINH'
}

export enum TrangThaiLo {
  CON_HAN = 'CON_HAN',
  CAN_DATE_2 = 'CAN_DATE_2',
  CAN_DATE_1 = 'CAN_DATE_1',
  HET_HAN = 'HET_HAN'
}

export enum TrangThaiHoaDon {
  DA_THANH_TOAN = 'DA_THANH_TOAN',
  DA_HUY = 'DA_HUY'
}

export enum TrangThaiTaiKhoan {
  HOAT_DONG = 'HOAT_DONG',
  BI_KHOA = 'BI_KHOA'
}

export enum TrangThaiQR {
  CHO_THANH_TOAN = 'CHO_THANH_TOAN',
  XAC_NHAN_TU_DONG = 'XAC_NHAN_TU_DONG',
  XAC_NHAN_TAY = 'XAC_NHAN_TAY',
  HET_HAN = 'HET_HAN',
  DA_HUY = 'DA_HUY'
}

export enum LoaiCanhBao {
  CAN_DATE = 'CAN_DATE',
  TON_THAP = 'TON_THAP',
  GIA_NHAP = 'GIA_NHAP',
  HET_HAN = 'HET_HAN',
  TON_AM = 'TON_AM',
  DON_ONLINE_MOI = 'DON_ONLINE_MOI'
}

export enum KenhBanHang {
  POS = 'POS',
  ONLINE = 'ONLINE'
}

export enum HinhThucNhanHangOnline {
  GIAO_TAN_NOI = 'GIAO_TAN_NOI',
  NHAN_TAI_QUAY = 'NHAN_TAI_QUAY'
}

export enum PhuongThucThanhToanOnline {
  COD = 'COD',
  SEPAY_QR = 'SEPAY_QR'
}

export enum TrangThaiDonHangOnline {
  CHO_XAC_NHAN = 'CHO_XAC_NHAN',
  DANG_CHUAN_BI = 'DANG_CHUAN_BI',
  DANG_GIAO = 'DANG_GIAO',
  HOAN_THANH = 'HOAN_THANH',
  DA_HUY = 'DA_HUY'
}

export enum TrangThaiThanhToanOnline {
  CHUA_THANH_TOAN = 'CHUA_THANH_TOAN',
  CHO_THANH_TOAN = 'CHO_THANH_TOAN',
  DA_THANH_TOAN = 'DA_THANH_TOAN',
  HOAN_TIEN = 'HOAN_TIEN'
}

export enum TrangThaiDanhGia {
  HIEN_THI = 'HIEN_THI',
  DA_AN = 'DA_AN'
}

export enum LoaiBienDongTon {
  NHAP = 'NHAP',
  BAN = 'BAN',
  DOI_TRA = 'DOI_TRA',
  DIEU_CHINH = 'DIEU_CHINH',
  HUY = 'HUY',
  TRA_NCC = 'TRA_NCC'
}

export enum KenhGuiDon {
  ZALO = 'ZALO',
  PDF = 'PDF'
}

export enum LyDoTraHang {
  THIEU = 'THIEU',
  LOI = 'LOI',
  SAI_HANG = 'SAI_HANG'
}

export enum LyDoChiTietHuyHang {
  LOI = 'LOI',
  HET_HAN = 'HET_HAN'
}

export enum LoaiCongNoNCC {
  GHI_NO = 'GHI_NO',
  GHI_GIAM = 'GHI_GIAM'
}
