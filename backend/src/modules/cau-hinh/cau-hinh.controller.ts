import {
  Controller,
  Get,
  Put,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CauHinhService } from './cau-hinh.service';
import { CapNhatCauHinhDto } from './dto/cau-hinh.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { NguoiDungHienTai, ThongTinNguoiDung } from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@Controller('cau-hinh')
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class CauHinhController {
  constructor(private readonly cauHinhService: CauHinhService) {}

  @Get()
  layDanhSach(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.cauHinhService.layDanhSach(nguoiDung.chiNhanhId);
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

