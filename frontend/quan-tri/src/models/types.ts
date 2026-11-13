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
  nguongAnToanMacDinh: number;
  mucCanhBao1: number;
  mucCanhBao2: number;
  soHangHoa: number;
  daXoaLuc?: string | null;
}

export interface DonViQuyDoiQt {
  id: string;
  maDV: string;
  tenDV: string;
  heSoQuyDoi: number;
  maVach: string | null;
  giaBan: number;
  laCoSo: boolean;
}

export interface HangHoaQt {
  id: string;
  maHang: string;
  tenHang: string;
  maVach: string | null;
  loaiHang: string;
  donViCoSo: string;
  nhomHangId: string;
  tenNhom?: string;
  trangThai: string;
  tonToiThieu: number;
  donViQuyDoi: DonViQuyDoiQt[];
  daXoaLuc?: string | null;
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
}

export interface DeXuatMuaHangQt {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  donViCoSo: string;
  tonHienTai: number;
  tonToiThieu: number;
  slDeXuat: number;
  donGiaUocTinh: number;
}

export interface CongNoNccQt {
  nccId: string;
  maNcc: string;
  tenNcc: string;
  dieuKhoanTt: string | null;
  tongGhiNo: number;
  tongGhiGiam: number;
  duNoHienTai: number;
}

export interface TonKhoQt {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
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
  donViCoSo: string;
  ngayNhap: string;
  hanSuDung: string | null;
  slTon: number;
  giaNhap: number;
  mucCanhBao1: number | null;
  mucCanhBao2: number | null;
  trangThai: string;
}

export interface CanhBaoKhoQt {
  id: string;
  loai: string;
  mucDo: string;
  noiDung: string;
  daXem: boolean;
  thoiGian: string;
  tenHang?: string;
  maLo?: string;
  soNgayConLai?: number | null;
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
  mucGiam: number;
  mucGiamToiDa: number | null;
  ngayBd: string;
  ngayKt: string;
  apDungTheoLo: boolean;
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
  tenNhom?: string | null;
}

export interface PhieuKiemKeQt {
  id: string;
  maPhieu: string;
  thoiGianBatDau: string;
  chotLuc: string | null;
  trangThai: string;
  nguoiKiem?: string;
}

export interface PhieuDieuChinhQt {
  id: string;
  maPhieu: string;
  lyDo: string;
  giaTriTruoc: number;
  giaTriSau: number;
  trangThai: string;
  taoLuc: string;
}

export interface CaLamViecQt {
  id: string;
  maCa: string;
  mayId: string;
  tenNhanVien: string;
  thoiGianMo: string;
  thoiGianKet: string | null;
  quyDauCa: number;
  tienMatDemDuoc: number | null;
  trangThai: string;
}

export interface HoaDonQt {
  id: string;
  maHd: string;
  thoiGian: string;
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
