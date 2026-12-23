import type {
  DeXuatDatHangItem,
  KetQuaPhanTichDeXuatAi,
  MucDoUuTienDeXuat,
} from '@sieuthi/shared';

export type { KetQuaPhanTichDeXuatAi, MucDoUuTienDeXuat };

export interface ThongTinNguoiDungQt {
  id: string;
  maTk: string;
  hoTen: string;
  tenDangNhap: string;
  vaiTroMa: string;
  chiNhanhId: string;
  quyen?: string[];
  danhSachQuyen?: string[];
}

export interface VaiTroQt {
  id: string;
  ma: string;
  ten: string;
}

export interface NhomHangQt {
  id: string;
  maNhom: string;
  tenNhom: string;
  moTa?: string | null;
  hinhAnhMacDinh?: string | null;
  nguongAnToanMacDinh: number;
  mucCanhBao1: number;
  mucCanhBao2: number;
  soHangHoa: number;
  trangThai: string;
  daXoaLuc?: string | null;
}

export interface DonViQuyDoiQt {
  id: string;
  maDV: string;
  tenDV: string;
  heSoQuyDoi: number;
  maVach: string | null;
  giaBan: number;
  giaNhap?: number;
  laCoSo: boolean;
}

export interface HangHoaQt {
  id: string;
  maHang: string;
  tenHang: string;
  maVach: string | null;
  hinhAnh?: string | null;
  hienThiOnline?: boolean;
  loaiHang: string;
  donViCoSo: string;
  nhomHangId: string;
  maNhom?: string;
  tenNhom?: string;
  hinhAnhMacDinhNhom?: string | null;
  trangThaiNhom?: string;
  trangThai: string;
  tonToiThieu: number;
  donViQuyDoi: DonViQuyDoiQt[];
  daXoaLuc?: string | null;
}

export interface ThongKeDonOnlineQt {
  choXacNhan: number;
  dangChuanBi: number;
  dangGiao: number;
  hoanThanh: number;
  daHuy: number;
  canXuLy: number;
}

export interface DonHangOnlineTomTatQt {
  id: string;
  maDon: string;
  hoTenNguoiNhan: string;
  soDienThoai: string;
  hinhThucNhan: string;
  diaChiGiao: string | null;
  khoangCachKm?: number | null;
  viDoGiao?: number | null;
  kinhDoGiao?: number | null;
  ngayMuonNhan?: string | null;
  khungGioNhan: string | null;
  phuongThucThanhToan: string;
  trangThai: string;
  trangThaiThanhToan: string;
  tamTinhGoc: number;
  tongGiamGia: number;
  phiGiaoHang: number;
  tongThanhToan: number;
  soDongSanPham: number;
  hoaDonId: string | null;
  maHoaDon: string | null;
  taoLuc: string;
}

export interface KetQuaDanhSachDonOnlineQt {
  items: DonHangOnlineTomTatQt[];
  total: number;
  page: number;
  limit: number;
  thongKe: ThongKeDonOnlineQt;
}

export interface HangHoaNccQt {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
}

export interface NhaCungCapQt {
  id: string;
  maNcc: string;
  tenNcc: string;
  soDienThoai: string | null;
  diaChi: string | null;
  dieuKhoanTt: string | null;
  congNoHienTai: number;
  daXoaLuc?: string | null;
  hangHoaCungCap: HangHoaNccQt[];
}

export type DeXuatMuaHangQt = DeXuatDatHangItem;

export interface CongNoNccQt {
  nccId: string;
  maNcc: string;
  tenNcc: string;
  dieuKhoanTt: string | null;
  tongGhiNo: number;
  tongGhiGiam: number;
  tongTraHang?: number;
  duNoHienTai: number;
}

export interface ChiTietDonDatHangQt {
  id: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  batBuocLo: boolean;
  batBuocHanDung: boolean;
  slDeXuat: number;
  slDat: number;
  slDaNhan: number;
  slConLai: number;
  donGiaDuKien: number;
  daXemXet: boolean;
}

