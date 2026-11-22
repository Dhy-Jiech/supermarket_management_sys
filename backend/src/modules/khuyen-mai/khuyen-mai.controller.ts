import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { KhuyenMaiService } from './khuyen-mai.service';
import {
  TaoKhuyenMaiDto,
  CapNhatKhuyenMaiDto,
  TaoComboDto,
} from './dto/khuyen-mai.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { NguoiDungHienTai, ThongTinNguoiDung } from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class KhuyenMaiController {
  constructor(private readonly khuyenMaiService: KhuyenMaiService) {}

  // 1. Khuyến mãi (FR-DM-07)
  @Get('pos/khuyen-mai')
  layKhuyenMaiChoPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('search') search?: string,
    @Query('loai') loai?: string,
  ) {
    return this.khuyenMaiService.layKhuyenMaiChoPos(nguoiDung.chiNhanhId, {
      search,
      loai,
    });
  }

  @Get('khuyen-mai')
  layDanhSachKhuyenMai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('dangHoatDong') dangHoatDong?: string,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    return this.khuyenMaiService.layDanhSachKhuyenMai(
      nguoiDung.chiNhanhId,
      dangHoatDong === 'true',
      chiLayDaXoa === 'true',
    );
  }

  @Post('khuyen-mai')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('TAO_KHUYEN_MAI', 'KHUYEN_MAI')
  taoKhuyenMai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoKhuyenMaiDto,
  ) {
    return this.khuyenMaiService.taoKhuyenMai(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('khuyen-mai/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('CAP_NHAT_KHUYEN_MAI', 'KHUYEN_MAI')
  capNhatKhuyenMai(
    @Param('id') id: string,
    @Body() dto: CapNhatKhuyenMaiDto,
  ) {
    return this.khuyenMaiService.capNhatKhuyenMai(id, dto);
  }

  @Delete('khuyen-mai/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_MEM_KHUYEN_MAI', 'KHUYEN_MAI')
  xoaMemKhuyenMai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khuyenMaiService.xoaMemKhuyenMai(nguoiDung.chiNhanhId, id);
  }

  @Post('khuyen-mai/:id/khoi-phuc')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('KHOI_PHUC_KHUYEN_MAI', 'KHUYEN_MAI')
  khoiPhucKhuyenMai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khuyenMaiService.khoiPhucKhuyenMai(nguoiDung.chiNhanhId, id);
  }

  @Delete('khuyen-mai/:id/vinh-vien')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_VINH_VIEN_KHUYEN_MAI', 'KHUYEN_MAI')
  xoaVinhVienKhuyenMai(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khuyenMaiService.xoaVinhVienKhuyenMai(nguoiDung.chiNhanhId, id);
  }

  // 2. Combo (FR-DM-06)
  @Get('combo')
  layDanhSachCombo(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khuyenMaiService.layDanhSachCombo(nguoiDung.chiNhanhId);
  }

  @Post('combo')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('TAO_COMBO', 'COMBO')
  taoCombo(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoComboDto,
  ) {
    return this.khuyenMaiService.taoCombo(nguoiDung.hoTen, dto);
  }
}

