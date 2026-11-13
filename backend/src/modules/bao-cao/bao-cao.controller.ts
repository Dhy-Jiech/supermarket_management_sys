import {
  Controller,
  Get,
  Param,
  NotFoundException,
  Query,
  Res,
  StreamableFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BaoCaoService } from './bao-cao.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Báo Cáo Doanh Thu, Kho & Tài Chính (Giai đoạn 4)')
@ApiBearerAuth()
@Controller('bao-cao')
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class BaoCaoController {
  constructor(private readonly baoCaoService: BaoCaoService) {}

  @Get('doanh-thu')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-01 & FR-BC-04: Báo cáo doanh thu thuần và lợi nhuận gộp theo ngày, giờ, ca, nhân viên (hỗ trợ ?dinhDang=xlsx|pdf)',
  })
  async baoCaoDoanhThu(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Res({ passthrough: true }) res: Response,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('nhom') nhom?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    const ketQua = await this.baoCaoService.baoCaoDoanhThu(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, nhom, dinhDang },
    );
    if (dinhDang?.toLowerCase() === 'xlsx' && (ketQua as any).buffer) {
      res.set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="bao-cao-doanh-thu-${Date.now()}.xlsx"`,
      });
      return new StreamableFile((ketQua as any).buffer);
    }
    return ketQua;
  }

  @Get('hang-ban')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-01 & FR-BC-04: Báo cáo mặt hàng bán chạy / bán chậm và lợi nhuận gộp theo mặt hàng',
  })
  async baoCaoHangBan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Res({ passthrough: true }) res: Response,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('sapXep') sapXep?: string,
    @Query('top') top?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    const ketQua = await this.baoCaoService.baoCaoHangBan(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, sapXep, top, dinhDang },
    );
    if (dinhDang?.toLowerCase() === 'xlsx' && (ketQua as any).buffer) {
      res.set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="bao-cao-hang-ban-${Date.now()}.xlsx"`,
      });
      return new StreamableFile((ketQua as any).buffer);
    }
    return ketQua;
  }

  @Get('kho')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-02 & FR-BC-04: Báo cáo giá trị tồn kho, danh sách cận date, hàng dưới định mức và hao hụt',
  })
  async baoCaoKho(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Res({ passthrough: true }) res: Response,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    const ketQua = await this.baoCaoService.baoCaoKho(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, dinhDang },
    );
    if (dinhDang?.toLowerCase() === 'xlsx' && (ketQua as any).buffer) {
      res.set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="bao-cao-kho-${Date.now()}.xlsx"`,
      });
      return new StreamableFile((ketQua as any).buffer);
    }
    return ketQua;
  }

  @Get('tai-chinh')
  @Quyen('bao_cao.tai_chinh')
  @ApiOperation({
    summary:
      'FR-BC-03 & FR-BC-04: Báo cáo tài chính (công nợ nhà cung cấp, dòng tiền theo phương thức, chênh lệch ca)',
  })
  async baoCaoTaiChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Res({ passthrough: true }) res: Response,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    const ketQua = await this.baoCaoService.baoCaoTaiChinh(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, dinhDang },
    );
    if (dinhDang?.toLowerCase() === 'xlsx' && (ketQua as any).buffer) {
      res.set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="bao-cao-tai-chinh-${Date.now()}.xlsx"`,
      });
      return new StreamableFile((ketQua as any).buffer);
    }
    return ketQua;
  }

  @Get('xuat')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary: 'FR-BC-04: Danh sách lịch sử xuất báo cáo (xlsx / pdf)',
  })
  layDanhSachBaoCaoXuat(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.baoCaoService.layDanhSachBaoCaoXuat(nguoiDung.chiNhanhId);
  }

  @Get('chatbot-tom-tat')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-06: API chỉ đọc dành cho dịch vụ Chatbot AI (không chứa thông tin cá nhân/SĐT khách hàng)',
  })
  tomTatChoChatbotAI(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
  ) {
    return this.baoCaoService.tomTatChoChatbotAI(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      tuNgay,
      denNgay,
    );
  }

  @Get(':loai')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-04: API xuất báo cáo tổng quát theo loại (:loai = doanh-thu | hang-ban | kho | tai-chinh)',
  })
  async layBaoCaoTheoLoai(
    @Param('loai') loai: string,
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Res({ passthrough: true }) res: Response,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('nhom') nhom?: string,
    @Query('sapXep') sapXep?: string,
    @Query('top') top?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    if (loai === 'doanh-thu') {
      return this.baoCaoDoanhThu(nguoiDung, res, tuNgay, denNgay, nhom, dinhDang);
    }
    if (loai === 'hang-ban') {
      return this.baoCaoHangBan(nguoiDung, res, tuNgay, denNgay, sapXep, top, dinhDang);
    }
    if (loai === 'kho') {
      return this.baoCaoKho(nguoiDung, res, tuNgay, denNgay, dinhDang);
    }
    if (loai === 'tai-chinh') {
      return this.baoCaoTaiChinh(nguoiDung, res, tuNgay, denNgay, dinhDang);
    }
    throw new NotFoundException({
      maLoi: 'KHONG_TIM_THAY',
      thongDiep: `Loại báo cáo không hợp lệ: ${loai}`,
    });
  }
}