export interface DonDatHangQt {
  id: string;
  maDon: string;
  ngayLap: string;
  trangThai: string;
  kenhGui: string | null;
  guiLuc: string | null;
  ghiChu: string | null;
  tongTien: number;
  nccId: string;
  ncc: { id: string; maNcc: string; tenNcc: string; soDienThoai?: string | null } | null;
  nguoiLap: string;
  soPhieuNhan: number;
  /** Đã bấm "Yêu cầu bổ sung" cho đơn thiếu/lỗi */
  choPhepNhanBoSung?: boolean;
  /** Backend tính: được phép bấm Nhận hàng (chưa nhận lần nào, hoặc đã yêu cầu bổ sung & mọi phiếu trước đã đối soát) */
  coTheNhanHang?: boolean;
  chiTietList: ChiTietDonDatHangQt[];
  phieuNhanHangs: { id: string; maPhieu: string; ngayNhan: string; ketQua: string; daDoiSoat?: boolean }[];
}

export interface ChiTietPhieuNhanHangQt {
  id: string;
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  donViQuyDoi?: {
    id: string;
    maDV: string;
    tenDV: string;
    heSoQuyDoi: number;
    laCoSo: boolean;
  }[];
  loHangId: string | null;
  maLo: string | null;
  slDat: number;
  slThucNhan: number;
  slDaTra?: number;
  tonLoHienTai?: number | null;
  slConCoTheTra?: number;
  slThieu: number;
  slLoi: number;
  loaiLoi: string | null;
  laSaiHang: boolean;
  hanSuDung: string | null;
  giaNhap: number;
  /** Tổng SL NCC giao tới = SL đạt chuẩn nhập kho + SL lỗi trả ngay */
  slTongGiao?: number;
  thanhTien?: number;
}

export interface PhieuNhanHangQt {
  id: string;
  maPhieu: string;
  donDatHangId: string | null;
  maDonDat: string | null;
  trangThaiDonDat: string | null;
  nccId: string;
  tenNcc: string;
  ngayNhan: string;
  nguoiNhan: string;
  ketQua: string;
  trangThai: 'CHO_DOI_SOAT' | 'CHO_NHAP_GIA_NCC' | 'HOAN_TAT';
  tongTienNhap: number;
  daDoiSoat?: boolean;
  doiSoatLuc?: string | null;
  nguoiNhapGia?: string | null;
  nhapGiaLuc?: string | null;
  chiTietList: ChiTietPhieuNhanHangQt[];
}

export interface PhieuTraHangQt {
  id: string;
  maPhieu: string;
  phieuNhanId: string;
  maPhieuNhan: string;
  tenNcc: string;
  ngayTra: string;
  lyDo: string | null;
  trangThai: string;
  tongTienGiamNo: number;
  chiTietList: {
    id: string;
    hangHoaId: string;
    maHang: string;
    tenHang: string;
    hinhAnh?: string | null;
    hinhAnhMacDinhNhom?: string | null;
    maNhom?: string | null;
    tenNhom?: string | null;
    loHangId: string | null;
    maLo: string | null;
    soLuong: number;
    lyDoTra: string;
    donGia: number;
  }[];
}

export interface TonKhoQt {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  loaiHang: string;
  donViCoSo: string;
  tonToiThieu: number;
  tongTonCoSo: number;
  tongGiaTriTon: number;
}

export interface LoHangQt {
  id: string;
  maLo: string;
  hangHoaId: string;
  tenHang: string;
  maHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  ngayNhap: string;
  hanSuDung: string | null;
  slTon: number;
  giaNhap: number;
  mucCanhBao1: number | null;
  mucCanhBao2: number | null;
  trangThai: string;
}

export type NhomThongBaoQt =
  | 'TON_KHO'
  | 'DON_HANG'
  | 'MUA_HANG'
  | 'KHUYEN_MAI'
  | 'HE_THONG';

export type MucDoNghiemTrongQt = 'THONG_TIN' | 'CANH_BAO' | 'KHAN_CAP';

