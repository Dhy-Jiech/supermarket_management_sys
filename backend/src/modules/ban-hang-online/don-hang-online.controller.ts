import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { BanHangOnlineService } from './ban-hang-online.service';
import {
  CapNhatTrangThaiDonOnlineDto,
  XacNhanThanhToanTayDonOnlineDto,
} from './dto/ban-hang-online.dto';

@ApiTags('Quản trị Đơn hàng Online')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, QuyenGuard)
@Controller('don-hang-online')
export class DonHangOnlineController {
  constructor(private readonly banHangOnlineService: BanHangOnlineService) {}

  @Get('thong-ke-nhanh')
  @Quyen('don_online.xu_ly')
  @ApiOperation({ summary: 'Số lượng đơn hàng online đang chờ xử lý để hiển thị badge Sidebar' })
  layThongKeNhanh(@Req() req: any) {
    return this.banHangOnlineService.layThongKeNhanhQuanTri(req.user.chiNhanhId);
  }

  @Get()
  @Quyen('don_online.xu_ly')
  @ApiOperation({ summary: 'Danh sách đơn hàng đặt từ Website Online kèm bộ lọc trạng thái và tìm kiếm' })
  layDanhSach(
    @Req() req: any,
    @Query('trangThai') trangThai?: string,
    @Query('trangThaiThanhToan') trangThaiThanhToan?: string,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.banHangOnlineService.layDanhSachDonQuanTri(req.user.chiNhanhId, {
      trangThai,
      trangThaiThanhToan,
      tuKhoa,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get(':id')
  @Quyen('don_online.xu_ly')
  @ApiOperation({ summary: 'Xem chi tiết đơn hàng online' })
  layChiTiet(@Req() req: any, @Param('id') id: string) {
    return this.banHangOnlineService.layChiTietDonQuanTri(req.user.chiNhanhId, id);
  }

  @Patch(':id/trang-thai')
  @Quyen('don_online.xu_ly')
  @ApiOperation({
    summary:
      'Chuyển trạng thái đơn online (Xác nhận chuẩn bị -> Đang giao -> Hoàn thành [trừ kho FEFO + tạo HoaDon ONLINE] / Hủy đơn)',
  })
  chuyenTrangThai(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: CapNhatTrangThaiDonOnlineDto,
  ) {
    return this.banHangOnlineService.chuyenTrangThaiDonQuanTri(
      req.user.chiNhanhId,
      req.user.sub || req.user.id,
      req.user.vaiTroMa || req.user.vaiTro || 'NHAN_VIEN',
      id,
      dto,
    );
  }

  @Post(':id/xac-nhan-thanh-toan')
  @Quyen('don_online.xu_ly')
  @ApiOperation({ summary: 'Xác nhận thủ công đã nhận tiền chuyển khoản cho đơn SEPAY_QR (bắt buộc nhập lý do)' })
  xacNhanThanhToanTay(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: XacNhanThanhToanTayDonOnlineDto,
  ) {
    return this.banHangOnlineService.xacNhanThanhToanTayDonOnline(
      req.user.chiNhanhId,
      req.user.sub || req.user.id,
      id,
      dto,
    );
  }
}

