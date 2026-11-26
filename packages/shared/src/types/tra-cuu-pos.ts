/**
 * @file tra-cuu-pos.ts
 * @description Kiểu dữ liệu chỉ đọc cho màn hình Tra cứu Hàng hóa & Tồn kho trên POS
 * (Tuyệt đối không chứa giá nhập, giá vốn hay lợi nhuận)
 */

export type TrangThaiTonPos = 'TAT_CA' | 'CON_HANG' | 'SAP_HET' | 'HET_HANG';

export interface NhomHangPosTraCuu {
  id: string;
  maNhom: string;
  tenNhom: string;
  hinhAnhMacDinh?: string | null;
  soSanPham: number;
}

export interface DonViPosTraCuu {
  id: string;
  maDv: string;
  tenDv: string;
  heSoQuyDoi: number;
  maVach: string;
  giaBan: number;
  laCoSo: boolean;
}

export interface LoHangPosTraCuu {
  id: string;
  maLo: string;
  soLuongTon: number;
  hanSuDung: string | null;
  trangThai: string;
}

export interface SanPhamPosTraCuu {
  id: string;
  maHang: string;
  tenHang: string;
  hinhAnh?: string | null;
  nhomHangId: string;
  maNhom?: string;
  tenNhom: string;
  hinhAnhMacDinhNhom?: string | null;
  loaiHang: string;
  donViCoSo: string;
  maVachChinh: string | null;
  trangThai: string;
  trangThaiNhom: string;
  tonToiThieu: number;
  tonKhaDung: number;
  quyDoiTonHienThi: string;
  trangThaiTon: Exclude<TrangThaiTonPos, 'TAT_CA'>;
  hanSuDungGanNhat: string | null;
  donViList: DonViPosTraCuu[];
  loHangList?: LoHangPosTraCuu[];
}

export interface KetQuaTraCuuHangHoaPos {
  danhSach: SanPhamPosTraCuu[];
  tongSo: number;
  trang: number;
  gioiHan: number;
  tongTrang: number;
  thongKe: {
    tatCa: number;
    conHang: number;
    sapHet: number;
    hetHang: number;
  };
}

