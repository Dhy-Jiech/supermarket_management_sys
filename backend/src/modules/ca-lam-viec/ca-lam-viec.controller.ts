import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  ConflictException,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { CaLamViecService } from './ca-lam-viec.service';
import {
  MoCaDto,
  KetCaDto,
  GiaiTrinhCaDto,
  XacNhanChenhLechDto,
  XuLyChenhLechCaDto,
} from './dto/ca-lam-viec.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Ca Làm Việc & Đối Soát (Giai đoạn 3)')
@ApiBearerAuth()
@Controller('ca-lam-viec')
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class CaLamViecController {
  constructor(private readonly caLamViecService: CaLamViecService) {}

  @Post('mo')
  @Quyen('ban_hang.ban')
  @ApiOperation({ summary: 'FR-CA-01: Mở ca làm việc mới' })
  moCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: MoCaDto,
  ) {
    return this.caLamViecService.moCa(nguoiDung.chiNhanhId, nguoiDung.id, dto);
  }

  @Get('hien-tai')
  @Quyen('ban_hang.ban')
  @ApiOperation({
    summary: 'FR-CA-01 & FR-CA-02: Lấy ca làm việc hiện tại (Blind Close - ẩn số hệ thống khi đang mở)',
  })
  layCaHienTai(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.caLamViecService.layCaHienTai(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
    );
  }

  @Post(':id/ket-ca')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'FR-CA-02: Kết ca (Blind Close) - Lưu số tiền thực đếm trước rồi mới tính số hệ thống',
  })
  ketCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: KetCaDto,
  ) {
    return this.caLamViecService.ketCa(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      id,
      dto,
    );
  }

  @Post(':id/giai-trinh')
  @Quyen('ban_hang.ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'FR-CA-03 & FR-CA-04 (CQ-01): Giải trình chênh lệch và xét ngưỡng theo phương thức',
  })
  giaiTrinhChenhLech(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: GiaiTrinhCaDto,
  ) {
    return this.caLamViecService.giaiTrinhChenhLech(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
      dto,
    );
  }

  @Post(':id/xac-nhan-chenh-lech')
  @HttpCode(HttpStatus.OK)
  @Quyen('ca.xac_nhan_chenh_lech')
  @ApiOperation({
    summary: 'FR-CA-05: Quản lý xác nhận chênh lệch vượt ngưỡng (hỗ trợ X-Token-Duyet)',
  })
  xacNhanChenhLech(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Req() req: Request & { nguoiDuyetId?: string },
    @Param('id') id: string,
    @Body() dto: XacNhanChenhLechDto,
  ) {
    const nguoiXacNhanId = req.nguoiDuyetId || nguoiDung.id;
    return this.caLamViecService.xacNhanChenhLech(
      nguoiDung.chiNhanhId,
      nguoiXacNhanId,
      id,
      dto,
    );
  }

  @Patch(':id/xu-ly-chenh-lech')
  @HttpCode(HttpStatus.OK)
  @Quyen('ca.xac_nhan_chenh_lech')
  @ApiOperation({
    summary:
      'Quản lý cập nhật trạng thái xử lý chênh lệch ca (DA_TIM_DU / DA_XAC_NHAN_CHENH_LECH / CHUA_XU_LY)',
  })
  xuLyChenhLech(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Req() req: Request & { nguoiDuyetId?: string },
    @Param('id') id: string,
    @Body() dto: XuLyChenhLechCaDto,
  ) {
    const nguoiXacNhanId = req.nguoiDuyetId || nguoiDung.id;
    return this.caLamViecService.xuLyChenhLech(
      nguoiDung.chiNhanhId,
      nguoiXacNhanId,
      id,
      dto,
    );
  }

  @Get(':id/bien-ban')
  @ApiOperation({ summary: 'FR-CA-06: Xem biên bản kết ca' })
  layBienBanKetCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.caLamViecService.layBienBanKetCa(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      id,
    );
  }

  @Post(':id/in-bien-ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FR-CA-06: Lấy dữ liệu in biên bản kết ca' })
  inBienBanKetCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.caLamViecService.layBienBanKetCa(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.vaiTroMa,
      id,
    );
  }

  @Get()
  @Quyen('ca.xac_nhan_chenh_lech')
  @ApiOperation({ summary: 'FR-CA-07: Danh sách ca làm việc (Quản lý)' })
  layDanhSachCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
  ) {
    return this.caLamViecService.layDanhSachCa(
      nguoiDung.chiNhanhId,
      tuNgay,
      denNgay,
    );
  }

  @Get(':id/bao-cao-doi-soat')
  @Quyen('ca.xac_nhan_chenh_lech')
  @ApiOperation({ summary: 'FR-CA-07: Xem báo cáo đối soát chi tiết của ca (Quản lý)' })
  layBaoCaoDoiSoatCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.caLamViecService.layBaoCaoDoiSoatCa(nguoiDung.chiNhanhId, id);
  }

  @Delete(':id')
  @Quyen('ca.xac_nhan_chenh_lech')
  @ApiOperation({
    summary: 'Xóa mềm ca làm việc đã đóng (Quản lý; chặn xóa ca đang mở)',
  })
  xoaCaLamViec(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.caLamViecService.xoaMemCaLamViec(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      id,
    );
  }
}
