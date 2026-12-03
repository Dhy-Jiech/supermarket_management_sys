/**
 * @file dich-vu-thanh-toan.port.ts
 * @description Hexagonal Port cho tích hợp cổng thanh toán QR SePay (SRS 8.2, D04)
 */

export interface GiaoDichChuanHoa {
  maGiaoDich: string;
  thoiGian: Date;
  taiKhoan: string;
  noiDung: string;
  maThanhToan?: string | null;
  moTa?: string | null;
  soTien: number;
  loaiGiaoDich: 'VAO' | 'RA';
}

export interface KetQuaTaoQrDong {
  duongDanAnhQr: string;
  taiKhoanNhan: string;
  nganHang: string;
}

export const DICH_VU_THANH_TOAN_PORT = 'DICH_VU_THANH_TOAN_PORT';

export interface DichVuThanhToan {
  taoQRDong(soTien: number, noiDung: string): Promise<KetQuaTaoQrDong>;
  layGiaoDichGanDay(tuThoiGian?: Date): Promise<GiaoDichChuanHoa[]>;
  xacThucWebhook(
    authorizationHeader: string | undefined,
    body: any,
  ): GiaoDichChuanHoa;
}

