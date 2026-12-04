/**
 * @file don-hang-online.ts
 * @description Kiểu dữ liệu dùng chung cho Kênh Bán Hàng Online (Storefront & Quản trị)
 * Căn cứ: AGENTS.md (số nguyên đồng VND, tiếng Việt không dấu, Storefront tuyệt đối không lộ giá nhập/giá vốn)
 */

import type {
  HinhThucNhanHangOnline,
  PhuongThucThanhToanOnline,
  TrangThaiDonHangOnline,
  TrangThaiThanhToanOnline,
} from '../constants/enums.js';

export type HinhThucNhanOnlineType = `${HinhThucNhanHangOnline}`;
export type PhuongThucThanhToanOnlineType = `${PhuongThucThanhToanOnline}`;
export type TrangThaiDonOnlineType = `${TrangThaiDonHangOnline}`;
export type TrangThaiThanhToanOnlineType = `${TrangThaiThanhToanOnline}`;

export interface ThongTinCuaHangStorefront {
  chiNhanhId: string;
  maChiNhanh: string;
  tenCuaHang: string;
  diaChi: string;
  hotline: string;
  email: string;
  gioMoCua: string;
  phiGiaoHangCoBan: number;
  mienPhiGiaoTu: number;
  soTienMoiDiem: number;
}

export interface DanhMucStorefront {
  id: string;
  maNhom: string;
  tenNhom: string;
  moTa: string | null;
  hinhAnhMacDinh: string | null;
  soSanPhamOnline: number;
}

export interface DonViSanPhamStorefront {
  id: string;
  maDv: string;
  tenDv: string;
  heSoQuyDoi: number;
  laCoSo: boolean;
  giaBanGoc: number;
  giaSauKhuyenMai: number;
  tienGiamMoiDonVi: number;
  phanTramGiam: number;
  tenKhuyenMai: string | null;
  khuyenMaiId: string | null;
  loaiDieuKienKhuyenMai: 'TAT_CA' | 'DON_TOI_THIEU' | null;
  giaTriDonToiThieuKhuyenMai: number;
  soLuongKhaDungQuyDoi: number;
  conHang: boolean;
}

export interface SanPhamStorefront {
  id: string;
  maHang: string;
  tenHang: string;
  nhomHangId: string;
  maNhom: string;
  tenNhom: string;
  hinhAnh: string | null;
  hinhAnhMacDinhNhom: string | null;
  loaiHang: 'THUONG' | 'CAN_KY' | 'COMBO';
  donViCoSo: string;
  tonKhaDungCoSo: number;
  trangThaiTon: 'CON_HANG' | 'SAP_HET' | 'HET_HANG';
  hanSuDungGanNhat: string | null;
  soNgayConHanGanNhat: number | null;
  coKhuyenMai: boolean;
  nhanKhuyenMai: string | null;
  giaHienThiThapNhat: number;
  donViList: DonViSanPhamStorefront[];
}

export interface KetQuaDanhSachSanPhamStorefront {
  items: SanPhamStorefront[];
  total: number;
  page: number;
  limit: number;
}

export interface KhuyenMaiStorefront {
  id: string;
  maKm: string;
  tenKm: string;
  loai: 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA' | 'GIAM_THEO_HOA_DON';
  donViGiam: 'PHAN_TRAM' | 'SO_TIEN';
  mucGiam: number;
  mucGiamToiDa: number | null;
  loaiDieuKien: 'TAT_CA' | 'DON_TOI_THIEU';
  giaTriDonToiThieu: number;
  ngayBd: string;
  ngayKt: string;
  phamVi: 'TOAN_CUA_HANG' | 'NHOM_HANG' | 'SAN_PHAM';
  nhomHangId: string | null;
  tenNhom: string | null;
  hangHoaId: string | null;
  tenHang: string | null;
}

export interface DongGioHangStorefrontInput {
  hangHoaId: string;
  donViId: string;
  soLuong: number;
}

