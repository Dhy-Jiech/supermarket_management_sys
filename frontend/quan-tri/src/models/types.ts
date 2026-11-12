export interface ThongTinNguoiDungQt {
  id: string;
  maTk: string;
  hoTen: string;
  tenDangNhap: string;
  vaiTroMa: string;
  chiNhanhId: string;
  quyen: string[];
}

export interface NhomHangQt {
  id: string;
  maNhom: string;
  tenNhom: string;
  nguongAnToanMacDinh: number;
  trangThai: string;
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
  nhomHang?: { id: string; tenNhom: string };
  trangThai: string;
  nguongAnToan?: number;
  donViQuyDoi?: DonViQuyDoiQt[];
}

export interface NhaCungCapQt {
  id: string;
  maNcc: string;
  tenNcc: string;
  soDienThoai: string | null;
  diaChi: string | null;
  congNoHienTai: number;
  trangThai: string;
}

export interface LoHangQt {
  id: string;
  maLo: string;
  hangHoaId: string;
  hangHoa?: { id: string; maHang: string; tenHang: string; donViCoSo: string };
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
  loaiCanhBao: string;
  mucDo: string;
  tieuDe: string;
  noiDung: string;
  daXem: boolean;
  taoLuc: string;
  loHangId?: string | null;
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
}

export interface CaLamViecQt {
  id: string;
  mayId: string;
  nguoiMo?: { hoTen: string; tenDangNhap: string };
  thoiGianMo: string;
  thoiGianDong: string | null;
  quyDauCa: number;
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
}

export interface MucVoucherQt {
  id: string;
  maMuc: string;
  soDiemCan: number;
  soTienGiam: number;
  kichHoat: boolean;
}

export interface TaiKhoanQt {
  id: string;
  maTk: string;
  hoTen: string;
  tenDangNhap: string;
  vaiTro?: { id: string; ma: string; ten: string };
  trangThai: string;
  biKhoaDen: string | null;
}

export interface CauHinhQt {
  nhom: string;
  tenThamSo: string;
  giaTri: string;
  kieu: string;
  moTa?: string | null;
}

