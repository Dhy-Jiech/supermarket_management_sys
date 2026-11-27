import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Headers,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { TaiKhoanService } from './tai-khoan.service';
import {
  DangNhapDto,
  LamMoiTokenDto,
  DuyetPinDto,
  DoiMatKhauDto,
  DoiPinDto,
  TaoTaiKhoanDto,
  CapNhatTaiKhoanDto,
  DatLaiMatKhauDto,
  TaoLichLamViecDto,
} from './dto/tai-khoan.dto';
import { CongKhai } from '../../common/decorators/cong-khai.decorator';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { NguoiDungHienTai, ThongTinNguoiDung } from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class TaiKhoanController {
  constructor(private readonly taiKhoanService: TaiKhoanService) {}

  // 1. Nhóm xác thực Auth
  @Post('auth/dang-nhap')
  @CongKhai()
  dangNhap(@Body() dto: DangNhapDto) {
    return this.taiKhoanService.dangNhap(dto);
  }

  @Post('auth/lam-moi')
  @CongKhai()
  lamMoiToken(@Body() dto: LamMoiTokenDto) {
    return this.taiKhoanService.lamMoiToken(dto);
  }

  @Post('auth/dang-xuat')
  dangXuat(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Headers('x-may-id') mayId?: string,
  ) {
    return this.taiKhoanService.dangXuat(nguoiDung.id, mayId);
  }

  @Post('auth/duyet-pin')
  duyetPin(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung, @Body() dto: DuyetPinDto) {
    return this.taiKhoanService.duyetPin(nguoiDung.id, dto);
  }

  @Post('auth/doi-mat-khau')
  @GhiNhatKy('DOI_MAT_KHAU', 'TAI_KHOAN')
  doiMatKhau(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung, @Body() dto: DoiMatKhauDto) {
    return this.taiKhoanService.doiMatKhau(nguoiDung.id, dto);
  }

  @Post('auth/doi-pin')
  @GhiNhatKy('DOI_PIN', 'TAI_KHOAN')
  doiPin(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung, @Body() dto: DoiPinDto) {
    return this.taiKhoanService.doiPin(nguoiDung.id, dto);
  }

  // 2. Nhóm quản lý tài khoản
  @Get('vai-tro')
  @Quyen('tai_khoan.quan_ly')
  layDanhSachVaiTro() {
    return this.taiKhoanService.layDanhSachVaiTro();
  }

  @Get('tai-khoan')
  @Quyen('tai_khoan.quan_ly')
  layDanhSachTaiKhoan(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.taiKhoanService.layDanhSachTaiKhoan(nguoiDung.chiNhanhId);
  }

  @Post('tai-khoan')
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('TAO_TAI_KHOAN', 'TAI_KHOAN')
  taoTaiKhoan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoTaiKhoanDto,
  ) {
    return this.taiKhoanService.taoTaiKhoan(
      nguoiDung.chiNhanhId,
      nguoiDung.tenDangNhap,
      dto,
    );
  }

  @Patch('tai-khoan/:id')
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('CAP_NHAT_TAI_KHOAN', 'TAI_KHOAN')
  capNhatTaiKhoan(@Param('id') id: string, @Body() dto: CapNhatTaiKhoanDto) {
    return this.taiKhoanService.capNhatTaiKhoan(id, dto);
  }

  @Post('tai-khoan/:id/khoa')
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('KHOA_TAI_KHOAN', 'TAI_KHOAN')
  khoaTaiKhoan(@Param('id') id: string) {
    return this.taiKhoanService.khoaTaiKhoan(id);
  }

  @Post('tai-khoan/:id/mo-khoa')
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('MO_KHOA_TAI_KHOAN', 'TAI_KHOAN')
  moKhoaTaiKhoan(@Param('id') id: string) {
    return this.taiKhoanService.moKhoaTaiKhoan(id);
  }

  @Post('tai-khoan/:id/dat-lai-mat-khau')
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('DAT_LAI_MAT_KHAU', 'TAI_KHOAN')
  datLaiMatKhau(@Param('id') id: string, @Body() dto: DatLaiMatKhauDto) {
    return this.taiKhoanService.datLaiMatKhau(id, dto);
  }

  // 3. Nhật ký thao tác hệ thống
  @Get('nhat-ky-he-thong')
  @Quyen('tai_khoan.quan_ly')
  xemNhatKy(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
    @Query('taiKhoanId') taiKhoanId?: string,
  ) {
    return this.taiKhoanService.xemNhatKy(
      nguoiDung.chiNhanhId,
      tuNgay,
      denNgay,
      taiKhoanId,
    );
  }

  // 4. Lịch làm việc ca nhân viên
  @Get('lich-lam-viec')
  layLichLamViec(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
  ) {
    return this.taiKhoanService.layLichLamViec(
      nguoiDung.chiNhanhId,
      tuNgay,
      denNgay,
    );
  }

  @Post('lich-lam-viec')
  @Quyen('ca.lap_lich')
  @GhiNhatKy('TAO_LICH_LAM_VIEC', 'LICH_LAM_VIEC')
  taoLichLamViec(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoLichLamViecDto,
  ) {
    return this.taiKhoanService.taoLichLamViec(nguoiDung.chiNhanhId, dto);
  }
}

