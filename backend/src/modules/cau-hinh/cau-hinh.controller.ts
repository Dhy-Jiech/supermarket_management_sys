import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CauHinhService } from './cau-hinh.service';
import {
  CapNhatCauHinhDto,
  CapNhatCauHinhVanChuyenDto,
  DinhViDiaChiDto,
} from './dto/cau-hinh.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { NguoiDungHienTai, ThongTinNguoiDung } from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Cấu Hình Hệ Thống')
@ApiBearerAuth()
@Controller('cau-hinh')
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class CauHinhController {
  constructor(private readonly cauHinhService: CauHinhService) {}

  @Get()
  layDanhSach(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.cauHinhService.layDanhSach(nguoiDung.chiNhanhId);
  }

  @Put('van-chuyen')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('CAP_NHAT_CAU_HINH_VAN_CHUYEN', 'CAU_HINH')
  @ApiOperation({
    summary: 'Cập nhật đồng bộ địa chỉ/tọa độ cửa hàng và quy tắc tính phí vận chuyển theo khoảng cách',
  })
  capNhatVanChuyen(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: CapNhatCauHinhVanChuyenDto,
  ) {
    return this.cauHinhService.capNhatCauHinhVanChuyen(
      nguoiDung.chiNhanhId,
      dto,
      nguoiDung.tenDangNhap,
    );
  }

  @Post('dinh-vi-dia-chi')
  @Quyen('cau_hinh.diem_voucher')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tìm tọa độ (lat, lng) từ địa chỉ cửa hàng qua OpenStreetMap Nominatim (phía server)',
  })
  dinhViDiaChi(@Body() dto: DinhViDiaChiDto) {
    return this.cauHinhService.dinhViDiaChiCuaHang(dto.diaChi);
  }

  @Get(':tenThamSo')
  layChiTiet(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('tenThamSo') tenThamSo: string,
  ) {
    return this.cauHinhService.layChiTiet(nguoiDung.chiNhanhId, tenThamSo);
  }

  @Put(':tenThamSo')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('CAP_NHAT_CAU_HINH', 'CAU_HINH')
  capNhat(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('tenThamSo') tenThamSo: string,
    @Body() dto: CapNhatCauHinhDto,
  ) {
    return this.cauHinhService.capNhat(
      nguoiDung.chiNhanhId,
      tenThamSo,
      dto.giaTri,
    );
  }
}