export interface CanhBaoKhoQt {
  id: string;
  loai: string;
  nhomThongBao: NhomThongBaoQt;
  mucDoNghiemTrong: MucDoNghiemTrongQt;
  tieuDe: string;
  category: 'inventory' | 'order' | 'purchase' | 'promotion' | 'system';
  severity: 'info' | 'warning' | 'critical';
  mucDo: string;
  noiDung: string;
  daXem: boolean;
  thoiGian: string;
  tenHang?: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  maLo?: string;
  soNgayConLai?: number | null;
}

export interface ThongKeThongBaoQt {
  tongChuaDoc: number;
  theoNhom: Record<NhomThongBaoQt, number>;
  byCategory: {
    inventory: number;
    order: number;
    purchase: number;
    promotion: number;
    system: number;
  };
}

export interface PhieuHuyHangQt {
  id: string;
  maPhieu: string;
  thoiGian: string;
  lyDo: string;
  chiPhiHaoHut: number;
  trangThai: string;
  nguoiLap?: string;
}

export interface KhuyenMaiQt {
  id: string;
  maKm: string;
  tenKm: string;
  loai: string;
  donViGiam: 'PHAN_TRAM' | 'SO_TIEN';
  mucGiam: number;
  mucGiamToiDa: number | null;
  loaiDieuKien: 'TAT_CA' | 'DON_TOI_THIEU';
  giaTriDonToiThieu: number;
  ngayBd: string;
  ngayKt: string;
  apDungTheoLo: boolean;
  nhomHangId?: string | null;
  tenNhom?: string | null;
  maNhom?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  hangHoaId?: string | null;
  tenHang?: string | null;
  hinhAnh?: string | null;
  trangThai: string;
  daXoaLuc?: string | null;
}

export interface KeHoachKiemKeQt {
  id: string;
  maKh: string;
  ngayBatDau: string;
  ngayKetThuc: string;
  loaiKiemKe: string;
  khuVuc?: string | null;
  nhomHangId?: string | null;
  tenNhom?: string | null;
}

export interface ChiTietDieuChinhQt {
  id: string;
  hangHoaId: string;
  loHangId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  maLo: string;
  hanSuDung: string | null;
  trangThaiLo: string | null;
  tonTruoc: number;
  tonSau: number;
  chenhLech: number;
  giaVon: number;
}

export interface PhieuDieuChinhQt {
  id: string;
  maPhieu: string;
  phieuKiemKeId?: string | null;
  maPhieuKiemKe?: string | null;
  lyDo: string;
  giaTriTruoc: number;
  giaTriSau: number;
  trangThai: string;
  nguoiLap?: string | null;
  nguoiDuyet?: string | null;
  taoLuc: string;
  chiTietList: ChiTietDieuChinhQt[];
}

export interface ChiTietPhieuKiemKeQt {
  id: string;
  hangHoaId: string;
  loHangId: string | null;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  donViCoSo: string;
  tenNhom: string | null;
  maLo: string | null;
  hanSuDung: string | null;
  trangThaiHanLo: string | null;
  soNgayConLai: number | null;
  tonHeThong: number;
  slThucTe: number;
  chenhLech: number;
  soLuongBanTrongCa?: number;
  thoiDiemDem?: string | null;
  daDem?: boolean;
  tonLyThuyetTaiThoiDiem?: number | null;
  ghiChu?: string | null;
  danhSachMaVach?: string[];
}

export interface PhieuKiemKeQt {
  id: string;
  maPhieu: string;
  loaiPhieu?: 'GIAO_CA' | 'DOT_XUAT' | string;
  caLamViecId?: string | null;
  maCa?: string | null;
  mocKetCa?: string | null;
  tongSoDong?: number;
  soDongDaDem?: number;
  soDongChenhLech?: number;
  loaiKiemKe?: string;
  khuVuc?: string | null;
  tenNhom?: string | null;
  thoiGianBatDau: string;
  chotLuc: string | null;
  trangThai: string;
  nguoiKiem?: string;
  soDong?: number;
  chiTietList?: ChiTietPhieuKiemKeQt[];
  phieuDieuChinhs?: PhieuDieuChinhQt[];
}

export interface DongDoiSoatCaQt {
  id: string;
  phuongThuc: string;
  soTienHeThong: number;
  soTienThucTe: number;
  chenhLech: number;
  lyDoGiaiTrinh: string | null;
  daXacNhan: boolean;
}

