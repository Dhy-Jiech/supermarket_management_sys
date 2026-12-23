/**
 * @file bao-cao.ts
 * @description Kiểu dữ liệu dùng chung cho hệ thống Báo cáo & Biểu đồ trực quan (4 tab, 10 nhóm chỉ tiêu)
 */

export interface BoLocBaoCao {
  tuNgay?: string;
  denNgay?: string;
}

// ============================================================================
// TAB 1: BÁN HÀNG & HIỆU SUẤT POS
// ============================================================================

export interface DiemXuHuongHoaDon {
  ngay: string;
  soHoaDon: number;
  doanhThuThuan: number;
  tongSoLuongBan: number;
  aov: number;
  upt: number;
}

export interface DoanhThuPhuongThucItem {
  phuongThuc: string;
  tenPhuongThuc: string;
  soGiaoDich: number;
  tongTien: number;
  tyTrongPhanTram: number;
}

export interface DoanhThuThuTrongTuanItem {
  thu: number; // 1 = Thứ 2 ... 7 = Chủ nhật
  tenThu: string;
  soHoaDon: number;
  doanhThu: number;
}

export interface HangBanXepHangItem {
  hangHoaId: string;
  maHang: string;
  maVach?: string | null;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  soLuongBan: number;
  doanhThu: number;
  giaVon: number;
  loiNhuanGop: number;
}

export interface TopKhuyenMaiItem {
  khuyenMaiId: string;
  maKm: string;
  tenKm: string;
  loai: string;
  soLuotDung: number;
  soHoaDon: number;
  tongTienGiam: number;
}

export interface BaoCaoBanHangHieuSuat {
  tuNgay: string;
  denNgay: string;
  chiSoHoaDon: {
    soHoaDon: number;
    doanhThuThuan: number;
    tongSoLuongBan: number;
    aov: number;
    upt: number;
  };
  xuHuongTheoNgay: DiemXuHuongHoaDon[];
  theoPhuongThuc: DoanhThuPhuongThucItem[];
  theoThuTrongTuan: DoanhThuThuTrongTuanItem[];
  ngayCaoDiem: DoanhThuThuTrongTuanItem | null;
  top: number;
  tieuChiTop: 'soLuong' | 'doanhThu';
  topBanChay: HangBanXepHangItem[];
  topBanCham: HangBanXepHangItem[];
  topKhuyenMai?: TopKhuyenMaiItem[];
}

// ============================================================================
// TAB 2: NHẬP HÀNG (PO) & GIÁ NHẬP NHÀ CUNG CẤP
// ============================================================================

export interface ThongKePoTrangThaiItem {
  trangThai: string;
  soDon: number;
  tongGiaTri: number;
}

export interface DiemXuHuongPo {
  ky: string;
  soDonPo: number;
  tongGiaTriPo: number;
}

export interface BaoCaoNhapHangNcc {
  tuNgay: string;
  denNgay: string;
  tongQuanPo: {
    tongSoDon: number;
    tongGiaTriPo: number;
    giaTriTrungBinhDon: number;
    theoTrangThai: ThongKePoTrangThaiItem[];
  };
  xuHuongPoTheoKy: DiemXuHuongPo[];
}

export interface DonViGiaNhapOption {
  id: string;
  maDv: string;
  tenDv: string;
  heSoQuyDoi: number;
  laCoSo: boolean;
}

export interface NccSoSanhGiaItem {
  nccId: string;
  maNcc: string;
  tenNcc: string;
  giaCauHinhHienTai: number;
  giaNhapGanNhat: number | null;
  soLanNhap: number;
}

export interface DiemBienDongGiaNhap {
  ngay: string;
  giaTheoNcc: Record<string, number>;
}

export interface DongLichSuGiaNhap {
  ngayNhan: string;
  maPhieu: string;
  nccId: string;
  tenNcc: string;
  giaNhapCoSo: number;
  giaNhapTheoDvt: number;
  soLuongCoSo: number;
}

export interface BaoCaoBienDongGiaNhap {
  tuNgay: string;
  denNgay: string;
  hangHoa: {
    id: string;
    maHang: string;
    tenHang: string;
    donViCoSo: string;
    donViList: DonViGiaNhapOption[];
  } | null;
  donViDangChon: DonViGiaNhapOption | null;
  danhSachNcc: NccSoSanhGiaItem[];
  chuoiThoiGian: DiemBienDongGiaNhap[];
  lichSuChiTiet: DongLichSuGiaNhap[];
}

// ============================================================================
// TAB 3: TỒN KHO & KIỂM KÊ
// ============================================================================

export interface VongQuayNhomHangItem {
  nhomHangId: string;
  tenNhom: string;
  giaVonHangBan: number;
  giaTriTonDauKy: number;
  giaTriTonCuoiKy: number;
  giaTriTonBinhQuan: number;
  vongQuay: number;
  soNgayTonKho: number | null;
}

