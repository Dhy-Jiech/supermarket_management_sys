import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  DichVuThanhToan,
  GiaoDichChuanHoa,
  KetQuaTaoQrDong,
} from '../../ports/dich-vu-thanh-toan.port';

@Injectable()
export class SepayAdapter implements DichVuThanhToan {
  private readonly logger = new Logger(SepayAdapter.name);

  private get taiKhoan(): string {
    return (process.env.SEPAY_TAI_KHOAN || '0909123456').trim();
  }

  private get nganHang(): string {
    return (process.env.SEPAY_NGAN_HANG || 'MBBank').trim();
  }

  private get webhookKey(): string {
    return (
      process.env.SEPAY_WEBHOOK_KEY || 'sepay_webhook_secret_dev_key'
    ).trim();
  }

  async taoQRDong(soTien: number, noiDung: string): Promise<KetQuaTaoQrDong> {
    const template = (process.env.VIETQR_TEMPLATE ?? 'compact').trim();
    const params = new URLSearchParams({
      bank: this.nganHang,
      acc: this.taiKhoan,
      amount: String(Math.round(soTien)),
      des: noiDung,
      ...(template ? { template } : {}),
    });
    const duongDanAnhQr = `https://vietqr.app/img?${params.toString()}`;

    return {
      duongDanAnhQr,
      taiKhoanNhan: this.taiKhoan,
      nganHang: this.nganHang,
    };
  }

  async layGiaoDichGanDay(_tuThoiGian?: Date): Promise<GiaoDichChuanHoa[]> {
    // Dùng cho chế độ Polling khi kiểm thử (D04)
    return [];
  }

  xacThucWebhook(
    authorizationHeader: string | undefined,
    body: any,
  ): GiaoDichChuanHoa {
    const actualHeader = (authorizationHeader || '').trim();
    const expectedKey = this.webhookKey;

    // Hỗ trợ linh hoạt tiền tố "Apikey <key>" (không phân biệt hoa/thường) hoặc "Bearer <key>"
    const match = /^(?:apikey|bearer)\s+(.+)$/i.exec(actualHeader);
    const actualKey = match ? match[1].trim() : '';

    const bufExpected = Buffer.from(expectedKey, 'utf8');
    const bufActual = Buffer.from(actualKey, 'utf8');

    // So sánh hằng thời gian chống timing attack (SRS 8.2)
    if (
      !actualKey ||
      bufExpected.length !== bufActual.length ||
      !crypto.timingSafeEqual(bufExpected, bufActual)
    ) {
      const scheme = actualHeader ? actualHeader.split(/\s+/)[0] : '(trống)';
      const chiTietDev =
        process.env.NODE_ENV !== 'production'
          ? `, headerNhan="${actualHeader}"`
          : '';
      this.logger.warn(
        `Từ chối Webhook SePay (401): scheme=${scheme}, độ dài key nhận=${bufActual.length}, độ dài SEPAY_WEBHOOK_KEY=${bufExpected.length}${chiTietDev}`,
      );
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Khóa xác thực Webhook SePay không hợp lệ',
      });
    }

    const maGdGoc = String(
      body?.id ?? body?.referenceCode ?? body?.maGiaoDich ?? '',
    ).trim();
    const maGiaoDich =
      maGdGoc ||
      `SEPAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const soTien = Number(body?.transferAmount ?? body?.soTien ?? 0);
    const maThanhToan = String(body?.code ?? '').trim() || null;
    const noiDungGoc = String(body?.content ?? body?.noiDung ?? '').trim();
    const moTa = String(body?.description ?? '').trim() || null;
    const noiDung = noiDungGoc || maThanhToan || moTa || '';
    const transferType = String(
      body?.transferType ?? body?.loaiGiaoDich ?? 'in',
    ).toLowerCase();
    const loaiGiaoDich: 'VAO' | 'RA' =
      transferType === 'in' || transferType === 'vao' ? 'VAO' : 'RA';

    this.logger.log(
      `[SePay Webhook] Xác thực OK | maGD=${maGiaoDich} | loai=${loaiGiaoDich} | soTien=${Math.round(soTien)} | code="${maThanhToan ?? ''}" | content="${noiDung}"`,
    );

    return {
      maGiaoDich,
      thoiGian: body?.transactionDate
        ? new Date(body.transactionDate)
        : new Date(),
      taiKhoan: String(body?.accountNumber || this.taiKhoan),
      noiDung,
      maThanhToan,
      moTa,
      soTien: Math.round(soTien),
      loaiGiaoDich,
    };
  }
}

