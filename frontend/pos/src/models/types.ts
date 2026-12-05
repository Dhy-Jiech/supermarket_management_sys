import type {
  GiamGiaTayInput,
  KhuyenMaiApDung,
  TinhTienHoaDonKetQua,
} from '@sieuthi/shared';

export type TrangThaiDongBo = 'CHO_GUI' | 'DANG_GUI' | 'DA_GUI' | 'LOI';

export type PhuongThucThanhToan = 'TIEN_MAT' | 'CHUYEN_KHOAN';

export type LoaiHangPos = 'THUONG' | 'CAN_KY' | 'COMBO' | 'DICH_VU';

export interface SanPhamPos {
  id: string;
  maHang: string;
  tenHang: string;
  tenKhongDau: string;
  maVach: string | null;
  hinhAnh?: string | null;
  loaiHang: LoaiHangPos;
  donViCoSo: string;
  nhomHangId: string;
  maNhom?: string;
  tenNhom?: string;
  hinhAnhMacDinhNhom?: string | null;
  trangThai: string;
  trangThaiSanPham?: string;
  trangThaiNhom?: string;
  daXoa: boolean;
  daXoaMem?: boolean;
  /** Tồn khả dụng còn hạn theo đơn vị cơ sở (null nếu hàng DICH_VU không quản lý tồn) */
  tonKhaDung?: number | null;
  giaCombo: number | null;
  capNhatLuc: string;
}

export interface DonViPos {
  id: string;
  hangHoaId: string;
  maDV: string;
  tenDV: string;
  heSoQuyDoi: number;
  maVach: string | null;
  giaBan: number;
  laCoSo: boolean;
  capNhatLuc: string;
}

export interface KhuyenMaiPos {
  id: string;
  maKm: string;
  tenKm: string;
  loai: 'GIAM_PHAN_TRAM' | 'GIAM_SO_TIEN' | 'HA_GIA' | 'COMBO' | 'GIAM_THEO_HOA_DON';
  donViGiam?: 'PHAN_TRAM' | 'SO_TIEN';
  mucGiam: number;
  mucGiamToiDa: number | null;
  loaiDieuKien?: 'TAT_CA' | 'DON_TOI_THIEU';
  giaTriDonToiThieu?: number;
  ngayBd: string;
  ngayKt: string;
  apDungTheoLo: boolean;
  nhomHangId?: string | null;
  hangHoaId: string | null;
  loHangId: string | null;
  trangThai: string;
  daXoa: boolean;
}

export interface CauHinhPos {
  nhom: string;
  tenThamSo: string;
  giaTri: string;
  kieu: string;
}

export interface MucVoucherPos {
  id: string;
  maMuc: string;
  soDiemCan: number;
  soTienGiam: number;
  kichHoat: boolean;
}

export interface BanChupDanhMucPos {
  capNhatDen: string;
  tonKhoMap?: Record<string, number>;
  hangHoa: SanPhamPos[];
  donVi: DonViPos[];
  khuyenMai: KhuyenMaiPos[];
  cauHinh: CauHinhPos[];
  mucVoucher: MucVoucherPos[];
}

export interface DongGioHang {
  dongId: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  loaiHang: LoaiHangPos;
  donViId: string;
  tenDonVi: string;
  heSoQuyDoi: number;
  soLuong: number;
  donGia: number;
  khuyenMaiList: KhuyenMaiApDung[];
  giamTay?: GiamGiaTayInput;
  choPhepDuoiGiaVon?: boolean;
}

export interface ThongTinKhachPos {
  id?: string;
  maKh?: string;
  soDienThoai: string;
  hoTen?: string | null;
  diemHienCo: number;
  hanSuDungDiem?: string | null;
  diemDaHetHan?: boolean;
  duDiemDoiVoucher: boolean;
  thongBao?: string;
  cacMucDoiDuoc: MucVoucherPos[];
}

export interface GiuDiemDangChon {
  giuDiemId: string;
  mucVoucherId: string;
  maMuc: string;
  soDiemCan: number;
  soTienGiam: number;
  hetHan: string;
}

