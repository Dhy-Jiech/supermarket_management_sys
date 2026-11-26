import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DanhMucService } from './danh-muc.service';
import {
  TaoNhomHangDto,
  CapNhatNhomHangDto,
  TaoHangHoaDto,
  CapNhatHangHoaDto,
  CapNhatDonViQuyDoiDto,
  DoiGiaDonViDto,
  XacNhanNhapExcelDto,
} from './dto/danh-muc.dto';
import { LoaiHang } from '@prisma/client';
import type { TrangThaiTonPos } from '@sieuthi/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { QuyenGuard } from '../../common/guards/quyen.guard';
import { Quyen } from '../../common/decorators/quyen.decorator';
import { GhiNhatKy } from '../../common/decorators/nhat-ky.decorator';
import { NguoiDungHienTai, ThongTinNguoiDung } from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { NhatKyInterceptor } from '../../common/interceptors/nhat-ky.interceptor';

@ApiTags('Danh mục, Hàng hóa & Ảnh sản phẩm')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, QuyenGuard)
@UseInterceptors(NhatKyInterceptor)
export class DanhMucController {
  constructor(private readonly danhMucService: DanhMucService) {}

  // 0. Upload ảnh sản phẩm / danh mục (chỉ dành cho Quản lý / Chủ cửa hàng có danh_muc.ghi)
  @Post('uploads/san-pham')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('UPLOAD_ANH_SAN_PHAM', 'HANG_HOA')
  @ApiOperation({
    summary:
      'Tải lên ảnh sản phẩm / ảnh đại diện danh mục (chỉ chấp nhận jpg, jpeg, png, webp, tối đa 5MB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 6 * 1024 * 1024 },
    }),
  )
  uploadAnhSanPham(
    @UploadedFile() file: Express.Multer.File,
    @Query('loai') loai?: string,
  ) {
    return this.danhMucService.uploadAnhSanPham(
      file,
      loai === 'danh-muc' ? 'categories' : 'products',
    );
  }

  // 1. Nhóm hàng (FR-DM-01)
  @Get('nhom-hang')
  layDanhSachNhom(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    return this.danhMucService.layDanhSachNhom(
      nguoiDung.chiNhanhId,
      chiLayDaXoa === 'true',
    );
  }

  @Post('nhom-hang')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('TAO_NHOM_HANG', 'NHOM_HANG')
  taoNhom(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoNhomHangDto,
  ) {
    return this.danhMucService.taoNhom(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('nhom-hang/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('CAP_NHAT_NHOM_HANG', 'NHOM_HANG')
  capNhatNhom(@Param('id') id: string, @Body() dto: CapNhatNhomHangDto) {
    return this.danhMucService.capNhatNhom(id, dto);
  }

  @Delete('nhom-hang/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_MEM_NHOM_HANG', 'NHOM_HANG')
  xoaMemNhom(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.xoaMemNhom(nguoiDung.chiNhanhId, id);
  }

  @Post('nhom-hang/:id/khoi-phuc')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('KHOI_PHUC_NHOM_HANG', 'NHOM_HANG')
  khoiPhucNhom(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.khoiPhucNhom(nguoiDung.chiNhanhId, id);
  }

  @Delete('nhom-hang/:id/vinh-vien')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_VINH_VIEN_NHOM_HANG', 'NHOM_HANG')
  xoaVinhVienNhom(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.xoaVinhVienNhom(nguoiDung.chiNhanhId, id);
  }

  // 2. Hàng hóa (FR-DM-02, FR-DM-05)
  @Get('hang-hoa')
  layDanhSachHang(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('nhomHangId') nhomHangId?: string,
    @Query('loaiHang') loaiHang?: LoaiHang,
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('chiLayDaXoa') chiLayDaXoa?: string,
  ) {
    return this.danhMucService.layDanhSachHang(
      nguoiDung.chiNhanhId,
      tuKhoa,
      nhomHangId,
      loaiHang,
      skip ? parseInt(skip, 10) : 0,
      take ? parseInt(take, 10) : 50,
      chiLayDaXoa === 'true',
    );
  }

  @Get('hang-hoa/quet-ma-vach/:maVach')
  @Get('hang-hoa/ma-vach/:maVach')
  quetMaVach(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('maVach') maVach: string,
  ) {
    return this.danhMucService.quetMaVach(nguoiDung.chiNhanhId, maVach);
  }

  @Get('hang-hoa/tra-cuu-goi-y/:maVach')
  @Quyen('danh_muc.ghi')
  traCuuGoiYMaVach(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('maVach') maVach: string,
  ) {
    return this.danhMucService.traCuuGoiYMaVach(nguoiDung.chiNhanhId, maVach);
  }

  @Get('hang-hoa/:id')
  layChiTietHang(@Param('id') id: string) {
    return this.danhMucService.layChiTietHang(id);
  }

  @Post('hang-hoa')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('TAO_HANG_HOA', 'HANG_HOA')
  taoHangHoa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: TaoHangHoaDto,
  ) {
    return this.danhMucService.taoHangHoa(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  @Patch('hang-hoa/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('CAP_NHAT_HANG_HOA', 'HANG_HOA')
  capNhatHangHoa(@Param('id') id: string, @Body() dto: CapNhatHangHoaDto) {
    return this.danhMucService.capNhatHangHoa(id, dto);
  }

  @Put('hang-hoa/:id/don-vi-quy-doi')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('CAP_NHAT_DON_VI_QUY_DOI', 'HANG_HOA')
  capNhatDonViQuyDoi(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: CapNhatDonViQuyDoiDto,
  ) {
    return this.danhMucService.capNhatDanhSachDonViQuyDoi(
      id,
      nguoiDung.hoTen,
      dto.danhSach || [],
    );
  }

  @Delete('hang-hoa/:id')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_MEM_HANG_HOA', 'HANG_HOA')
  xoaMemHangHoa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.xoaMemHangHoa(nguoiDung.chiNhanhId, id);
  }

  @Post('hang-hoa/:id/khoi-phuc')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('KHOI_PHUC_HANG_HOA', 'HANG_HOA')
  khoiPhucHangHoa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.khoiPhucHangHoa(nguoiDung.chiNhanhId, id);
  }

  @Delete('hang-hoa/:id/vinh-vien')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('XOA_VINH_VIEN_HANG_HOA', 'HANG_HOA')
  xoaVinhVienHangHoa(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.xoaVinhVienHangHoa(nguoiDung.chiNhanhId, id);
  }

  // 3. Đổi giá bán (FR-DM-04)
  @Post('don-vi-quy-doi/:id/doi-gia')
  @Quyen('gia.sua')
  @GhiNhatKy('DOI_GIA_DON_VI', 'DON_VI_QUY_DOI')
  doiGiaDonVi(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
    @Body() dto: DoiGiaDonViDto,
  ) {
    return this.danhMucService.doiGiaDonVi(id, nguoiDung.id, dto);
  }

  // 4. Nhập Excel 2 bước (FR-DM-08)
  @Post('danh-muc/nhap-excel/kiem-tra')
  @Quyen('danh_muc.ghi')
  @UseInterceptors(FileInterceptor('file'))
  kiemTraExcel(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongDiep: 'Vui lòng chọn file Excel (.xlsx hoặc .xls)',
      });
    }
    return this.danhMucService.kiemTraExcel(nguoiDung.chiNhanhId, file.buffer);
  }

  @Post('danh-muc/nhap-excel/xac-nhan')
  @Quyen('danh_muc.ghi')
  @GhiNhatKy('NHAP_EXCEL_DANH_MUC', 'HANG_HOA')
  xacNhanNhapExcel(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: XacNhanNhapExcelDto,
  ) {
    return this.danhMucService.xacNhanNhapExcel(
      nguoiDung.chiNhanhId,
      nguoiDung.hoTen,
      dto,
    );
  }

  // 5. Tra cứu hàng hóa & tồn kho chỉ đọc cho POS (Cho phép cả Nhân viên & Quản lý, không trả giá nhập/giá vốn)
  @Get('pos/nhom-hang')
  layDanhMucChoPosTraCuu(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.danhMucService.layDanhMucChoPosTraCuu(nguoiDung.chiNhanhId);
  }

  @Get('pos/tra-cuu-hang-hoa')
  traCuuHangHoaPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('search') search?: string,
    @Query('tuKhoa') tuKhoa?: string,
    @Query('danhMucId') danhMucId?: string,
    @Query('nhomHangId') nhomHangId?: string,
    @Query('trangThaiTon') trangThaiTon?: TrangThaiTonPos,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.danhMucService.traCuuHangHoaPos(nguoiDung.chiNhanhId, {
      search: search ?? tuKhoa,
      danhMucId: danhMucId ?? nhomHangId,
      trangThaiTon,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get('pos/tra-cuu-hang-hoa/:id')
  layChiTietTraCuuHangHoaPos(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Param('id') id: string,
  ) {
    return this.danhMucService.layChiTietTraCuuHangHoaPos(
      nguoiDung.chiNhanhId,
      id,
    );
  }
}
