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
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { TrangThaiDonHang, TrangThaiPhieuNhan } from '@prisma/client';
import { MuaHangService } from './mua-hang.service';
import {
  TaoNhaCungCapDto,
  CapNhatNhaCungCapDto,
  GanHangHoaNccDto,
  TaoDonDatHangDto,
  CapNhatDonDatHangDto,
  GuiDonDatHangDto,
  YeuCauBoSungDonDto,
  TaoPhieuNhanHangDto,
  TaoPhieuTraHangDto,
  GhiGiamCongNoDto,
  ChotDoiSoatPhieuNhanDto,
  NhapGiaPhieuNhanDto,
} from './dto/mua-hang.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Mua Hàng & Công Nợ NCC (Giai đoạn 2)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class MuaHangController {
  constructor(private readonly muaHangService: MuaHangService) {}

  // 1. Nhà cung cấp (FR-MH-01)
  @Get('nha-cung-cap')
  @ApiOperation({ summary: 'FR-MH-01: Danh sách nhà cung cấp và mặt hàng cung ứng' })
  layDanhSachNcc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    return this.muaHangService.layDanhSachNcc(
      nguoiDung.chiNhanhId,
      chiLayDaXoa === 'true',
    );
  }

  @Post('nha-cung-cap')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('TAO_NHA_CUNG_CAP', 'NHA_CUNG_CAP')
  @ApiOperation({ summary: 'FR-MH-01: Tạo nhà cung cấp mới' })
  taoNcc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoNhaCungCapDto,
  ) {
    return this.muaHangService.taoNcc(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('nha-cung-cap/:id')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('CAP_NHAT_NHA_CUNG_CAP', 'NHA_CUNG_CAP')
  @ApiOperation({ summary: 'FR-MH-01: Cập nhật thông tin nhà cung cấp' })
  capNhatNcc(@Param('id') id: string, @Body() dto: CapNhatNhaCungCapDto) {
    return this.muaHangService.capNhatNcc(id, dto);
  }

  @Delete('nha-cung-cap/:id')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('XOA_MEM_NHA_CUNG_CAP', 'NHA_CUNG_CAP')
  @ApiOperation({ summary: 'Xóa mềm nhà cung cấp (chuyển vào thùng rác)' })
  xoaMemNcc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.muaHangService.xoaMemNcc(nguoiDung.chiNhanhId, id);
  }

  @Post('nha-cung-cap/:id/khoi-phuc')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('KHOI_PHUC_NHA_CUNG_CAP', 'NHA_CUNG_CAP')
  @ApiOperation({ summary: 'Khôi phục nhà cung cấp từ thùng rác' })
  khoiPhucNcc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.muaHangService.khoiPhucNcc(nguoiDung.chiNhanhId, id);
  }

  @Delete('nha-cung-cap/:id/vinh-vien')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('XOA_VINH_VIEN_NHA_CUNG_CAP', 'NHA_CUNG_CAP')
  @ApiOperation({ summary: 'Xóa vĩnh viễn nhà cung cấp trong thùng rác' })
  xoaVinhVienNcc(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.muaHangService.xoaVinhVienNcc(nguoiDung.chiNhanhId, id);
  }

  @Put('nha-cung-cap/:id/hang-hoa')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('GAN_HANG_HOA_NCC', 'NHA_CUNG_CAP')
  @ApiOperation({
    summary: 'FR-MH-01: Gán danh sách mặt hàng cung ứng của nhà cung cấp (chỉ liên kết 2 chiều, không lưu giá cố định)',
  })
  ganHangHoaChoNcc(
    @Param('id') id: string,
    @Body() dto: GanHangHoaNccDto,
  ) {
    return this.muaHangService.ganHangHoaChoNcc(id, dto);
  }

  @Get('nha-cung-cap/:id/hang-hoa')
  @ApiOperation({
    summary: 'FR-MH-01: Danh sách mặt hàng NCC cung cấp',
  })
  layHangHoaTheoNcc(@Param('id') id: string) {
    return this.muaHangService.layHangHoaTheoNcc(id);
  }

  @Get('nha-cung-cap/theo-hang-hoa/:hangHoaId')
  @ApiOperation({
    summary: 'FR-MH-01: Danh sách NCC cung cấp mặt hàng',
  })
  layNccTheoHangHoa(@Param('hangHoaId') hangHoaId: string) {
    return this.muaHangService.layNccTheoHangHoa(hangHoaId);
  }

  @Get('hang-hoa/:id/nha-cung-cap')
  @ApiOperation({
    summary: 'FR-MH-01: Danh sách NCC cung cấp mặt hàng (route alias)',
  })
  layNccTheoHangHoaAlias(@Param('id') id: string) {
    return this.muaHangService.layNccTheoHangHoa(id);
  }

  // 2. Đề xuất mua hàng & Lịch sử mua hàng (FR-MH-02, FR-MH-09, D10)
  @Get('mua-hang/de-xuat')
  @Quyen('mua_hang.ghi')
  @ApiOperation({
    summary:
      'FR-MH-02 & D10: Đề xuất số lượng đặt mua theo tốc độ bán 7/14 ngày, tồn khả dụng, PO đang chờ về và quy đổi UOM nhập',
  })
  layDeXuatMuaHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('soNgayDuTru') soNgayDuTru?: string,
  ) {
    const ngayDuTru = soNgayDuTru ? Number(soNgayDuTru) : 7;
    return this.muaHangService.layDeXuatDatHang(
      nguoiDung.chiNhanhId,
      Number.isFinite(ngayDuTru) && ngayDuTru > 0 ? ngayDuTru : 7,
    );
  }

  @Post('mua-hang/de-xuat/phan-tich-ai')
  @Quyen('mua_hang.ghi')
  @ApiOperation({
    summary:
      'AI Purchasing Agent: Phân tích đề xuất đặt hàng kết hợp FEFO, thời tiết 5 ngày, tin tức thị trường & ghi chú tình huống từ Quản lý',
  })
  phanTichDeXuatBangAi(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body()
    body?: {
      soNgayDuTru?: number;
      ghiChuQuanLy?: string;
      khuVuc?: string;
      batTraCuuBenNgoai?: boolean;
    },
  ) {
    const ngayDuTru = body?.soNgayDuTru ? Number(body.soNgayDuTru) : 7;
    return this.muaHangService.phanTichDeXuatDatHangBangAi(
      nguoiDung.chiNhanhId,
      Number.isFinite(ngayDuTru) && ngayDuTru > 0 ? ngayDuTru : 7,
      {
        ghiChuQuanLy: body?.ghiChuQuanLy,
        khuVuc: body?.khuVuc,
        batTraCuuBenNgoai: body?.batTraCuuBenNgoai,
      },
    );
  }

  @Get('don-dat-hang/de-xuat')
  @Quyen('mua_hang.ghi')
  @ApiOperation({
    summary: 'FR-MH-02 & D10: Đề xuất số lượng đặt mua (route alias)',
  })
  layDeXuatDatHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('soNgayDuTru') soNgayDuTru?: string,
  ) {
    const ngayDuTru = soNgayDuTru ? Number(soNgayDuTru) : 7;
    return this.muaHangService.layDeXuatDatHang(
      nguoiDung.chiNhanhId,
      Number.isFinite(ngayDuTru) && ngayDuTru > 0 ? ngayDuTru : 7,
    );
  }

  @Get('mua-hang/lich-su')
  @Quyen('mua_hang.ghi')
  @ApiOperation({
    summary:
      'FR-MH-09: Lịch sử nhập hàng, thời gian giao và mức tiêu thụ trung bình ngày/tuần',
  })
  layLichSuMuaHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('hangHoaId') hangHoaId?: string,
  ) {
    return this.muaHangService.layLichSuMuaHang(
      nguoiDung.chiNhanhId,
      hangHoaId,
    );
  }

  // 3. Đơn đặt hàng (FR-MH-03, FR-MH-07, D12)
  @Get('don-dat-hang')
  @Quyen('nhan_hang.ghi')
  @ApiOperation({ summary: 'FR-MH-03: Danh sách đơn đặt hàng nhà cung cấp' })
  layDanhSachDonDatHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('trangThai') trangThai?: TrangThaiDonHang,
    @Query('nccId') nccId?: string,
  ) {
    return this.muaHangService.layDanhSachDonDatHang(
      nguoiDung.chiNhanhId,
      trangThai,
      nccId,
    );
  }

  @Get('don-dat-hang/:id')
  @Quyen('nhan_hang.ghi')
  @ApiOperation({ summary: 'FR-MH-03: Chi tiết đơn đặt hàng và tiến độ nhận hàng' })
  layChiTietDonDatHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.muaHangService.layChiTietDonDatHang(nguoiDung.chiNhanhId, id);
  }

  @Post('don-dat-hang')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('TAO_DON_DAT_HANG', 'DON_DAT_HANG')
  @ApiOperation({ summary: 'FR-MH-03: Lập đơn đặt hàng nháp' })
  taoDonDatHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoDonDatHangDto,
  ) {
    return this.muaHangService.taoDonDatHang(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('don-dat-hang/:id')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('CAP_NHAT_DON_DAT_HANG', 'DON_DAT_HANG')
  @ApiOperation({
    summary: 'FR-MH-03: Sửa và xác nhận xem xét số lượng đặt của đơn đặt hàng nháp',
  })
  capNhatDonDatHang(
    @Param('id') id: string,
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: CapNhatDonDatHangDto,
  ) {
    return this.muaHangService.capNhatDonDatHang(id, nguoiDung.hoTen, dto);
  }

  @Post('don-dat-hang/:id/gui')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('GUI_DON_DAT_HANG', 'DON_DAT_HANG')
  @ApiOperation({
    summary:
      'FR-MH-03 & D12: Gửi đơn đặt hàng cho NCC (kiểm tra da_xem_xet, sinh mẫu Zalo/PDF)',
  })
  guiDonDatHang(@Param('id') id: string, @Body() dto: GuiDonDatHangDto) {
    return this.muaHangService.guiDonDatHang(id, dto);
  }

  @Post('don-dat-hang/:id/huy')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('HUY_DON_DAT_HANG', 'DON_DAT_HANG')
  @ApiOperation({ summary: 'FR-MH-03: Hủy đơn đặt hàng khi chưa nhận hàng' })
  huyDonDatHang(@Param('id') id: string) {
    return this.muaHangService.huyDonDatHang(id);
  }

  @Post('don-dat-hang/:id/yeu-cau-bo-sung')
  @Quyen('nhan_hang.ghi')
  @GhiNhatKy('YEU_CAU_BO_SUNG_DON', 'DON_DAT_HANG')
  @ApiOperation({
    summary: 'FR-MH-07: Ghi nhận yêu cầu nhà cung cấp giao bổ sung khi còn thiếu/lỗi',
  })
  yeuCauBoSungDonHang(
    @Param('id') id: string,
    @Body() dto: YeuCauBoSungDonDto,
  ) {
    return this.muaHangService.yeuCauBoSungDonHang(id, dto);
  }

  private duocXemGiaNhap(nguoiDung: ThongTinNguoiDung): boolean {
    const quyen = nguoiDung.danhSachQuyen || [];
    return quyen.includes('nhap_hang.nhap_gia') || quyen.includes('bao_cao.tai_chinh');
  }

  // 4. Nhận hàng, Đối soát & Nhập giá NCC (FR-MH-04, FR-MH-05, D11, D13)
  @Get('phieu-nhan-hang')
  @Quyen('nhan_hang.ghi')
  @ApiOperation({ summary: 'FR-MH-04: Danh sách phiếu nhận hàng (hỗ trợ lọc theo trạng thái quy trình)' })
  async layDanhSachPhieuNhanHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('donDatHangId') donDatHangId?: string,
    @Query('nccId') nccId?: string,
    @Query('trangThai') trangThai?: TrangThaiPhieuNhan,
  ) {
    const ds = await this.muaHangService.layDanhSachPhieuNhanHang(
      nguoiDung.chiNhanhId,
      donDatHangId,
      nccId,
      trangThai,
    );
    if (this.duocXemGiaNhap(nguoiDung) || !Array.isArray(ds)) {
      return ds;
    }
    return ds.map((p: any) => ({
      ...p,
      tongTien: null,
      tongGiaTri: null,
      dong: Array.isArray(p.dong)
        ? p.dong.map((d: any) => ({
            ...d,
            giaNhap: null,
            donGia: null,
            thanhTien: null,
          }))
        : p.dong,
    }));
  }

  @Post('phieu-nhan-hang')
  @Quyen('nhan_hang.ghi')
  @GhiNhatKy('TAO_PHIEU_NHAN_HANG', 'PHIEU_NHAN_HANG')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Khóa chống tạo trùng chứng từ nhận hàng (Mục 8.1 SRS)',
  })
  @ApiOperation({
    summary:
      'FR-MH-04, D11, D13: Lập phiếu nhận hàng, kiểm tra lô/hạn, gắn mức cảnh báo tại lô, cộng tồn qua KhoService và ghi công nợ',
  })
  taoPhieuNhanHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoPhieuNhanHangDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.muaHangService.taoPhieuNhanHang(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
      idempotencyKey,
    );
  }

  @Get('phieu-nhan-hang/:id/doi-soat')
  @Quyen('nhan_hang.ghi')
  @ApiOperation({
    summary: 'FR-MH-05: Đối soát dòng đặt và dòng nhận, phát hiện SAI_HANG',
  })
  doiSoatPhieuNhan(@Param('id') id: string) {
    return this.muaHangService.doiSoatPhieuNhan(id);
  }

  @Post('phieu-nhan-hang/:id/chot-doi-soat')
  @Quyen('nhan_hang.ghi')
  @GhiNhatKy('CHOT_DOI_SOAT_PHIEU_NHAN', 'PHIEU_NHAN_HANG')
  @ApiOperation({
    summary:
      'FR-MH-05: Xác nhận hàng thiếu & hàng lỗi (chốt đối soát số lượng, chuyển sang CHO_NHAP_GIA_NCC, chưa chốt công nợ)',
  })
  chotDoiSoatPhieuNhan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: ChotDoiSoatPhieuNhanDto,
  ) {
    return this.muaHangService.chotDoiSoatPhieuNhan(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Post('phieu-nhan-hang/:id/nhap-gia')
  @Quyen('nhap_hang.nhap_gia')
  @GhiNhatKy('NHAP_GIA_PHIEU_NHAN', 'PHIEU_NHAN_HANG')
  @ApiOperation({
    summary:
      'Quản lý nhập hoặc cập nhật giá NCC báo sau khi đã xác nhận hàng thiếu/lỗi — cập nhật giá vốn lô FEFO & chốt công nợ NCC trên hàng đạt chuẩn',
  })
  nhapGiaPhieuNhan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: NhapGiaPhieuNhanDto,
  ) {
    return this.muaHangService.nhapGiaPhieuNhan(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
    );
  }

  // 5. Trả hàng (FR-MH-06)
  @Get('phieu-tra-hang')
  @Quyen('mua_hang.ghi')
  @ApiOperation({ summary: 'FR-MH-06: Danh sách phiếu trả hàng nhà cung cấp' })
  layDanhSachPhieuTraHang(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.muaHangService.layDanhSachPhieuTraHang(nguoiDung.chiNhanhId);
  }

  @Get('phieu-tra-hang/:id')
  @Quyen('mua_hang.ghi')
  @ApiOperation({ summary: 'FR-MH-06: Xem chi tiết phiếu trả hàng nhà cung cấp' })
  layChiTietPhieuTraHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.muaHangService.layChiTietPhieuTraHang(nguoiDung.chiNhanhId, id);
  }

  @Post('phieu-tra-hang')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('TAO_PHIEU_TRA_HANG', 'PHIEU_TRA_HANG')
  @ApiOperation({
    summary:
      'FR-MH-06: Lập phiếu trả hàng NCC (hàng chưa vào tồn không trừ kho; hàng đã vào tồn trừ lô và giảm công nợ)',
  })
  taoPhieuTraHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoPhieuTraHangDto,
  ) {
    return this.muaHangService.taoPhieuTraHang(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Post('phieu-tra-hang/:id/xac-nhan')
  @Quyen('mua_hang.ghi')
  @GhiNhatKy('XAC_NHAN_PHIEU_TRA_HANG', 'PHIEU_TRA_HANG')
  @ApiOperation({
    summary: 'FR-MH-06: Xác nhận hoàn tất phiếu trả hàng đang chờ duyệt',
  })
  xacNhanPhieuTraHang(
    @Param('id') id: string,
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
  ) {
    return this.muaHangService.xacNhanPhieuTraHang(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.hoTen,
    );
  }

  // 6. Công nợ NCC (FR-MH-08)
  @Get('cong-no-ncc')
  @Quyen('bao_cao.tai_chinh')
  @ApiOperation({
    summary: 'FR-MH-08: Tra cứu sổ cái công nợ nhà cung cấp (GHI_NO - GHI_GIAM)',
  })
  laySoCongNo(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('nccId') nccId?: string,
  ) {
    return this.muaHangService.laySoCongNo(nguoiDung.chiNhanhId, nccId);
  }

  @Get('cong-no-ncc/tong-hop')
  @Quyen('bao_cao.tai_chinh')
  @ApiOperation({
    summary: 'FR-MH-08: Tổng hợp dư nợ hiện tại của toàn bộ nhà cung cấp',
  })
  layTongHopCongNo(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.muaHangService.layTongHopCongNo(nguoiDung.chiNhanhId);
  }

  @Post('cong-no-ncc/thanh-toan')
  @Quyen('bao_cao.tai_chinh')
  @GhiNhatKy('THANH_TOAN_CONG_NO', 'CONG_NO_NCC')
  @ApiOperation({ summary: 'Ghi giảm công nợ khi thanh toán cho nhà cung cấp' })
  thanhToanCongNo(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: GhiGiamCongNoDto,
  ) {
    return this.muaHangService.thanhToanCongNo(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Delete('phieu-nhan-hang/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu nhận hàng bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuNhanHang(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }

  @Delete('phieu-tra-hang/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu trả hàng NCC bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuTraHang(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }
}