export interface DonLuuTam {
  id: string;
  tenDon: string;
  taoLuc: string;
  capNhatLuc: string;
  dong: DongGioHang[];
  khachHang?: ThongTinKhachPos | null;
  giuDiem?: GiuDiemDangChon | null;
  giamTayHoaDon?: GiamGiaTayInput | null;
  xTokenDuyet?: string | null;
}

export interface ThanhToanItemPayload {
  phuongThuc: PhuongThucThanhToan;
  soTien: number;
  qrId?: string;
  tienKhachDua?: number;
}

export interface TaoHoaDonPayload {
  id: string;
  maMay: string;
  caId: string;
  thoiGian: string;
  laDongBoOffline: boolean;
  khachHang?: {
    soDienThoai: string;
    hoTen?: string;
  };
  dong: Array<{
    hangHoaId: string;
    donViId: string;
    soLuong: number;
    donGia: number;
    khuyenMaiId?: string;
  }>;
  giamTay?: GiamGiaTayInput[];
  khuyenMaiHoaDonId?: string;
  mucVoucherId?: string;
  giuDiemId?: string;
  thanhToan: ThanhToanItemPayload[];
}

export interface HangDoiHoaDon {
  uuid: string;
  maHdTam: string;
  payload: TaoHoaDonPayload;
  xTokenDuyet?: string | null;
  soTienPhaiTra: number;
  tenKhach?: string | null;
  trangThai: TrangThaiDongBo;
  soLanThu: number;
  lanThuTiepTheoLuc: number;
  loiCuoi?: string | null;
  taoLuc: string;
}

export interface KiemKeNhapItem {
  id: string;
  phieuKiemKeId: string;
  hangHoaId: string;
  loHangId?: string;
  slThucTe: number;
  thoiGianDem: string;
  daDongBo: boolean;
}

export interface NhatKyPosItem {
  id: string;
  loai: 'XOA_MON' | 'HUY_DON_LUU_TAM' | 'IN_LAI';
  hangHoaId?: string;
  soLuong?: number;
  nguoiThucHien: string;
  thoiGian: string;
  lyDo?: string;
  mayId: string;
  daDongBo: boolean;
}

export interface ThongTinNguoiDungPos {
  id: string;
  maTk?: string;
  hoTen: string;
  tenDangNhap: string;
  vaiTro?: string;
  vaiTroMa: string;
  chiNhanhId?: string;
  quyen?: string[];
  danhSachQuyen?: string[];
}

export interface CaLamViecPos {
  id: string;
  maCa?: string;
  mayId: string;
  thoiGianMo: string;
  quyDauCa: number;
  trangThai: 'DANG_MO' | 'CHO_XAC_NHAN' | 'DA_KET';
  caChoXacNhan?: {
    id: string;
    maCa: string;
    thoiGianMo: string;
  } | null;
}

export interface KetQuaQrPos {
  id: string;
  maQR: string;
  noiDungCK: string;
  soTien: number;
  trangThai: 'CHO_THANH_TOAN' | 'XAC_NHAN_TU_DONG' | 'XAC_NHAN_TAY' | 'HET_HAN' | 'DA_HUY';
  thoiGianHetHan: string;
  maGiaoDich?: string | null;
  tuDong?: boolean;
  hoaDonId?: string | null;
  maHoaDon?: string | null;
}

export interface DuLieuInHoaDon {
  maHd: string;
  thoiGian: string;
  banInLai: boolean;
  laOffline: boolean;
  tenNhanVien: string;
  tenKhachHang?: string | null;
  dongHang: Array<{
    tenHang: string;
    tenDonVi: string;
    soLuong: number;
    donGia: number;
    thanhTien: number;
  }>;
  tongTienHang: number;
  tienGiam: number;
  tienGiamVoucher: number;
  soTienPhaiTra: number;
  thanhToan: Array<{
    phuongThuc: PhuongThucThanhToan;
    soTien: number;
    tienKhachDua?: number;
    tienThoiLai?: number;
  }>;
  thongTinDiem?: {
    diemTich: number;
    diemDaDung: number;
    tongDiem: number;
    thongBaoDoiDiem?: string;
  } | null;
}

