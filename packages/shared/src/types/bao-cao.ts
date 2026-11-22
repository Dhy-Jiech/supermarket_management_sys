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

export interface DoanhThuKhungGioItem {
  gio: number;
  nhanGio: string;
  soHoaDon: number;
  doanhThu: number;
}

export interface DoanhThuThuTrongTuanItem {
  thu: number; // 1 = Thứ 2 ... 7 = Chủ nhật
  tenThu: string;
  soHoaDon: number;
  doanhThu: number;
}

export interface OHeatmapThuGio {
  thu: number;
  tenThu: string;
  gio: number;
  soHoaDon: number;
  doanhThu: number;
}

export interface HangBanXepHangItem {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  soLuongBan: number;
  doanhThu: number;
  giaVon: number;
  loiNhuanGop: number;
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
  theoKhungGio: DoanhThuKhungGioItem[];
  gioCaoDiem: DoanhThuKhungGioItem | null;
  theoThuTrongTuan: DoanhThuThuTrongTuanItem[];
  ngayCaoDiem: DoanhThuThuTrongTuanItem | null;
  heatmapThuGio: OHeatmapThuGio[];
  top: number;
  tieuChiTop: 'soLuong' | 'doanhThu';
  topBanChay: HangBanXepHangItem[];
  topBanCham: HangBanXepHangItem[];
}

// ============================================================================
// TAB 2: NHẬP HÀNG (PO) & NHÀ CUNG CẤP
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

export interface HieuSuatGiaoHangNccItem {
  nccId: string;
  maNcc: string;
  tenNcc: string;
  tongPhieuNhan: number;
  soPhieuCoDonDat: number;
  soPhieuDungHan: number;
  tyLeDungHanPhanTram: number;
  tongSlDat: number;
  tongSlThucNhan: number;
  tyLeGiaoDuPhanTram: number;
  tongSlLoiVaTra: number;
  tyLeHangLoiPhanTram: number;
  tongGiaTriNhap: number;
}

export interface BaoCaoNhapHangNcc {
  tuNgay: string;
  denNgay: string;
  soNgayGiaoChuan: number;
  ghiChuCongThucDungHan: string;
  tongQuanPo: {
    tongSoDon: number;
    tongGiaTriPo: number;
    giaTriTrungBinhDon: number;
    theoTrangThai: ThongKePoTrangThaiItem[];
  };
  xuHuongPoTheoKy: DiemXuHuongPo[];
  hieuSuatNcc: HieuSuatGiaoHangNccItem[];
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

export interface DiemXuHuongLaiLo {
  ngay: string;
  doanhThuGop: number;
  giamTruDoanhThu: number;
  doanhThuThuan: number;
  giaVonHangBan: number;
  loiNhuanGop: number;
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
    loiNhuanRong: number;
    bienLoiNhuanGopPhanTram: number;
    bienLoiNhuanRongPhanTram: number;
    chuThichCongThuc: string;
  };
  xuHuongTheoNgay: DiemXuHuongLaiLo[];
}

