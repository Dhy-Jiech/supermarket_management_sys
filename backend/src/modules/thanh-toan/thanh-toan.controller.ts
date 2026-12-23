import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Headers,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { ThanhToanService } from './thanh-toan.service';
import { TaoQrDto, XacNhanTayQrDto } from './dto/thanh-toan.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { CongKhai } from '../../common/decorators/cong-khai.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Thanh Toán & SePay QR (Giai đoạn 3)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class ThanhToanController {
  constructor(private readonly thanhToanService: ThanhToanService) {}

  @Post('thanh-toan/qr')
  @Quyen('ban_hang.ban')
  @ApiOperation({ summary: 'FR-TT-01: Tạo mã QR động thanh toán qua SePay' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  taoQr(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TaoQrDto,
  ) {
    return this.thanhToanService.taoQr(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      idempotencyKey,
      dto,
    );
  }

  @Get('thanh-toan/qr/:id')
  @Quyen('ban_hang.ban')
  @ApiOperation({ summary: 'FR-TT-02: Tra cứu trạng thái mã QR thanh toán' })
  layTrangThaiQr(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.thanhToanService.layTrangThaiQr(nguoiDung.chiNhanhId, id);
  }

  @Post('webhook/sepay')
  @CongKhai()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-TT-03 & SRS 8.2: Nhận Webhook biến động số dư từ SePay' })
  xuLyWebhookSepay(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.thanhToanService.xuLyWebhookSepay(authorization, body);
  }

  @Post('thanh-toan/qr/:id/xac-nhan-tay')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'FR-TT-04: Xác nhận thanh toán QR bằng tay (bắt buộc nhập lý do)',
  })
  xacNhanTayQr(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: XacNhanTayQrDto,
  ) {
    return this.thanhToanService.xacNhanTayQr(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
      dto,
    );
  }

  @Post('thanh-toan/qr/:id/huy')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-TT-05: Hủy mã QR đang chờ thanh toán' })
  huyQr(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.thanhToanService.huyQr(nguoiDung.chiNhanhId, id);
  }

  @Post('thanh-toan/qr/job-het-han')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-TT-05: Chạy job quét các mã QR hết hạn' })
  chayJobHetHanQr() {
    return this.thanhToanService.chayJobHetHanQr();
  }
}

