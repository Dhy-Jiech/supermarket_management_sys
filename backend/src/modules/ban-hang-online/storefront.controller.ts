import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BanHangOnlineService } from './ban-hang-online.service';
import {
  KhachHuyDonOnlineDto,
  TaoDonHangOnlineDto,
  TinhThuGioHangStorefrontDto,
  TruyVanSanPhamStorefrontDto,
} from './dto/ban-hang-online.dto';

@ApiTags('Storefront - Website Bán Hàng Online KeyMart')
@Controller('storefront')
export class StorefrontController {
  constructor(private readonly banHangOnlineService: BanHangOnlineService) {}

  @Get('thong-tin-cua-hang')
  @ApiOperation({ summary: 'Lấy thông tin cửa hàng, giờ mở cửa, hotline và cấu hình phí giao hàng' })
  layThongTinCuaHang(@Query('maChiNhanh') maChiNhanh?: string) {
    return this.banHangOnlineService.layThongTinCuaHang(maChiNhanh);
  }

  @Get('danh-muc')
  @ApiOperation({ summary: 'Danh sách danh mục hàng hóa đang mở bán online' })
  layDanhMuc(@Query('maChiNhanh') maChiNhanh?: string) {
    return this.banHangOnlineService.layDanhMucStorefront(maChiNhanh);
  }

  @Get('san-pham')
  @ApiOperation({ summary: 'Danh sách sản phẩm online kèm tồn khả dụng FEFO, UOM và khuyến mãi (không lộ giá vốn)' })
  layDanhSachSanPham(
    @Query() query: TruyVanSanPhamStorefrontDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.layDanhSachSanPhamStorefront(query, maChiNhanh);
  }

  @Get('san-pham/:id')
  @ApiOperation({ summary: 'Chi tiết sản phẩm online theo ID (không lộ giá vốn)' })
  layChiTietSanPham(
    @Param('id') id: string,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.layChiTietSanPhamStorefront(id, maChiNhanh);
  }

  @Get('khuyen-mai')
  @ApiOperation({ summary: 'Danh sách chương trình khuyến mãi đang có hiệu lực trên Website' })
  layKhuyenMai(@Query('maChiNhanh') maChiNhanh?: string) {
    return this.banHangOnlineService.layKhuyenMaiStorefront(maChiNhanh);
  }

  @Post('gio-hang/tinh-thu')
  @ApiOperation({ summary: 'Kiểm tra tồn kho khả dụng, tính thử giỏ hàng, phí ship và tiến độ khuyến mãi' })
  tinhThuGioHang(
    @Body() dto: TinhThuGioHangStorefrontDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.tinhThuGioHangStorefront(dto, maChiNhanh);
  }

  @Post('don-hang')
  @ApiOperation({ summary: 'Tạo đơn đặt hàng online (giữ tồn tạm trong Transaction, sinh mã VietQR SePay nếu chọn SEPAY_QR)' })
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Khóa chống tạo đơn trùng lặp' })
  taoDonHang(
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TaoDonHangOnlineDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.taoDonHangOnline(idempotencyKey, dto, maChiNhanh);
  }

  @Get('don-hang/tra-cuu')
  @ApiOperation({ summary: 'Tra cứu và theo dõi tiến trình đơn hàng online bằng Mã đơn + Số điện thoại' })
  traCuuDonHang(
    @Query('maDon') maDon: string,
    @Query('soDienThoai') soDienThoai: string,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.traCuuDonHangOnline(maDon, soDienThoai, maChiNhanh);
  }

  @Post('don-hang/huy')
  @ApiOperation({ summary: 'Khách hàng tự hủy đơn khi đơn còn ở bước CHO_XAC_NHAN và chưa thanh toán' })
  khachTuHuyDon(
    @Body() dto: KhachHuyDonOnlineDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.khachTuHuyDonOnline(dto, maChiNhanh);
  }
}

