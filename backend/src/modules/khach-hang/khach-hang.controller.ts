import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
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
import { KhachHangService } from './khach-hang.service';
import {
  TaoKhachHangDto,
  CapNhatKhachHangDto,
  TaoMucVoucherDto,
  CapNhatMucVoucherDto,
  GiuDiemVoucherDto,
  DieuChinhDiemDto,
} from './dto/khach-hang.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Khách Hàng Thân Thiết, Tích/Đổi Điểm & Voucher (Giai đoạn 5)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class KhachHangController {
  constructor(private readonly khachHangService: KhachHangService) {}

  // ============================================================================
  // 1. ĐĂNG KÝ & TRA CỨU KHÁCH HÀNG CHO THU NGÂN POS (FR-KH-01, FR-KH-02, FR-KH-05)
  // ============================================================================
  @Post('khach-hang')
  @Quyen('ban_hang.tich_diem')
  @GhiNhatKy('DANG_KY_KHACH_HANG', 'KHACH_HANG')
  @ApiOperation({
    summary:
      'FR-KH-01: Đăng ký khách hàng mới từ số điện thoại (chuẩn hóa +84 về 0, trùng trả 409 TRUNG_SDT)',
  })
  taoKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoKhachHangDto,
  ) {
    return this.khachHangService.taoKhachHang(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Get('khach-hang/tra-sdt/:soDienThoai')
  @Quyen('ban_hang.tich_diem')
  @ApiOperation({
    summary:
      'FR-KH-02 & FR-KH-05: Tra cứu khách hàng theo SĐT cho POS — chỉ trả {id, hoTen, diemHienCo, cacMucDoiDuoc} và báo "Khách đủ điểm đổi voucher" (UR-KH-16)',
  })
  traCuuTheoSdtChoPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('soDienThoai') soDienThoai: string,
  ) {
    return this.khachHangService.traCuuTheoSdtChoPos(
      nguoiDung.chiNhanhId,
      soDienThoai,
    );
  }

  // ============================================================================
  // 2. QUẢN LÝ MỨC VOUCHER ĐỔI ĐIỂM (FR-KH-06)
  // ============================================================================
  @Get('muc-voucher')
  @ApiOperation({
    summary: 'FR-KH-06: Danh sách mức voucher đổi điểm (đọc: mọi vai trò)',
  })
  layDanhSachMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('kichHoat') kichHoat?: string,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    const chiKichHoat =
      kichHoat === 'true' ? true : kichHoat === 'false' ? false : undefined;
    return this.khachHangService.layDanhSachMucVoucher(
      nguoiDung.chiNhanhId,
      chiKichHoat,
      chiLayDaXoa === 'true',
    );
  }

  @Post('muc-voucher')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('TAO_MUC_VOUCHER', 'MUC_VOUCHER')
  @ApiOperation({
    summary: 'FR-KH-06: Tạo mức voucher đổi điểm mới',
  })
  taoMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoMucVoucherDto,
  ) {
    return this.khachHangService.taoMucVoucher(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('muc-voucher/:id')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('CAP_NHAT_MUC_VOUCHER', 'MUC_VOUCHER')
  @ApiOperation({
    summary:
      'FR-KH-06: Sửa hoặc tắt mức voucher (kichHoat = false, không xóa vật lý, không đổi mã)',
  })
  capNhatMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CapNhatMucVoucherDto,
  ) {
    return this.khachHangService.capNhatMucVoucher(
      nguoiDung.chiNhanhId,
      id,
      dto,
    );
  }

  @Delete('muc-voucher/:id')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('XOA_MEM_MUC_VOUCHER', 'MUC_VOUCHER')
  @ApiOperation({ summary: 'Xóa mềm mức voucher (chuyển vào thùng rác)' })
  xoaMemMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.xoaMemMucVoucher(nguoiDung.chiNhanhId, id);
  }

  @Post('muc-voucher/:id/khoi-phuc')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('KHOI_PHUC_MUC_VOUCHER', 'MUC_VOUCHER')
  @ApiOperation({ summary: 'Khôi phục mức voucher từ thùng rác' })
  khoiPhucMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.khoiPhucMucVoucher(nguoiDung.chiNhanhId, id);
  }

  @Delete('muc-voucher/:id/vinh-vien')
  @Quyen('cau_hinh.diem_voucher')
  @GhiNhatKy('XOA_VINH_VIEN_MUC_VOUCHER', 'MUC_VOUCHER')
  @ApiOperation({ summary: 'Xóa vĩnh viễn mức voucher trong thùng rác' })
  xoaVinhVienMucVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.xoaVinhVienMucVoucher(nguoiDung.chiNhanhId, id);
  }

  // ============================================================================
  // 3. GIỮ ĐIỂM ĐỔI VOUCHER 30 PHÚT & HỦY / HOÀN ĐIỂM QUÁ HẠN (FR-KH-07, D16)
  // ============================================================================
  @Post('khach-hang/giu-diem/:giuId/huy')
  @Quyen('ban_hang.tich_diem')
  @GhiNhatKy('HUY_GIU_DIEM', 'GIU_DIEM')
  @ApiOperation({
    summary:
      'FR-KH-07: Gỡ voucher / hủy giữ điểm trước khi thanh toán — hoàn điểm ngay vào số dư và ghi HOAN_DIEM',
  })
  huyGiuDiemVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('giuId') giuId: string,
  ) {
    return this.khachHangService.huyGiuDiemVoucher(
      nguoiDung.chiNhanhId,
      giuId,
      nguoiDung.id,
    );
  }

  @Post('khach-hang/job-hoan-diem-giu')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('JOB_HOAN_DIEM_GIU', 'GIU_DIEM')
  @ApiOperation({
    summary:
      'FR-KH-07: Chạy job hoàn điểm tự động cho các bản ghi giữ điểm đã quá hạn 30 phút',
  })
  jobHoanDiemGiuQuaHan(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khachHangService.jobHoanDiemGiuQuaHan(nguoiDung.chiNhanhId);
  }

  @Post('khach-hang/job-doi-chieu-diem')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('JOB_DOI_CHIEU_DIEM', 'KHACH_HANG')
  @ApiOperation({
    summary:
      'FR-KH-12: Job đối chiếu số dư điểm (diem_hien_co vs tổng sổ cái lich_su_diem) — lệch thì tạo cảnh báo LECH_DIEM, không tự sửa',
  })
  jobDoiChieuDiem(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khachHangService.jobDoiChieuDiem(nguoiDung.chiNhanhId);
  }

  @Post('khach-hang/:id/giu-diem')
  @Quyen('ban_hang.tich_diem')
  @GhiNhatKy('GIU_DIEM_VOUCHER', 'GIU_DIEM')
  @ApiOperation({
    summary:
      'FR-KH-07 & D16: Giữ điểm đổi voucher tối đa 30 phút (mỗi hóa đơn tối đa 1 voucher đang giữ, trừ điểm ngay)',
  })
  giuDiemVoucher(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') khachHangId: string,
    @Body() dto: GiuDiemVoucherDto,
  ) {
    return this.khachHangService.giuDiemVoucher(
      nguoiDung.chiNhanhId,
      khachHangId,
      nguoiDung.id,
      dto,
    );
  }

  // ============================================================================
  // 4. HỒ SƠ, LỊCH SỬ MUA, LỊCH SỬ ĐIỂM & ĐIỀU CHỈNH ĐIỂM CHO QUẢN LÝ (FR-KH-09, FR-KH-10)
  // ============================================================================
  @Get('khach-hang')
  @Quyen('khach_hang.quan_ly')
  @ApiOperation({
    summary:
      'FR-KH-09: Danh sách khách hàng tìm theo số điện thoại hoặc tên (chỉ QUAN_LY — UR-KH-16)',
  })
  layDanhSachKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('trang') trang?: number,
    @Query('kichThuoc') kichThuoc?: number,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    return this.khachHangService.layDanhSachKhachHang(
      nguoiDung.chiNhanhId,
      tuKhoa,
      trang ? Number(trang) : 1,
      kichThuoc ? Number(kichThuoc) : 50,
      chiLayDaXoa === 'true',
    );
  }

  @Delete('khach-hang/:id')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('XOA_MEM_KHACH_HANG', 'KHACH_HANG')
  @ApiOperation({ summary: 'Xóa mềm khách hàng (chuyển vào thùng rác)' })
  xoaMemKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.xoaMemKhachHang(nguoiDung.chiNhanhId, id);
  }

  @Post('khach-hang/:id/khoi-phuc')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('KHOI_PHUC_KHACH_HANG', 'KHACH_HANG')
  @ApiOperation({ summary: 'Khôi phục khách hàng từ thùng rác' })
  khoiPhucKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.khoiPhucKhachHang(nguoiDung.chiNhanhId, id);
  }

  @Delete('khach-hang/:id/vinh-vien')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('XOA_VINH_VIEN_KHACH_HANG', 'KHACH_HANG')
  @ApiOperation({ summary: 'Xóa vĩnh viễn khách hàng trong thùng rác' })
  xoaVinhVienKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.xoaVinhVienKhachHang(nguoiDung.chiNhanhId, id);
  }

  @Get('khach-hang/:id')
  @Quyen('khach_hang.quan_ly')
  @ApiOperation({
    summary: 'FR-KH-09: Xem hồ sơ chi tiết khách hàng',
  })
  layChiTietKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.layChiTietKhachHang(nguoiDung.chiNhanhId, id);
  }

  @Patch('khach-hang/:id')
  @Quyen('khach_hang.quan_ly')
  @GhiNhatKy('CAP_NHAT_KHACH_HANG', 'KHACH_HANG')
  @ApiOperation({
    summary:
      'FR-KH-09: Sửa thông tin khách hàng (đổi SĐT kiểm trùng và ghi nhật ký giá trị trước/sau)',
  })
  capNhatKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CapNhatKhachHangDto,
  ) {
    return this.khachHangService.capNhatKhachHang(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.id,
      dto,
    );
  }

  @Get('khach-hang/:id/hoa-don')
  @Quyen('khach_hang.quan_ly')
  @ApiOperation({
    summary: 'FR-KH-09: Xem lịch sử mua hàng của khách hàng',
  })
  layLichSuHoaDonKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.layLichSuHoaDonKhachHang(
      nguoiDung.chiNhanhId,
      id,
    );
  }

  @Get('khach-hang/:id/lich-su-diem')
  @Quyen('khach_hang.quan_ly')
  @ApiOperation({
    summary: 'FR-KH-09: Xem lịch sử điểm khách hàng (chỉ đọc)',
  })
  layLichSuDiemKhachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khachHangService.layLichSuDiemKhachHang(
      nguoiDung.chiNhanhId,
      id,
    );
  }

  @Post('khach-hang/:id/dieu-chinh-diem')
  @Quyen('khach_hang.dieu_chinh_diem')
  @GhiNhatKy('DIEU_CHINH_DIEM_KHACH_HANG', 'KHACH_HANG')
  @ApiHeader({
    name: 'X-Token-Duyet',
    required: false,
    description:
      'Token duyệt PIN quản lý khi nhân viên cần điều chỉnh điểm tại chỗ',
  })
  @ApiOperation({
    summary:
      'FR-KH-10: Điều chỉnh điểm thủ công kèm lý do và người thực hiện (khach_hang.dieu_chinh_diem hoặc X-Token-Duyet)',
  })
  dieuChinhDiem(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: DieuChinhDiemDto,
    @Req() req: any,
  ) {
    const nguoiThucHienId = req.nguoiDuyetId || nguoiDung.id;
    return this.khachHangService.dieuChinhDiem(
      nguoiDung.chiNhanhId,
      id,
      nguoiThucHienId,
      dto,
    );
  }
}

