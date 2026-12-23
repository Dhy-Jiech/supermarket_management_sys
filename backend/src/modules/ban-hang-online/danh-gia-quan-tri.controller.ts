import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  NguoiDungHienTai,
  type ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';
import { DanhGiaSanPhamService } from './danh-gia-san-pham.service';
import {
  CapNhatTrangThaiDanhGiaDto,
  PhanHoiDanhGiaDto,
} from './dto/danh-gia-san-pham.dto';

@ApiTags('Quản trị Đánh giá sản phẩm')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, QuyenGuard)
@Controller('danh-gia-san-pham')
export class DanhGiaQuanTriController {
  constructor(private readonly danhGiaService: DanhGiaSanPhamService) {}

  @Get()
  @Quyen('don_online.xu_ly')
  @ApiOperation({
    summary: 'Danh sách đánh giá sản phẩm kèm KPI tổng quan và bộ lọc quản trị',
  })
  layDanhSach(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('trangThai') trangThai?: string,
    @Query('soSao') soSao?: string,
    @Query('chuaPhanHoi') chuaPhanHoi?: string,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.danhGiaService.layDanhSachDanhGiaQuanTri(nguoiDung.chiNhanhId, {
      trangThai,
      soSao: soSao ? Number(soSao) : undefined,
      chuaPhanHoi: chuaPhanHoi === 'true' || chuaPhanHoi === '1',
      tuKhoa,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
  }

  @Patch(':id/trang-thai')
  @Quyen('don_online.xu_ly')
  @UseInterceptors(NhatKyInterceptor)
  @GhiNhatKy('CAP_NHAT_TRANG_THAI_DANH_GIA', 'DANH_GIA_SAN_PHAM')
  @ApiOperation({ summary: 'Ẩn hoặc hiện lại đánh giá sản phẩm (HIEN_THI / DA_AN)' })
  capNhatTrangThai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CapNhatTrangThaiDanhGiaDto,
  ) {
    return this.danhGiaService.capNhatTrangThaiDanhGia(
      nguoiDung.chiNhanhId,
      id,
      dto.trangThai,
    );
  }

  @Patch(':id/phan-hoi')
  @Quyen('don_online.xu_ly')
  @UseInterceptors(NhatKyInterceptor)
  @GhiNhatKy('PHAN_HOI_DANH_GIA', 'DANH_GIA_SAN_PHAM')
  @ApiOperation({ summary: 'Gửi hoặc cập nhật phản hồi của cửa hàng KeyMart cho đánh giá' })
  phanHoi(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: PhanHoiDanhGiaDto,
  ) {
    return this.danhGiaService.phanHoiDanhGia(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
      dto.phanHoiCuaHang,
    );
  }
}

