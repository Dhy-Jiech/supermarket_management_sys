/**
 * @file mua-hang.ts
 * @description Kiểu dữ liệu dùng chung cho luồng Mua hàng, Nhận hàng, Đối soát & Nhập giá NCC sau đối soát
 */

import type { TrangThaiPhieuNhan } from '../constants/enums.js';

export interface GanHangHoaNccPayload {
  hangHoaIds: string[];
}

export interface DongDonDatHangPayload {
  hangHoaId: string;
  donViId?: string;
  slDat: number;
  slDeXuat?: number;
  daXemXet?: boolean;
}

export interface TaoDonDatHangPayload {
  nccId: string;
  ghiChu?: string;
  chiTietList: DongDonDatHangPayload[];
}

export interface DongNhanHangPayload {
  hangHoaId: string;
  donViId?: string;
  slDat?: number;
  slThucNhan: number;
  slLoi?: number;
  loaiLoi?: 'HONG' | 'LOI';
  maLo?: string;
  hanSuDung?: string;
  mucCanhBao1?: number;
  mucCanhBao2?: number;
}

export interface TaoPhieuNhanHangPayload {
  donDatHangId?: string;
  nccId: string;
  chiTietList: DongNhanHangPayload[];
}

export interface DongChotDoiSoatPayload {
  chiTietId?: string;
  hangHoaId: string;
  slThucNhan: number;
  slLoi?: number;
  loaiLoi?: 'HONG' | 'LOI';
  maLo?: string;
  hanSuDung?: string;
}

export interface ChotDoiSoatPhieuNhanPayload {
  chiTietList?: DongChotDoiSoatPayload[];
}

export interface DongNhapGiaPhieuNhanPayload {
  chiTietId: string;
  donViId?: string;
  /** Đơn giá NCC báo theo ĐVT đã chọn (đồng >= 0) */
  donGia?: number;
  /** Thành tiền dòng NCC báo (đồng >= 0) — hệ thống tự chia ngược ra đơn giá cơ sở */
  thanhTien?: number;
}

export interface NhapGiaPhieuNhanPayload {
  chiTietList: DongNhapGiaPhieuNhanPayload[];
  /** Bắt buộc true nếu Quản lý chủ động mở sửa lại giá của phiếu đã HOAN_TAT */
  choPhepCapNhatLai?: boolean;
  ghiChu?: string;
}

export interface KetQuaNhapGiaPhieuNhan {
  phieuNhanId: string;
  maPhieu: string;
  trangThai: TrangThaiPhieuNhan;
  tongTienHangDat: number;
  chenhLechCongNo: number;
  nhapGiaLuc: string;
  nguoiNhapGia: string;
  thongDiep: string;
}

export type MucDoUuTienDeXuat = 'KHAN_CAP' | 'NEN_NHAP' | 'THEO_DOI';

export type HanhDongDeXuatNhap =
  | 'TANG_DU_TRU'
  | 'GIU_NGUYEN'
  | 'GIAM_NHAP'
  | 'TAM_NGUNG';

export interface TinTucThiTruongItem {
  tieuDe: string;
  lienKet: string;
  nguon?: string | null;
  ngayDang?: string | null;
  thuongHieu?: string | null;
}

export interface TomTatBoiCanhAi {
  khuVuc?: string;
  thoiTiet?: string | null;
  nguonThoiTiet?: string | null;
  tinTucNoiBat?: string[];
  tinTucChiTiet?: TinTucThiTruongItem[];
  ghiChuQuanLy?: string | null;
  nhanDinhTongQuan?: string | null;
}

export interface DonViDeXuatOption {
  id: string;
  tenDv: string;
  heSoQuyDoi: number;
  laCoSo: boolean;
  giaNhap: number;
}

export interface DeXuatDatHangItem {
  hangHoaId: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  hinhAnhMacDinhNhom?: string | null;
  maNhom?: string | null;
  tenNhom?: string | null;
  donViCoSo: string;
  tonHienTai: number;
  /** Tồn khả dụng thực tế có thể bán kịp trước HSD trong chu kỳ dự trữ (FEFO) */
  tonKhaDungBanKip?: number;
  /** Số lượng tồn có nguy cơ hết hạn không kịp bán trong chu kỳ dự trữ */
  soLuongRuiRoHetHan?: number;
  /** Hạn sử dụng gần nhất (YYYY-MM-DD) của lô đang bán */
  hsdGanNhat?: string | null;
  /** Số ngày còn lại tới HSD gần nhất (>= 0) */
  soNgayConLaiHsdGanNhat?: number | null;
  /** Vòng đời HSD ước tính (ngày) đối với hàng có hạn sử dụng */
  vongDoiHsdNgay?: number | null;
  /** Chu kỳ dự trữ thực tế sau khi giới hạn theo vòng đời HSD (nếu hàng hạn ngắn) */
  soNgayDuTruHieuLuc?: number;
  tonToiThieu: number;
  dangDatChuaNhan: number;
  soLuongCanDate: number;
  tocDoBanNgay: number;
  tocDoBan7Ngay: number;
  xuHuongBan: 'TANG' | 'GIAM' | 'ON_DINH';
  soNgayTonConLai: number | null;
  soNgayDuTru: number;
  /** Giữ tương thích ngược: bằng soLuongCoSoTuongUng */
  slDeXuat: number;
  tieuThuTrungBinhNgay: number;
  thoiGianGiaoNgay: number;
  donGiaUocTinh: number;
  uomDeXuatId?: string;
  uomDeXuat: string;
  heSoQuyDoiUom: number;
  soLuongUomDeXuat: number;
  soLuongCoSoTuongUng: number;
  danhSachUom: DonViDeXuatOption[];
  mucDoUuTien: MucDoUuTienDeXuat;
  /** Khuyến nghị hành động từ AI khi kết hợp yếu tố bên ngoài (thời tiết, tin tức, phốt thương hiệu) */
  hanhDongDeXuat?: HanhDongDeXuatNhap;
  /** Tóm tắt yếu tố bên ngoài tác động trực tiếp đến sản phẩm này (nếu có) */
  yeuToBenNgoai?: string | null;
  lyDoDeXuat: string;
  nguonDeXuat: 'AI_AGENT' | 'CONG_THUC_NOI_BO';
}

export interface KetQuaPhanTichDeXuatAi {
  nguonPhanTich: 'AI_AGENT' | 'CONG_THUC_NOI_BO';
  moTaNguon: string;
  thoiGianPhanTich: string;
  soNgayDuTru: number;
  tomTatBoiCanh?: TomTatBoiCanhAi;
  danhSach: DeXuatDatHangItem[];
}

