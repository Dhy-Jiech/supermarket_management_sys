import {
  Controller,
  Get,
  Post,
  Delete,
  ConflictException,
  Param,
  Query,
  Body,
  Headers,
  Req,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { Request } from 'express';
import { BanHangService } from './ban-hang.service';
import {
  TaoHoaDonDto,
  KiemTraTruocThanhToanDto,
  TaoPhieuDoiTraDto,
  HuyHoaDonDto,
  GhiSuKienPosDto,
} from './dto/ban-hang.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Bán Hàng, Đổi Trả & POS (Giai đoạn 3)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class BanHangController {
  constructor(private readonly banHangService: BanHangService) {}

  @Get('pos/danh-muc')
  @ApiOperation({
    summary: 'FR-DM-08: Bản chụp tăng dần danh mục, đơn vị, khuyến mãi, cấu hình cho máy POS',
  })
  layDanhMucPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('capNhatSau') capNhatSau?: string,
  ) {
    return this.banHangService.layDanhMucPos(nguoiDung.chiNhanhId, capNhatSau);
  }

  @Post('hoa-don/kiem-tra-truoc')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Kiểm tra hợp lệ giỏ hàng, ca, khuyến mãi và tồn kho FEFO khả dụng TRƯỚC khi mở thanh toán Tiền mặt / sinh QR SePay',
  })
  kiemTraTruocThanhToan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: KiemTraTruocThanhToanDto,
  ) {
    return this.banHangService.kiemTraTruocThanhToan(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      dto,
    );
  }

  @Post('hoa-don')
  @Quyen('ban_hang.ban')
  @ApiOperation({
    summary: 'FR-BH-02: Chốt hóa đơn bán hàng (trừ kho FEFO, kiểm giá vốn, giảm giá tay CQ-02, tích/đổi điểm)',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  taoHoaDon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Req() req: Request & { nguoiDuyetId?: string },
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TaoHoaDonDto,
  ) {
    return this.banHangService.taoHoaDon(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      req.nguoiDuyetId,
      idempotencyKey,
      dto,
    );
  }

  @Post('hoa-don/:id/in-lai')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'FR-BH-06: In lại hóa đơn (tăng so_lan_in, trả chữ Bản in lại, không tạo doanh thu mới)',
  })
  inLaiHoaDon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.banHangService.inLaiHoaDon(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
    );
  }

  @Post('nhat-ky/su-kien-pos')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'FR-BH-05: Ghi nhật ký các sự kiện tại máy POS (XOA_MON, HUY_DON_LUU_TAM, IN_LAI)',
  })
  ghiSuKienPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: GhiSuKienPosDto,
  ) {
    return this.banHangService.ghiSuKienPos(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      dto,
    );
  }

  @Get('hoa-don')
  @ApiOperation({
    summary:
      'FR-BH-07: Danh sách hóa đơn (hỗ trợ lọc theo ngày/tháng/năm chuẩn UTC+7 hoặc tuNgay/denNgay)',
  })
  layDanhSachHoaDon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('caId') caId?: string,
    @Query('khachHangId') khachHangId?: string,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('loaiLoc') loaiLoc?: 'NGAY' | 'THANG' | 'NAM',
    @Query('ngay') ngay?: string,
    @Query('thang') thang?: string,
    @Query('nam') nam?: string,
  ) {
    return this.banHangService.layDanhSachHoaDon(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      { caId, khachHangId, tuNgay, denNgay, loaiLoc, ngay, thang, nam },
    );
  }

  @Get('hoa-don/tra-cuu')
  @ApiOperation({
    summary: 'FR-DT-01: Tra cứu hóa đơn gốc để đổi trả theo mã hóa đơn hoặc số điện thoại khách',
  })
  traCuuHoaDonGoc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('ma') ma?: string,
    @Query('soDienThoai') soDienThoai?: string,
  ) {
    return this.banHangService.traCuuHoaDonGoc(
      nguoiDung.chiNhanhId,
      ma,
      soDienThoai,
    );
  }

  @Get('hoa-don/:id')
  @ApiOperation({ summary: 'FR-BH-07: Xem chi tiết hóa đơn' })
  layChiTietHoaDon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.banHangService.layChiTietHoaDon(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      id,
    );
  }

  @Post('phieu-doi-tra')
  @Quyen('hoa_don.huy_doi_tra_duyet')
  @ApiOperation({
    summary: 'FR-DT-02 (D17, D18): Lập phiếu đổi trả hàng hóa (yêu cầu Quản lý hoặc X-Token-Duyet)',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  taoPhieuDoiTra(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Req() req: Request & { nguoiDuyetId?: string },
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TaoPhieuDoiTraDto,
  ) {
    return this.banHangService.taoPhieuDoiTra(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      req.nguoiDuyetId,
      idempotencyKey,
      dto,
    );
  }

  @Post('hoa-don/:id/huy')
  @HttpCode(HttpStatus.OK)
  @Quyen('hoa_don.huy_doi_tra_duyet')
  @ApiOperation({
    summary: 'FR-DT-03: Hủy hóa đơn đã thanh toán (đảo tồn kho, hoàn/thu hồi điểm, bắt buộc lý do)',
  })
  huyHoaDon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Req() req: Request & { nguoiDuyetId?: string },
    @Param('id') id: string,
    @Body() dto: HuyHoaDonDto,
  ) {
    const nguoiThucHien = req.nguoiDuyetId || nguoiDung.id;
    return this.banHangService.huyHoaDon(
      nguoiDung.chiNhanhId,
      nguoiThucHien,
      id,
      dto,
    );
  }

  @Delete('hoa-don/:id')
  @ApiOperation({ summary: 'Chặn xóa hóa đơn bán hàng bất biến (SRS 1.4 & 8.1)' })
  xoaHoaDon(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }

  @Delete('phieu-doi-tra/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu đổi trả bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuDoiTra(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }
}