export interface DongTinhThuGioHangStorefront {
  hangHoaId: string;
  donViId: string;
  maHang: string;
  tenHang: string;
  tenDonVi: string;
  hinhAnh: string | null;
  maNhom: string;
  tenNhom: string;
  hinhAnhMacDinhNhom: string | null;
  soLuong: number;
  heSoQuyDoi: number;
  soLuongQuyDoi: number;
  tonKhaDungCoSo: number;
  tonKhaDungTheoDonVi: number;
  duTon: boolean;
  donGiaGoc: number;
  tienGiamDong: number;
  thanhTienGoc: number;
  thanhTienSauGiam: number;
  khuyenMaiId: string | null;
  tenKhuyenMai: string | null;
}

export interface TienDoUuDaiStorefront {
  loai: 'KHUYEN_MAI_HOA_DON' | 'MIEN_PHI_GIAO_HANG';
  tieuDe: string;
  daDat: boolean;
  mucToiThieu: number;
  hienTai: number;
  conThieu: number;
  phanTramTienDo: number;
  maKmGoiY: string | null;
  moTaLoiIch: string;
}

export interface KetQuaTinhThuGioHangStorefront {
  hopLe: boolean;
  danhSachLoi: string[];
  dong: DongTinhThuGioHangStorefront[];
  tamTinhGoc: number;
  giamGiaDong: number;
  tamTinhSauGiamDong: number;
  giamGiaHoaDon: number;
  khuyenMaiHoaDonApDung: {
    id: string;
    maKm: string;
    tenKm: string;
    soTienGiam: number;
  } | null;
  tongGiamGia: number;
  phiGiaoHang: number;
  mienPhiGiaoHang: boolean;
  tongThanhToan: number;
  diemTichDuKien: number;
  tienDoKhuyenMai: TienDoUuDaiStorefront | null;
  tienDoMienPhiGiao: TienDoUuDaiStorefront | null;
}

export interface ThongTinQrDonOnline {
  qrId: string;
  maQR: string;
  noiDungCK: string;
  soTien: number;
  trangThai: string;
  thoiGianHetHan: string;
}

export interface MocThoiGianDonOnline {
  buoc: 'DAT_HANG' | 'CHUAN_BI' | 'DANG_GIAO' | 'HOAN_THANH' | 'DA_HUY' | 'THANH_TOAN';
  tieuDe: string;
  moTa: string;
  thoiGian: string | null;
  daHoanThanh: boolean;
  dangHienTai: boolean;
}

export interface ChiTietDonHangOnlineView {
  id: string;
  hangHoaId: string;
  donViId: string;
  maHang: string;
  tenHang: string;
  tenDonVi: string;
  hinhAnh: string | null;
  maNhom: string;
  tenNhom: string;
  hinhAnhMacDinhNhom: string | null;
  soLuong: number;
  heSoQuyDoi: number;
  soLuongQuyDoi: number;
  donGiaGoc: number;
  tienGiamDong: number;
  thanhTien: number;
}

export interface DonHangOnlineView {
  id: string;
  maDon: string;
  hoTenNguoiNhan: string;
  soDienThoai: string;
  hinhThucNhan: HinhThucNhanOnlineType;
  diaChiGiao: string | null;
  ngayMuonNhan: string | null;
  khungGioNhan: string | null;
  ghiChu: string | null;
  phuongThucThanhToan: PhuongThucThanhToanOnlineType;
  trangThai: TrangThaiDonOnlineType;
  trangThaiThanhToan: TrangThaiThanhToanOnlineType;
  tamTinhGoc: number;
  giamGiaDong: number;
  giamGiaHoaDon: number;
  tongGiamGia: number;
  phiGiaoHang: number;
  tongThanhToan: number;
  maKhuyenMai: string | null;
  diemTichDuKien: number;
  taoLuc: string;
  xacNhanLuc: string | null;
  giaoHangLuc: string | null;
  hoanThanhLuc: string | null;
  huyLuc: string | null;
  lyDoHuy: string | null;
  hoaDonId: string | null;
  maHoaDon: string | null;
  choPhepKhachTuHuy: boolean;
  qrThanhToan: ThongTinQrDonOnline | null;
  lichSuMocThoiGian: MocThoiGianDonOnline[];
  chiTiet: ChiTietDonHangOnlineView[];
}
