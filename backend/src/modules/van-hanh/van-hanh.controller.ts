import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { VanHanhService } from './van-hanh.service';
import {
  DangKySanPhamAiDto,
  GhiNhanSaoLuuDto,
  KiemThuAiDto,
  PhanHoiAiDto,
} from './dto/van-hanh.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Vận Hành, Sức Khỏe Hệ Thống & Tác Vụ Nền (SRS Mục 4.3, 9, 10)')
@Controller()
@UseInterceptors(NhatKyInterceptor)
export class VanHanhController {
  constructor(private readonly vanHanhService: VanHanhService) { }

  /**
   * Endpoint kiểm tra sức khỏe công khai (không cần JWT) để POS kiểm tra mỗi 5 giây (SRS 4.5, NFR-12)
   */
  @Get('suc-khoe')
  @ApiOperation({
    summary:
      'NFR-12 & SRS 4.5: Kiểm tra sức khỏe hệ thống (CSDL, hàng đợi outbox, dung lượng đĩa trống, phiên bản API/POS)',
  })
  kiemTraSucKhoe() {
    return this.vanHanhService.kiemTraSucKhoe();
  }

  @Get('van-hanh/lan-chay-job')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, QuyenGuard)
  @Quyen('tai_khoan.quan_ly')
  @ApiOperation({
    summary:
      'NFR-13 & SRS 4.3: Tra cứu lịch sử chạy các tác vụ nền (lan_chay_job)',
  })
  layDanhSachLanChayJob(
    @Query('tenJob') tenJob?: string,
    @Query('gioiHan') gioiHan?: number,
  ) {
    return this.vanHanhService.layDanhSachLanChayJob(
      tenJob,
      gioiHan ? Number(gioiHan) : 50,
    );
  }

  @Post('van-hanh/dong-bo-outbox')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, QuyenGuard)
  @Quyen('tai_khoan.quan_ly')
  @ApiOperation({
    summary:
      'SRS 4.2 & 4.3: Phát các sự kiện chưa phát trong su_kien_outbox qua WebSocket (idempotent)',
  })
  dongBoOutbox(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.vanHanhService.dongBoOutbox(nguoiDung.chiNhanhId);
  }

  @Post('van-hanh/chay-bu-hom-nay')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, QuyenGuard)
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('CHAY_BU_JOB_VAN_HANH', 'LAN_CHAY_JOB')
  @ApiOperation({
    summary:
      'SRS 4.3: Kiểm tra và chạy bù các job hàng ngày (quet-han-su-dung, het-han-qr, hoan-diem-giu, dong-bo-outbox) nếu hôm nay chưa chạy',
  })
  chayBuKhiKhoiDong(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.vanHanhService.chayBuKhiKhoiDong(nguoiDung.chiNhanhId);
  }

  @Post('van-hanh/don-dep-thung-rac')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, QuyenGuard)
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('DON_DEP_THUNG_RAC', 'LAN_CHAY_JOB')
  @ApiOperation({
    summary:
      'Xóa vĩnh viễn các bản ghi đã xóa mềm quá số ngày cấu hình (he_thong.so_ngay_luu_thung_rac)',
  })
  donDepThungRac(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.vanHanhService.donDepDuLieuDaXoa(nguoiDung.chiNhanhId);
  }

  @Post('van-hanh/sao-luu/ghi-nhan')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, QuyenGuard)
  @Quyen('tai_khoan.quan_ly')
  @GhiNhatKy('GHI_NHAN_SAO_LUU', 'LAN_CHAY_JOB')
  @ApiOperation({
    summary:
      'SRS 10.4 & NFR-13: Ghi nhận kết quả chạy sao lưu pg_dump (nếu lỗi tạo cảnh báo cho quản lý)',
  })
  ghiNhanKetQuaSaoLuu(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: GhiNhanSaoLuuDto,
  ) {
    return this.vanHanhService.ghiNhanKetQuaSaoLuu(
      nguoiDung.chiNhanhId,
      dto,
    );
  }

  @Get('ai/trang-thai')
  @ApiOperation({
    summary:
      'Kiểm tra trạng thái khởi chạy & nạp sẵn (preload/warmup) của dịch vụ AI Camera',
  })
  layTrangThaiAi() {
    return this.vanHanhService.layTrangThaiAi();
  }

  @Post('ai/kiem-thu')
  @ApiOperation({
    summary:
      'SRS 8.5 & NFR: Proxy kiểm thử ngoại quan AI từ camera POS (chuyển tiếp /api/inspect hoặc mock fallback an toàn)',
  })
  kiemThuAi(@Body() dto: KiemThuAiDto) {
    return this.vanHanhService.kiemThuNgoaiQuan(dto);
  }

  @Post('ai/phan-hoi')
  @ApiOperation({
    summary:
      'Gửi phản hồi Active Learning (Thưởng/Phạt) từ màn hình kiểm thử POS sang AI Camera server',
  })
  guiPhanHoiAi(@Body() dto: PhanHoiAiDto) {
    return this.vanHanhService.guiPhanHoiAi(dto);
  }

  @Post('ai/dang-ky-san-pham')
  @ApiOperation({
    summary:
      'Đăng ký / Thêm sản phẩm mẫu (FAISS + PatchCore) từ camera POS để AI nhận diện & phát hiện lỗi cho các lần sau',
  })
  dangKySanPhamAi(@Body() dto: DangKySanPhamAiDto) {
    return this.vanHanhService.dangKySanPhamAi(dto);
  }

  @Post('ai/reset-du-lieu')
  @ApiOperation({
    summary:
      'Reset toàn bộ dữ liệu sản phẩm & phản hồi đã huấn luyện của AI Camera (FAISS, PatchCore, Feedback) và khởi động lại AI server',
  })
  resetDuLieuHuanLuyenAi() {
    return this.vanHanhService.resetDuLieuHuanLuyenAi();
  }
}