export interface KetQuaTinhGioHang {
  chiTiet: TinhTienHoaDonKetQua;
  coGiamTay: boolean;
}

export interface NhomHangPos {
  id: string;
  ma_nhom: string;
  ten_nhom: string;
  kieu_kiem_ke?: 'NHANH' | 'CHI_TIET';
}

export interface KeHoachKiemKePos {
  id: string;
  ma_kh: string;
  loai_kiem_ke: 'NHANH' | 'CHI_TIET';
  khu_vuc?: string | null;
  nhom_hang?: { id: string; ten_nhom: string } | null;
}

export interface DongKiemKePos {
  id: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  maVach: string | null;
  danhSachMaVach?: string[];
  nhomHangId?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  loHangId: string | null;
  maLo: string | null;
  hanSuDung: string | null;
  trangThaiHanLo?: string | null;
  soNgayConLai?: number | null;
  slSoSach: number;
  slThucTe: number;
  chenhLech: number;
  ghiChu: string;
}

export interface KetQuaBienDongLoKiemKe {
  loHangId: string;
  maLo: string;
  hanSuDung?: string | null;
  trangThaiLo?: string | null;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  tonTruoc: number;
  tonSau: number;
  chenhLech: number;
}

export interface PhieuKiemKePos {
  id: string;
  maPhieu: string;
  trangThai: string;
  loaiKiemKe: 'NHANH' | 'CHI_TIET';
  nhomHangId?: string | null;
  tenNhom?: string | null;
  khuVuc?: string | null;
  chotLuc: string;
  dong: DongKiemKePos[];
}

export type NhomHangKiemThu = 'THUC_PHAM' | 'GIA_DUNG' | 'RAU_CU';

export type TrangThaiDichVuAi =
  | 'CHUA_KHOI_CHAY'
  | 'DANG_KHOI_DONG'
  | 'DANG_WARMUP'
  | 'SAN_SANG'
  | 'KHONG_KHA_DUNG';

export interface ThongTinTrangThaiAi {
  trangThai: TrangThaiDichVuAi;
  url: string;
  duongDanThucThi: string | null;
  daTuKhoiChay: boolean;
  modelLoaded: boolean;
  faissVectors: number;
  patchcoreBanks: number;
  thoiGianWarmupMs: number | null;
  thongBao: string;
  capNhatLuc: string;
}

export type CheDoPhanHoiAi =
  | 'reward_correct'
  | 'penalize_false_positive'
  | 'penalize_missed_defect';

export interface ChiTietPhatHienAi {
  productKey: string | null;
  name: string;
  simScore: number;
  isDefective: boolean;
  yoloDefects: string[];
  anomalyScore: number;
  threshold: number;
  heatmapImage?: string;
}

export interface ChiTietTieuChi {
  maTieuChi: string;
  tenTieuChi: string;
  trongSo: number; // 0.00 -> 1.00 (Tổng trọng số = 1.0)
  diemSo: number; // 0.00 -> 1.00
  nguongToiThieu: number;
  datYeuCau: boolean;
  ghiChu?: string;
}

export interface KetQuaKiemThuPos {
  nhomHang: NhomHangKiemThu;
  diemTongHop: number; // 0.00 -> 1.00
  nguongDat: number; // 0.85, 0.80, 0.75
  ketLuan: 'DAT' | 'LOI';
  khongPhatHienVatThe?: boolean;
  lyDoLoi?: string[];
  nhanDien?: {
    tenSanPhanGoiY?: string;
    maHangGoiY?: string;
    maVachPhatHien?: string;
    doTinCayNhanDien: number;
  };
  tieuChi: ChiTietTieuChi[];
  anhKhoanhVung?: string; // Annotated DataURL trả về từ AI server
  chiTietPhatHien?: ChiTietPhatHienAi[];
  nguonKetQua: 'AI_SERVICE' | 'GIA_LAP_MOCK';
  thoiGianXuLyMs: number;
  khungHinhChup?: string; // DataURL base64
}


