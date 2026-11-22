/**
 * @file khuyen-mai.ts
 * @description Kiểu dữ liệu dùng chung cho Khuyến mãi / Giảm giá (đơn vị %, VNĐ, điều kiện áp dụng và màn hình Xem khuyến mãi POS)
 */

export type DonViGiamGia = 'PHAN_TRAM' | 'SO_TIEN';

export type LoaiDieuKienKhuyenMai = 'TAT_CA' | 'DON_TOI_THIEU';

export interface KhuyenMaiPosXem {
  id: string;
  maKm: string;
  tenKm: string;
  loai: 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA' | 'COMBO' | 'GIAM_THEO_HOA_DON';
  donViGiam: DonViGiamGia;
  mucGiam: number;
  mucGiamToiDa: number | null;
  loaiDieuKien: LoaiDieuKienKhuyenMai;
  giaTriDonToiThieu: number;
  ngayBd: string;
  ngayKt: string;
  phamVi: 'TOAN_CUA_HANG' | 'THEO_NHOM' | 'THEO_SAN_PHAM' | 'THEO_LO';
  nhomHangId: string | null;
  tenNhom: string | null;
  hangHoaId: string | null;
  tenHang: string | null;
  maHang: string | null;
  loHangId: string | null;
  maLo: string | null;
  trangThai: string;
}

