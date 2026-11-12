import {
  Controller,
  Get,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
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
  baoCaoDoanhThu(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('nhom') nhom?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    return this.baoCaoService.baoCaoDoanhThu(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, nhom, dinhDang },
    );
  }

  @Get('hang-ban')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-01 & FR-BC-04: Báo cáo mặt hàng bán chạy / bán chậm và lợi nhuận gộp theo mặt hàng',
  })
  baoCaoHangBan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('sapXep') sapXep?: string,
    @Query('top') top?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    return this.baoCaoService.baoCaoHangBan(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, sapXep, top, dinhDang },
    );
  }

  @Get('kho')
  @Quyen('bao_cao.ban_hang_kho')
  @ApiOperation({
    summary:
      'FR-BC-02 & FR-BC-04: Báo cáo giá trị tồn kho, danh sách cận date, hàng dưới định mức và hao hụt',
  })
  baoCaoKho(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    return this.baoCaoService.baoCaoKho(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, dinhDang },
    );
  }

  @Get('tai-chinh')
  @Quyen('bao_cao.tai_chinh')
  @ApiOperation({
    summary:
      'FR-BC-03 & FR-BC-04: Báo cáo tài chính (công nợ nhà cung cấp, dòng tiền theo phương thức, chênh lệch ca)',
  })
  baoCaoTaiChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('dinhDang') dinhDang?: string,
  ) {
    return this.baoCaoService.baoCaoTaiChinh(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      { tuNgay, denNgay, dinhDang },
    );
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
}