export interface VongQuaySanPhamItem {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  tenNhom: string;
  giaVonHangBan: number;
  giaTriTonBinhQuan: number;
  giaTriTonHienTai: number;
  vongQuay: number;
  soNgayTonKho: number | null;
}

export interface DotKiemKeHaoHutItem {
  phieuId: string;
  maPhieu: string;
  ngayKiemKe: string;
  tenNhom: string;
  trangThai: string;
  slSoSach: number;
  slThucTe: number;
  chenhLechSl: number;
  giaTriSoSach: number;
  giaTriThua: number;
  giaTriThieu: number;
  giaTriChenhLechRong: number;
  tyLeHaoHutPhanTram: number;
}

export interface HaoHutKiemKeNhomItem {
  nhomHangId: string;
  tenNhom: string;
  soDot: number;
  giaTriSoSach: number;
  giaTriThua: number;
  giaTriThieu: number;
  giaTriChenhLechRong: number;
  tyLeHaoHutPhanTram: number;
}

export interface BaoCaoTonKhoKiemKe {
  tuNgay: string;
  denNgay: string;
  vongQuayTonKho: {
    soNgayTrongKy: number;
    giaVonHangBan: number;
    giaTriTonDauKy: number;
    giaTriTonCuoiKy: number;
    giaTriTonBinhQuan: number;
    vongQuay: number;
    soNgayTonKho: number | null;
    congThucGiaiThich: string;
    theoNhomHang: VongQuayNhomHangItem[];
    theoSanPham: VongQuaySanPhamItem[];
  };
  kiemKeHaoHut: {
    tongDotKiemKe: number;
    tongSlSoSach: number;
    tongSlThucTe: number;
    tongChenhLechSl: number;
    tongGiaTriSoSach: number;
    giaTriThua: number;
    giaTriThieu: number;
    giaTriChenhLechRong: number;
    tyLeHaoHutPhanTram: number;
    theoDotKiemKe: DotKiemKeHaoHutItem[];
    theoNhomHang: HaoHutKiemKeNhomItem[];
  };
}

// ============================================================================
// TAB 4: TÀI CHÍNH (LÃI / LỖ)
// ============================================================================

export type LoaiKhoanThatThoatTaiChinh =
  | 'THIEU_QUY_CA'
  | 'THUA_QUY_CA'
  | 'HUY_HANG'
  | 'HAO_HUT_KIEM_KE';

export interface KhoanThatThoatTaiChinhItem {
  id: string;
  maChungTu: string;
  loai: LoaiKhoanThatThoatTaiChinh;
  thoiGian: string;
  ngay: string;
  nhanSu: string;
  soTien: number;
  tinhVaoThatThoat: boolean;
  trangThai: string;
  lyDo: string;
  dichDieuHuong: 'ca-hoa-don' | 'kho-can-date' | 'kiem-ke';
}

export interface DiemXuHuongLaiLo {
  ngay: string;
  doanhThuGop: number;
  giamTruDoanhThu: number;
  doanhThuThuan: number;
  giaVonHangBan: number;
  loiNhuanGop: number;
  loiNhuanTuBanHang: number;
  thatThoatQuyKetCa: number;
  haoHutKho: number;
  tongThatThoat: number;
  loiNhuanRong: number;
}

export interface BaoCaoTaiChinhLaiLo {
  tuNgay: string;
  denNgay: string;
  tongHop: {
    soHoaDon: number;
    soPhieuDoiTra: number;
    doanhThuGop: number;
    tongChietKhauVaVoucher: number;
    tongHoanTra: number;
    doanhThuThuan: number;
    giaVonHangBan: number;
    loiNhuanGop: number;
    loiNhuanTuBanHang: number;
    thatThoatQuyKetCa: number;
    thatThoatQuyDaXacNhan: number;
    thatThoatQuyChoXuLy: number;
    soCaThieuQuy: number;
    tienThuaQuyDoiSoat: number;
    soCaThuaQuy: number;
    chiPhiHuyHang: number;
    haoHutKiemKe: number;
    tongHaoHutKho: number;
    tongThatThoat: number;
    loiNhuanRong: number;
    bienLoiNhuanGopPhanTram: number;
    bienLoiNhuanRongPhanTram: number;
    chuThichCongThuc: string;
  };
  xuHuongTheoNgay: DiemXuHuongLaiLo[];
  danhSachKhoanThatThoat: KhoanThatThoatTaiChinhItem[];
}

// ============================================================================
// TỔNG QUAN NHANH: PHÂN BỔ SẢN PHẨM & TỒN KHO THEO DANH MỤC
// ============================================================================

export interface PhanBoSanPhamDanhMucItem {
  nhomHangId: string;
  tenDanhMuc: string;
  soLuongSanPham: number;
  tyLePhanTram: number;
}

export interface PhanBoTonKhoDanhMucItem {
  nhomHangId: string;
  tenDanhMuc: string;
  soLuongTon: number;
  giaTriTon: number;
  soLoCanDate: number;
  soLoHetHan: number;
}


