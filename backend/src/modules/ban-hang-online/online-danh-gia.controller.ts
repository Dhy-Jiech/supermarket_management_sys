import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DanhGiaSanPhamService } from './danh-gia-san-pham.service';
import {
  TaoDanhGiaSanPhamDto,
  TruyVanDanhGiaSanPhamDto,
} from './dto/danh-gia-san-pham.dto';

@ApiTags('Online - Đánh giá sản phẩm')
@Controller('online')
export class OnlineDanhGiaController {
  constructor(private readonly danhGiaService: DanhGiaSanPhamService) {}

  @Get('san-pham/:hangHoaId/danh-gia')
  @ApiOperation({
    summary:
      'Lấy điểm trung bình, phân bổ 1-5 sao và danh sách đánh giá đang HIEN_THI của sản phẩm (ẩn một phần SĐT)',
  })
  layDanhGiaSanPham(
    @Param('hangHoaId') hangHoaId: string,
    @Query() query: TruyVanDanhGiaSanPhamDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.danhGiaService.layDanhGiaSanPhamStorefront(
      hangHoaId,
      query,
      maChiNhanh,
    );
  }

  @Get('danh-gia/du-dieu-kien')
  @ApiOperation({
    summary:
      'Kiểm tra số điện thoại khách có đơn HOAN_THANH chứa sản phẩm và chưa đánh giá hay không',
  })
  kiemTraDuDieuKien(
    @Query('hangHoaId') hangHoaId: string,
    @Query('soDienThoai') soDienThoai?: string,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.danhGiaService.kiemTraDuDieuKienDanhGia(
      hangHoaId,
      soDienThoai,
      maChiNhanh,
    );
  }

  @Post('danh-gia')
  @ApiOperation({
    summary:
      'Gửi đánh giá sản phẩm (bắt buộc xác thực đơn hàng HOAN_THANH chứa sản phẩm khớp SĐT khách)',
  })
  taoDanhGia(
    @Body() dto: TaoDanhGiaSanPhamDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.danhGiaService.taoDanhGiaSanPham(dto, maChiNhanh);
  }
}

