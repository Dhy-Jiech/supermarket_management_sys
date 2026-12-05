import {
  Controller,
  Get,
  Post,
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
import { KhoService } from './kho.service';
import {
  CapNhatMucCanhBaoLoDto,
  XuLyCanDateDto,
  TaoPhieuHuyHangDto,
  DinhAnhHangLoiDto,
  GhiNhanDongSoatHanDto,
} from './dto/kho.dto';
import { TrangThaiLo, LoaiCanhBao, TrangThaiPhieu } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Kho & Lô Hàng (Giai đoạn 2)')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class KhoController {
  constructor(private readonly khoService: KhoService) {}

  // 1. Tồn kho & Quản lý lô hàng (FR-KHO-01, D11)
  @Get('ton-kho')
  @ApiOperation({
    summary: 'FR-KHO-01: Tra cứu tồn kho theo mặt hàng, quy đổi ra đơn vị bán và lô',
  })
  layTonKho(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('hangHoaId') hangHoaId?: string,
  ) {
    return this.khoService.layTonKho(nguoiDung.chiNhanhId, hangHoaId);
  }

  private duocXemGiaVon(nguoiDung: ThongTinNguoiDung): boolean {
    const quyen = nguoiDung.danhSachQuyen || [];
    return quyen.includes('nhap_hang.nhap_gia') || quyen.includes('bao_cao.tai_chinh');
  }

  @Get('lo-hang')
  @Quyen('kho.xem')
  @ApiOperation({
    summary: 'FR-KHO-01: Danh sách lô hàng kèm hạn sử dụng và mức cảnh báo 1/2 gắn tại lô',
  })
  async layDanhSachLoHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('hangHoaId') hangHoaId?: string,
    @Query('trangThai') trangThai?: string,
    @Query('chiConTon') chiConTon?: string,
    @Query('tuKhoa') tuKhoa?: string,
  ) {
    const chiConTonBool = chiConTon === 'true' || chiConTon === '1';
    const ds = await this.khoService.layDanhSachLoHang(
      nguoiDung.chiNhanhId,
      hangHoaId,
      trangThai,
      chiConTonBool,
      tuKhoa,
    );
    if (this.duocXemGiaVon(nguoiDung) || !Array.isArray(ds)) {
      return ds;
    }
    return ds.map((lo: any) => ({ ...lo, giaNhap: null }));
  }

  @Patch('lo-hang/:id/muc-canh-bao')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('CAP_NHAT_MUC_CANH_BAO_LO', 'LO_HANG')
  @ApiOperation({
    summary: 'D11: Cập nhật mức cảnh báo cận date 1 và 2 trực tiếp trên lô hàng',
  })
  capNhatMucCanhBaoLo(
    @Param('id') id: string,
    @Body() dto: CapNhatMucCanhBaoLoDto,
  ) {
    return this.khoService.capNhatMucCanhBaoLo(id, dto);
  }

  // 2. Sổ cái biến động tồn (FR-KHO-03 / Mục 5.3)
  @Get('bien-dong-ton')
  @Quyen('kho.duyet')
  @ApiOperation({
    summary: 'Tra cứu sổ cái biến động tồn kho (Append-only)',
  })
  laySoBienDongTon(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('hangHoaId') hangHoaId?: string,
    @Query('loHangId') loHangId?: string,
    @Query('tuNgay') tuNgay?: string,
    @Query('denNgay') denNgay?: string,
  ) {
    return this.khoService.laySoBienDongTon(
      nguoiDung.chiNhanhId,
      hangHoaId,
      loHangId,
      tuNgay,
      denNgay,
    );
  }

  // 3. Cảnh báo (FR-KHO-04)
  @Get('canh-bao')
  @ApiOperation({
    summary:
      'FR-KHO-04: Danh sách thông báo/cảnh báo hỗ trợ lọc theo phân loại, mức độ và trạng thái đọc',
  })
  layDanhSachCanhBao(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('loai') loai?: LoaiCanhBao,
    @Query('daXem') daXem?: string,
    @Query('is_read') isRead?: string,
    @Query('chuaXem') chuaXem?: string,
    @Query('nhomThongBao') nhomThongBao?: string,
    @Query('category') category?: string,
    @Query('mucDoNghiemTrong') mucDoNghiemTrong?: string,
    @Query('severity') severity?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    let filterDaXem: boolean | undefined;
    const rawDaXem = daXem ?? isRead;
    if (rawDaXem !== undefined) filterDaXem = rawDaXem === 'true';
    else if (chuaXem === 'true') filterDaXem = false;

    return this.khoService.layDanhSachCanhBao(
      nguoiDung.chiNhanhId,
      loai,
      filterDaXem,
      nhomThongBao ?? category,
      mucDoNghiemTrong ?? severity,
      limit ? parseInt(limit, 10) : 30,
      page ? parseInt(page, 10) : 1,
    );
  }

  @Get('canh-bao/thong-ke')
  @ApiOperation({
    summary: 'Thống kê số lượng thông báo chưa đọc theo từng phân loại',
  })
  layThongKeCanhBao(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khoService.layThongKeCanhBaoChuaDoc(nguoiDung.chiNhanhId);
  }

  @Post('canh-bao/da-xem-tat-ca')
  @ApiOperation({
    summary: 'Đánh dấu đã đọc toàn bộ thông báo hoặc theo phân loại',
  })
  danhDauDaXemTatCa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('nhomThongBao') nhomThongBao?: string,
    @Query('category') category?: string,
    @Body() body?: { nhomThongBao?: string; category?: string },
  ) {
    return this.khoService.danhDauDaXemTatCa(
      nguoiDung.chiNhanhId,
      nhomThongBao ?? category ?? body?.nhomThongBao ?? body?.category,
    );
  }

  @Post('canh-bao/:id/da-xem')
  @ApiOperation({ summary: 'FR-KHO-04: Đánh dấu đã xem cảnh báo (POST)' })
  danhDauDaXemCanhBaoPost(@Param('id') id: string) {
    return this.khoService.danhDauDaXemCanhBao(id);
  }

  @Patch('canh-bao/:id/da-xem')
  @ApiOperation({ summary: 'FR-KHO-04: Đánh dấu đã xem cảnh báo (PATCH)' })
  danhDauDaXemCanhBaoPatch(@Param('id') id: string) {
    return this.khoService.danhDauDaXemCanhBao(id);
  }

  @Delete('canh-bao/:id')
  @ApiOperation({ summary: 'Xóa một thông báo / cảnh báo cụ thể' })
  xoaCanhBao(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khoService.xoaCanhBao(nguoiDung.chiNhanhId, id);
  }

  @Delete('canh-bao')
  @ApiOperation({
    summary: 'Xóa hàng loạt thông báo / cảnh báo (tất cả hoặc chỉ thông báo đã đọc)',
  })
  xoaHangLoatCanhBao(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('chiDaXem') chiDaXem?: string,
    @Query('nhomThongBao') nhomThongBao?: string,
    @Query('category') category?: string,
  ) {
    return this.khoService.xoaHangLoatCanhBao(
      nguoiDung.chiNhanhId,
      chiDaXem === 'true',
      nhomThongBao ?? category,
    );
  }

  // 4. Xử lý hàng cận date & theo dõi thu hồi vốn (FR-KHO-05, FR-KHO-06, D14)
  @Get('can-date/:loHangId/phuong-an')
  @Quyen('can_date.xu_ly')
  @ApiOperation({
    summary: 'FR-KHO-05: Lấy đề xuất phương án xử lý lô hàng cận date (HA_GIA / COMBO)',
  })
  layPhuongAnCanDate(@Param('loHangId') loHangId: string) {
    return this.khoService.layPhuongAnCanDate(loHangId);
  }

  @Post('can-date/:loHangId/ap-dung')
  @Quyen('can_date.xu_ly')
  @GhiNhatKy('XU_LY_CAN_DATE', 'LO_HANG')
  @ApiOperation({
    summary: 'FR-KHO-05 & D14: Áp dụng phương án xả hàng cận date (hạ giá hoặc combo)',
  })
  apDungCanDate(
    @Param('loHangId') loHangId: string,
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: XuLyCanDateDto,
  ) {
    return this.khoService.xuLyCanDate(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
      loHangId,
    );
  }

  @Post('kho/xu-ly-can-date')
  @Quyen('can_date.xu_ly')
  @GhiNhatKy('XU_LY_CAN_DATE', 'LO_HANG')
  @ApiOperation({
    summary: 'FR-KHO-05 & D14: Áp dụng phương án xả hàng cận date (route alias)',
  })
  xuLyCanDate(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: XuLyCanDateDto,
  ) {
    return this.khoService.xuLyCanDate(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Get('can-date/:loHangId/thu-hoi-von')
  @Quyen('can_date.xu_ly')
  @ApiOperation({
    summary:
      'FR-KHO-06: Theo dõi thu hồi vốn của lô cận date, tự động kết thúc khuyến mãi khi hòa vốn/hết hàng',
  })
  theoDoiThuHoiVonCanDate(@Param('loHangId') loHangId: string) {
    return this.khoService.theoDoiThuHoiVonCanDate(loHangId);
  }

  // 5. Tác vụ quét hạn sử dụng (FR-KHO-03, Mục 4.3)
  @Post('kho/job-quet-han')
  @Quyen('kho.duyet')
  @GhiNhatKy('JOB_QUET_HAN', 'KHO')
  @ApiOperation({
    summary:
      'FR-KHO-03 & D11: Chạy job quét hạn sử dụng theo mức cảnh báo của từng lô hàng',
  })
  jobQuetHanSuDung(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khoService.jobQuetHanSuDung(nguoiDung.chiNhanhId);
  }

  // 6. Phiếu hủy hàng & hao hụt (FR-KHO-07, FR-KK-06)
  @Post('phieu-huy-hang')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('TAO_PHIEU_HUY_HANG', 'PHIEU_HUY_HANG')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Khóa chống tạo trùng chứng từ hủy hàng (Mục 8.1 SRS)',
  })
  @ApiOperation({
    summary: 'FR-KHO-07: Lập phiếu hủy hàng lỗi / hết hạn (trạng thái CHO_DUYET)',
  })
  taoPhieuHuyHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoPhieuHuyHangDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.khoService.taoPhieuHuyHang(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
      idempotencyKey,
    );
  }

  @Get('phieu-huy-hang')
  @Quyen('kho.xem')
  @ApiOperation({ summary: 'FR-KHO-07: Danh sách phiếu hủy hàng' })
  async layDanhSachPhieuHuyHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('trangThai') trangThai?: TrangThaiPhieu,
  ) {
    const ds = await this.khoService.layDanhSachPhieuHuyHang(
      nguoiDung.chiNhanhId,
      trangThai,
    );
    if (this.duocXemGiaVon(nguoiDung) || !Array.isArray(ds)) {
      return ds;
    }
    return ds.map((p: any) => ({ ...p, chiPhiHaoHut: null }));
  }

  @Get('phieu-huy-hang/:id')
  @Quyen('kho.xem')
  @ApiOperation({ summary: 'FR-KHO-07: Xem chi tiết phiếu hủy hàng' })
  async layChiTietPhieuHuyHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    const ct: any = await this.khoService.layChiTietPhieuHuyHang(
      nguoiDung.chiNhanhId,
      id,
    );
    if (this.duocXemGiaVon(nguoiDung) || !ct) {
      return ct;
    }
    return {
      ...ct,
      chiPhiHaoHut: null,
      dong: Array.isArray(ct.dong)
        ? ct.dong.map((d: any) => ({ ...d, giaVon: null, thanhTien: null }))
        : ct.dong,
    };
  }

  @Post('phieu-huy-hang/:id/xac-nhan')
  @Quyen('kho.duyet')
  @GhiNhatKy('XAC_NHAN_HUY_HANG', 'PHIEU_HUY_HANG')
  @ApiOperation({
    summary:
      'FR-KHO-07: Quản lý xác nhận phiếu hủy hàng (trừ lô, ghi bien_dong_ton HUY, tính chi_phi_hao_hut)',
  })
  xacNhanPhieuHuyHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    const nguoiXacNhanId = req.nguoiDuyetId || nguoiDung.id;
    return this.khoService.xacNhanPhieuHuyHang(
      nguoiDung.chiNhanhId,
      id,
      nguoiXacNhanId,
      nguoiDung.hoTen,
    );
  }

  @Post('phieu-huy-hang/:id/huy-phieu')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('HUY_PHIEU_HUY_HANG', 'PHIEU_HUY_HANG')
  @ApiOperation({
    summary: 'FR-KHO-07: Hủy phiếu hủy hàng (DA_HUY) chỉ khi chưa xác nhận',
  })
  huyPhieuHuyHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khoService.huyPhieuHuyHang(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.id,
    );
  }

  @Post('phieu-huy-hang/:id/anh')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('DINH_ANH_HANG_LOI', 'PHIEU_HUY_HANG')
  @ApiOperation({
    summary: 'FR-KHO-07: Đính kèm ảnh hàng lỗi cho phiếu hủy hàng',
  })
  dinhAnhHangLoi(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: DinhAnhHangLoiDto,
  ) {
    return this.khoService.dinhAnhHangLoi(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.hoTen,
      dto,
    );
  }

  // 7. Danh sách soát hạn trên kệ (QT-13, FR-KHO-08)
  @Get('soat-han/hom-nay')
  @Quyen('kiem_ke.thuc_hien')
  @ApiOperation({
    summary: 'FR-KHO-08 (QT-13): Lấy danh sách soát hạn trên kệ của ngày hôm nay',
  })
  layDanhSachSoatHanHomNay(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.khoService.layDanhSachSoatHanHomNay(nguoiDung.chiNhanhId);
  }

  @Post('soat-han/dong/:id/ghi-nhan')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('GHI_NHAN_SOAT_HAN', 'DONG_SOAT_HAN')
  @ApiOperation({
    summary:
      'FR-KHO-08 (QT-13): Ghi nhận kết quả soát hạn 1 dòng (tự sinh phiếu hủy / phiếu điều chỉnh nếu có gỡ kệ hoặc chênh lệch)',
  })
  ghiNhanDongSoatHan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: GhiNhanDongSoatHanDto,
  ) {
    return this.khoService.ghiNhanDongSoatHan(
      nguoiDung.chiNhanhId,
      id,
      nguoiDung.id,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Post('soat-han/:id/hoan-tat')
  @Quyen('kiem_ke.thuc_hien')
  @GhiNhatKy('HOAN_TAT_SOAT_HAN', 'DANH_SACH_SOAT_HAN')
  @ApiOperation({
    summary:
      'FR-KHO-08 (QT-13): Hoàn tất danh sách soát hạn trong ngày (còn dòng chưa soát sẽ giữ DANG_SOAT chuyển sang ngày sau)',
  })
  hoanTatDanhSachSoatHan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.khoService.hoanTatDanhSachSoatHan(nguoiDung.chiNhanhId, id);
  }

  @Delete('phieu-huy-hang/:id')
  @ApiOperation({ summary: 'Chặn xóa phiếu hủy hàng bất biến (SRS 1.4 & 8.1)' })
  xoaPhieuHuyHang(@Param('id') _id: string) {
    throw new ConflictException({
      maLoi: 'CHUNG_TU_BAT_BIEN',
      thongDiep: 'Chứng từ kế toán bất biến không được phép xóa',
    });
  }
}
