import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  DichVuThanhToan,
  GiaoDichChuanHoa,
  KetQuaTaoQrDong,
} from '../../ports/dich-vu-thanh-toan.port';

@Injectable()
export class SepayAdapter implements DichVuThanhToan {
  private readonly taiKhoan = process.env.SEPAY_TAI_KHOAN || '0909123456';
  private readonly nganHang = process.env.SEPAY_NGAN_HANG || 'MBBank';
  private readonly webhookKey =
    process.env.SEPAY_WEBHOOK_KEY || 'sepay_webhook_secret_dev_key';

  async taoQRDong(soTien: number, noiDung: string): Promise<KetQuaTaoQrDong> {
    const encodedDes = encodeURIComponent(noiDung);
    const duongDanAnhQr = `https://qr.sepay.vn/img?acc=${this.taiKhoan}&bank=${this.nganHang}&amount=${Math.round(
      soTien,
    )}&des=${encodedDes}`;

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
    const expectedHeader = `Apikey ${this.webhookKey}`;
    const actualHeader = (authorizationHeader || '').trim();

    const bufExpected = Buffer.from(expectedHeader, 'utf8');
    const bufActual = Buffer.from(actualHeader, 'utf8');

    // So sánh hằng thời gian chống timing attack (SRS 8.2)
    if (
      bufExpected.length !== bufActual.length ||
      !crypto.timingSafeEqual(bufExpected, bufActual)
    ) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Khóa xác thực Webhook SePay không hợp lệ',
      });
    }

    const maGiaoDich = String(
      body?.id || body?.referenceCode || body?.maGiaoDich || '',
    ).trim();
    const soTien = Number(body?.transferAmount ?? body?.soTien ?? 0);
    const noiDung = String(body?.content ?? body?.noiDung ?? '').trim();
    const transferType = String(
      body?.transferType ?? body?.loaiGiaoDich ?? 'in',
    ).toLowerCase();
    const loaiGiaoDich: 'VAO' | 'RA' =
      transferType === 'in' || transferType === 'vao' ? 'VAO' : 'RA';

    return {
      maGiaoDich,
      thoiGian: body?.transactionDate
        ? new Date(body.transactionDate)
        : new Date(),
      taiKhoan: String(body?.accountNumber || this.taiKhoan),
      noiDung,
      soTien: Math.round(soTien),
      loaiGiaoDich,
    };
  }
}

