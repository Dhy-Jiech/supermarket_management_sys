import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  ConflictException,
  Body,
  Param,
  Query,
  Headers,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiHeader,
} from '@nestjs/swagger';
import { KiemKeService } from './kiem-ke.service';
import {
  TaoKeHoachKiemKeDto,
  TaoPhieuKiemKeDto,
  DongDemKiemKeItemDto,
  GhiNhanDemDongDto,
  GuiDuyetKiemKeDto,
  TaoPhieuDieuChinhDto,
  KhongDuyetPhieuDieuChinhDto,
  CanBangKhoKiemKeDto,
} from './dto/kiem-ke.dto';
import { TrangThaiPhieu } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Kiểm Kê Cuốn Chiếu & Điều Chỉnh Tồn (Giai đoạn 4)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class KiemKeController {
  constructor(private readonly kiemKeService: KiemKeService) {}

  // 1. Kế hoạch kiểm kê (FR-KK-01)
  @Post('ke-hoach-kiem-ke')
  @Quyen('kiem_ke.ke_hoach')
  @GhiNhatKy('TAO_KE_HOACH_KIEM_KE', 'KE_HOACH_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-01: Lập kế hoạch kiểm kê (loaiKiemKe mặc định theo nhom_hang.kieu_kiem_ke)',
  })
  taoKeHoachKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoKeHoachKiemKeDto,
  ) {
    return this.kiemKeService.taoKeHoachKiemKe(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Get('ke-hoach-kiem-ke')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({ summary: 'FR-KK-01: Danh sách kế hoạch kiểm kê' })
  layDanhSachKeHoachKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('nhomHangId') nhomHangId?: string,
  ) {
    return this.kiemKeService.layDanhSachKeHoachKiemKe(
      nguoiDung.chiNhanhId,
      nhomHangId,
    );
  }

  @Post('kiem-ke/job-nhac-lich')
  @Quyen('kiem_ke.ke_hoach')
  @GhiNhatKy('JOB_NHAC_LICH_KIEM_KE', 'KE_HOACH_KIEM_KE')
  @ApiOperation({
    summary: 'FR-KK-01: Chạy job kiểm tra và nhắc lịch kiểm kê theo chu kỳ nhóm hàng',
  })
  jobNhacLichKiemKe(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.kiemKeService.jobNhacLichKiemKe(nguoiDung.chiNhanhId);
  }

  // 2. Phiếu kiểm kê cuốn chiếu (FR-KK-02, FR-KK-03, FR-KK-04, FR-KK-07)
  @Post('phieu-kiem-ke')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('TAO_PHIEU_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-02: Bắt đầu phiếu kiểm kê — chốt tồn sổ sách (REPEATABLE READ) tại chot_luc, cửa hàng vẫn bán bình thường',
  })
  taoPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoPhieuKiemKeDto,
  ) {
    return this.kiemKeService.taoPhieuKiemKe(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Put('phieu-kiem-ke/:id/dong')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('CAP_NHAT_DONG_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-03: Gửi số đếm cuốn chiếu theo mảng (idempotent, bản có thoiGianDem mới hơn ghi đè bản cũ)',
  })
  capNhatDongKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const danhSachDong: DongDemKiemKeItemDto[] = Array.isArray(body)
      ? body
      : Array.isArray(body?.dong)
        ? body.dong
        : [];
    return this.kiemKeService.capNhatDongKiemKe(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.hoTen,
      danhSachDong,
    );
  }

  @Patch('phieu-kiem-ke/:id/dong/:dongId')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('GHI_NHAN_DEM_DONG_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'Ghi nhận kết quả đếm cho từng dòng hàng/lô tại thời điểm T riêng, tự tính tồn lý thuyết tại T từ Thẻ kho và chênh lệch',
  })
  ghiNhanDemDong(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Param('dongId') dongId: string,
    @Body() dto: GhiNhanDemDongDto,
  ) {
    return this.kiemKeService.ghiNhanDemDong(
      nguoiDung.chiNhanhId,
      id,
      dongId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Post('phieu-kiem-ke/:id/gui-duyet')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('GUI_DUYET_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'Hoàn tất kiểm đếm & gửi Quản lý duyệt chênh lệch (nếu không lệch sẽ tự hoàn tất phiếu)',
  })
  guiDuyetPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: GuiDuyetKiemKeDto,
  ) {
    return this.kiemKeService.guiDuyetPhieuKiemKe(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto?.lyDo,
    );
  }

  @Post('phieu-kiem-ke/:id/doi-soat')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('DOI_SOAT_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-04 & CQ-04: Đối soát kiểm kê cuốn chiếu trong lúc bán (sl_so_sach = ton_chot + SUM(bien_dong_ton) trong (chot_luc, thoi_gian_dem])',
  })
  doiSoatPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.kiemKeService.doiSoatPhieuKiemKe(nguoiDung.chiNhanhId, id);
  }

  @Post('phieu-kiem-ke/:id/hoan-tat')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('HOAN_TAT_PHIEU_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-07: Hoàn tất phiếu kiểm kê khi không còn chênh lệch chưa xử lý',
  })
  hoanTatPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.kiemKeService.hoanTatPhieuKiemKe(nguoiDung.chiNhanhId, id);
  }

  @Post('phieu-kiem-ke/:id/can-bang-kho')
  @Quyen('kho.duyet')
  @GhiNhatKy('CAN_BANG_KHO_KIEM_KE', 'PHIEU_KIEM_KE')
  @ApiOperation({
    summary:
      'FR-KK-05..07: Duyệt & Cân bằng tồn kho trực tiếp theo từng lô FEFO cho phiếu kiểm kê (dành cho Quản lý có kho.duyet)',
  })
  canBangKhoTuPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CanBangKhoKiemKeDto,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Req() req?: any,
  ) {
    const nguoiDuyetId = req?.nguoiDuyetId || nguoiDung.id;
    return this.kiemKeService.canBangKhoTuPhieuKiemKe(
      nguoiDung.chiNhanhId,
      id,
      nguoiDuyetId,
      nguoiDung.hoTen,
      dto || {},
      idempotencyKey,
    );
  }

  @Get('phieu-kiem-ke')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({ summary: 'FR-KK-07: Danh sách phiếu / lệnh kiểm kê (hỗ trợ lọc loaiPhieu=GIAO_CA|DOT_XUAT)' })
  layDanhSachPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('keHoachId') keHoachId?: string,
    @Query('trangThai') trangThai?: TrangThaiPhieu,
    @Query('loaiPhieu') loaiPhieu?: string,
  ) {
    return this.kiemKeService.layDanhSachPhieuKiemKe(
      nguoiDung.chiNhanhId,
      keHoachId,
      trangThai,
      loaiPhieu,
    );
  }

  @Get('phieu-kiem-ke/:id')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({ summary: 'FR-KK-07: Xem chi tiết phiếu kiểm kê' })
  layChiTietPhieuKiemKe(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.kiemKeService.layChiTietPhieuKiemKe(nguoiDung.chiNhanhId, id);
  }

  // 3. Phiếu điều chỉnh tồn kho (FR-KK-05, CQ-05)
  @Post('phieu-dieu-chinh')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('TAO_PHIEU_DIEU_CHINH', 'PHIEU_DIEU_CHINH')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Khóa chống tạo trùng chứng từ điều chỉnh tồn (Mục 8.1 SRS)',
  })
  @ApiOperation({
    summary:
      'FR-KK-05: Lập phiếu điều chỉnh tồn kho trạng thái CHO_DUYET (bắt buộc có lyDo)',
  })
  taoPhieuDieuChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoPhieuDieuChinhDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.kiemKeService.taoPhieuDieuChinh(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
      idempotencyKey,
    );
  }

  @Get('phieu-dieu-chinh')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({ summary: 'FR-KK-05: Danh sách phiếu điều chỉnh tồn kho' })
  layDanhSachPhieuDieuChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('phieuKiemKeId') phieuKiemKeId?: string,
    @Query('trangThai') trangThai?: TrangThaiPhieu,
  ) {
    return this.kiemKeService.layDanhSachPhieuDieuChinh(
      nguoiDung.chiNhanhId,
      phieuKiemKeId,
      trangThai,
    );
  }

  @Get('phieu-dieu-chinh/:id')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({ summary: 'FR-KK-05: Xem chi tiết phiếu điều chỉnh tồn kho' })
  layChiTietPhieuDieuChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.kiemKeService.layChiTietPhieuDieuChinh(
      nguoiDung.chiNhanhId,
      id,
    );
  }

  @Post('phieu-dieu-chinh/:id/duyet')
  @Quyen('kho.duyet')
  @GhiNhatKy('DUYET_DIEU_CHINH', 'PHIEU_DIEU_CHINH')
  @ApiOperation({
    summary:
      'FR-KK-05 & CQ-05: Duyệt phiếu điều chỉnh tồn kho (kiểm tra kho.cho_phep_tu_duyet, cập nhật tồn qua KhoService và đặt HOAN_TAT)',
  })
  duyetPhieuDieuChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    const nguoiDuyetId = req.nguoiDuyetId || nguoiDung.id;
    return this.kiemKeService.duyetPhieuDieuChinh(
      nguoiDung.chiNhanhId,
      id,
      nguoiDuyetId,
      nguoiDung.hoTen,
    );
  }

  @Post('phieu-dieu-chinh/:id/khong-duyet')
  @Quyen('kho.duyet')
  @GhiNhatKy('KHONG_DUYET_DIEU_CHINH', 'PHIEU_DIEU_CHINH')
  @ApiOperation({
    summary:
      'FR-KK-05: Không duyệt phiếu điều chỉnh — đặt KHONG_DUYET, tồn không đổi, phiếu kiểm kê quay về cần kiểm lại',
  })
  khongDuyetPhieuDieuChinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: KhongDuyetPhieuDieuChinhDto,
    @Req() req: any,
  ) {
    const nguoiDuyetId = req.nguoiDuyetId || nguoiDung.id;
    return this.kiemKeService.khongDuyetPhieuDieuChinh(
      nguoiDung.chiNhanhId,
      id,
      nguoiDuyetId,
      dto,
    );
  }

  @Delete('phieu-kiem-ke/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu kiểm kê bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuKiemKe(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }

  @Delete('phieu-dieu-chinh/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu điều chỉnh bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuDieuChinh(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }
}