export type TrangThaiXuLyChenhLechQt =
  | 'KHONG_CHENH_LECH'
  | 'CHUA_XU_LY'
  | 'DA_TIM_DU'
  | 'DA_XAC_NHAN_CHENH_LECH';

export interface CaLamViecQt {
  id: string;
  maCa: string;
  mayId: string;
  tenNhanVien: string;
  thoiGianMo: string;
  thoiGianKet: string | null;
  quyDauCa: number;
  doanhThuTienMat: number;
  doanhThuChuyenKhoan: number;
  tongDoanhThuCa: number;
  tienMatDemDuoc: number | null;
  tienDuKien: number | null;
  tienThucTe: number | null;
  chenhLech: number | null;
  lyDoChenhLech: string | null;
  trangThaiXuLyChenhLech: TrangThaiXuLyChenhLechQt;
  ghiChuXuLyChenhLech: string | null;
  thoiGianXacNhan: string | null;
  trangThai: string;
  dongDoiSoat?: DongDoiSoatCaQt[];
  bienBanKetCa?: {
    maBb: string;
    tongDoanhThu: number;
    tongChenhLech: number;
    ghiChu: string | null;
  } | null;
}

export interface HoaDonQt {
  id: string;
  maHd: string;
  thoiGian: string;
  tenThuNgan?: string;
  tongTien: number;
  tienGiam: number;
  tienGiamVoucher: number;
  soTienPhaiTra: number;
  trangThai: string;
}

export interface KhachHangQt {
  id: string;
  maKh: string;
  hoTen: string | null;
  soDienThoai: string;
  diemHienCo: number;
  hanSuDungDiem?: string | null;
  ngaySuDungDiemCuoi?: string | null;
  trangThai: string;
  taoLuc: string;
  daXoaLuc?: string | null;
}

export interface MucVoucherQt {
  id: string;
  maMuc: string;
  soDiemCan: number;
  soTienGiam: number;
  kichHoat: boolean;
  daXoaLuc?: string | null;
}

export interface TaiKhoanQt {
  id: string;
  maTk: string;
  hoTen: string;
  tenDangNhap: string;
  soDienThoai: string | null;
  vaiTroId: string;
  vaiTroMa: string;
  vaiTroTen: string;
  trangThai: string;
  taoLuc: string;
}

export interface NhatKyHeThongQt {
  id: string;
  thoiGian: string;
  hanhDong: string;
  doiTuong: string;
  lyDo: string | null;
  mayId: string | null;
}

export interface CauHinhQt {
  nhom: string;
  tenThamSo: string;
  giaTri: string;
  kieu: string;
  moTa?: string | null;
}

export interface LanChayJobQt {
  id: string;
  tenJob: string;
  batDauLuc: string;
  ketThucLuc: string | null;
  trangThai: string;
  thongDiepLoi?: string | null;
}

export interface PhienChatbotQt {
  id: string;
  tieuDe: string;
  taoLuc: string;
  capNhatLuc: string;
}

export interface TinNhanChatbotQt {
  id: string;
  vaiTro: 'NGUOI_DUNG' | 'TRO_LY';
  noiDung: string;
  nguonXuLy?: string | null;
  taoLuc: string;
}

export interface LichSuChatbotQt {
  phienHienTai: PhienChatbotQt | null;
  danhSachPhien: PhienChatbotQt[];
  tinNhans: TinNhanChatbotQt[];
}

export interface KetQuaGuiTinNhanChatbotQt {
  phienId: string;
  tinNguoiDung: TinNhanChatbotQt;
  tinTroLy: TinNhanChatbotQt;
}

export interface CauHinhChatbotQt {
  systemPrompt: string;
  systemPromptMacDinh: string;
  thongKeCache: {
    tongLuotHoi: number;
    soLuotHitCachePhanHoi: number;
    soLuotHitCacheDuLieu: number;
    soMucCachePhanHoi: number;
    soMucCacheDuLieu: number;
    tyLeTietKiemPhanTram: number;
  };
}
