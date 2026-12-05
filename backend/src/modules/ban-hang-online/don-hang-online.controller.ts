import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  NguoiDungHienTai,
  type ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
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
  layThongKeNhanh(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.banHangOnlineService.layThongKeNhanhQuanTri(nguoiDung.chiNhanhId);
  }

  @Get()
  @Quyen('don_online.xu_ly')
  @ApiOperation({ summary: 'Danh sách đơn hàng đặt từ Website Online kèm bộ lọc trạng thái và tìm kiếm' })
  layDanhSach(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('trangThai') trangThai?: string,
    @Query('trangThaiThanhToan') trangThaiThanhToan?: string,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.banHangOnlineService.layDanhSachDonQuanTri(nguoiDung.chiNhanhId, {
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
  layChiTiet(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.banHangOnlineService.layChiTietDonQuanTri(nguoiDung.chiNhanhId, id);
  }

  @Patch(':id/trang-thai')
  @Quyen('don_online.xu_ly')
  @ApiOperation({
    summary:
      'Chuyển trạng thái đơn online (Xác nhận chuẩn bị -> Đang giao -> Hoàn thành [trừ kho FEFO + tạo HoaDon ONLINE] / Hủy đơn)',
  })
  chuyenTrangThai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CapNhatTrangThaiDonOnlineDto,
  ) {
    if (
      (dto.trangThai === 'HOAN_THANH' || dto.trangThai === 'DA_HUY') &&
      !(nguoiDung.danhSachQuyen || []).includes('don_online.hoan_thanh')
    ) {
      throw new ForbiddenException({
        maLoi: 'KHONG_CO_QUYEN',
        thongDiep:
          'Chỉ Quản lý (có quyền don_online.hoan_thanh) mới được hoàn thành xuất hóa đơn hoặc hủy đơn hàng Online.',
      });
    }
    return this.banHangOnlineService.chuyenTrangThaiDonQuanTri(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa || 'KIEM_KHO',
      id,
      dto,
    );
  }

  @Post(':id/xac-nhan-thanh-toan')
  @Quyen('don_online.hoan_thanh')
  @ApiOperation({ summary: 'Xác nhận thủ công đã nhận tiền chuyển khoản cho đơn SEPAY_QR (bắt buộc nhập lý do)' })
  xacNhanThanhToanTay(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: XacNhanThanhToanTayDonOnlineDto,
  ) {
    return this.banHangOnlineService.xacNhanThanhToanTayDonOnline(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
      dto,
    );
  }
}

