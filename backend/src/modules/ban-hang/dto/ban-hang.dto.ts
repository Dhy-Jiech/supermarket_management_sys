import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PhuongThucTT, HinhThucDoiTra } from '@prisma/client';

export class KhachHangHoaDonDto {
  @ApiProperty({ description: 'Số điện thoại khách hàng', example: '0901234567' })
  @IsString()
  @IsNotEmpty()
  soDienThoai!: string;

  @ApiPropertyOptional({ description: 'Họ tên khách hàng (nếu đăng ký mới)', example: 'Nguyễn Văn A' })
  @IsOptional()
  @IsString()
  hoTen?: string;
}

export class DongHoaDonDto {
  @ApiPropertyOptional({ description: 'Mã dòng tạm trên POS (để gắn giảm giá tay theo dòng)' })
  @IsOptional()
  @IsString()
  dongId?: string;

  @ApiProperty({ description: 'ID hàng hóa' })
  @IsString()
  @IsNotEmpty()
  hangHoaId!: string;

  @ApiProperty({ description: 'ID đơn vị quy đổi đang bán' })
  @IsString()
  @IsNotEmpty()
  donViId!: string;

  @ApiProperty({ description: 'Số lượng bán (hỗ trợ thập phân cho hàng cân ký)', example: 2 })
  @IsNumber()
  @Min(0.001)
  soLuong!: number;

  @ApiProperty({ description: 'Đơn giá bán lúc chốt tại POS (đồng nguyên)', example: 25000 })
  @IsInt()
  @Min(0)
  donGia!: number;

  @ApiPropertyOptional({ description: 'ID khuyến mãi áp dụng (nếu có)' })
  @IsOptional()
  @IsString()
  khuyenMaiId?: string;
}

export class GiamTayDto {
  @ApiPropertyOptional({ description: 'ID dòng hàng áp dụng (nếu bỏ trống là giảm trên toàn hóa đơn)' })
  @IsOptional()
  @IsString()
  dongId?: string;

  @ApiProperty({ enum: ['PHAN_TRAM', 'SO_TIEN'], description: 'Loại giảm giá tay' })
  @IsString()
  @IsNotEmpty()
  loai!: 'PHAN_TRAM' | 'SO_TIEN';

  @ApiProperty({ description: 'Giá trị giảm (% hoặc số tiền đồng nguyên)', example: 5 })
  @IsNumber()
  @Min(1)
  giaTri!: number;

  @ApiProperty({ description: 'Lý do giảm giá tay (bắt buộc theo FR-BH-03)' })
  @IsString()
  @IsNotEmpty()
  lyDo!: string;
}

export class ThanhToanHoaDonDto {
  @ApiProperty({ enum: PhuongThucTT, description: 'Phương thức thanh toán' })
  @IsEnum(PhuongThucTT)
  phuongThuc!: PhuongThucTT;

  @ApiProperty({ description: 'Số tiền thanh toán cho hóa đơn ở phương thức này', example: 50000 })
  @IsInt()
  @Min(0)
  soTien!: number;

  @ApiPropertyOptional({ description: 'ID bản ghi ChuyenKhoanQR (khi thanh toán CHUYEN_KHOAN)' })
  @IsOptional()
  @IsString()
  qrId?: string;

  @ApiPropertyOptional({ description: 'Số tiền mặt khách đưa (khi thanh toán TIEN_MAT)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  tienKhachDua?: number;
}

export class TaoHoaDonDto {
  @ApiProperty({ description: 'UUID của hóa đơn do máy POS sinh' })
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiProperty({ description: 'Mã máy POS', example: 'POS-01' })
  @IsString()
  @IsNotEmpty()
  maMay!: string;

  @ApiProperty({ description: 'ID ca làm việc' })
  @IsString()
  @IsNotEmpty()
  caId!: string;

  @ApiPropertyOptional({ description: 'Thời gian bán tại POS (ISO 8601)' })
  @IsOptional()
  @IsString()
  thoiGian?: string;

  @ApiPropertyOptional({ type: KhachHangHoaDonDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => KhachHangHoaDonDto)
  khachHang?: KhachHangHoaDonDto;

  @ApiProperty({ type: [DongHoaDonDto], description: 'Danh sách dòng hàng hóa' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongHoaDonDto)
  dong!: DongHoaDonDto[];

  @ApiPropertyOptional({ type: [GiamTayDto], description: 'Danh sách giảm giá tay' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GiamTayDto)
  giamTay?: GiamTayDto[];

  @ApiPropertyOptional({ description: 'ID mức voucher đổi điểm áp dụng (tối đa 1 voucher theo D16)' })
  @IsOptional()
  @IsString()
  mucVoucherId?: string;

  @ApiPropertyOptional({ description: 'ID bản ghi giữ điểm (nếu đã gọi giữ điểm trước)' })
  @IsOptional()
  @IsString()
  giuDiemId?: string;

  @ApiPropertyOptional({ description: 'ID khuyến mãi cấp hóa đơn đang áp dụng tại POS (để kiểm tra còn hiệu lực & đạt đơn tối thiểu)' })
  @IsOptional()
  @IsString()
  khuyenMaiHoaDonId?: string;

  @ApiProperty({ type: [ThanhToanHoaDonDto], description: 'Danh sách phương thức thanh toán' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ThanhToanHoaDonDto)
  thanhToan!: ThanhToanHoaDonDto[];

  @ApiPropertyOptional({
    description: 'Tổng số tiền phải trả dự kiến mà POS đã tính (dùng để kiểm tra 409 GIA_THAY_DOI khi online)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  soTienPhaiTraDuKien?: number;

  @ApiPropertyOptional({ description: 'Đánh dấu hóa đơn đồng bộ từ hàng đợi Offline' })
  @IsOptional()
  @IsBoolean()
  laDongBoOffline?: boolean;

  @ApiPropertyOptional({
    description: 'Cho phép bán dưới giá vốn khi xả hàng cận date có xác nhận của Quản lý (D14)',
  })
  @IsOptional()
  @IsBoolean()
  choPhepDuoiGiaVon?: boolean;
}

export class KiemTraTruocThanhToanDto {
  @ApiProperty({ description: 'ID ca làm việc' })
  @IsString()
  @IsNotEmpty()
  caId!: string;

  @ApiProperty({ description: 'Mã máy POS', example: 'POS-01' })
  @IsString()
  @IsNotEmpty()
  maMay!: string;

  @ApiProperty({ type: [DongHoaDonDto], description: 'Danh sách dòng hàng trong giỏ cần kiểm tra' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongHoaDonDto)
  dong!: DongHoaDonDto[];

  @ApiPropertyOptional({ description: 'ID khuyến mãi toàn hóa đơn đang chọn (nếu có)' })
  @IsOptional()
  @IsString()
  khuyenMaiHoaDonId?: string;

  @ApiPropertyOptional({ type: [GiamTayDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GiamTayDto)
  giamTay?: GiamTayDto[];

  @ApiPropertyOptional({ description: 'ID mức voucher đổi điểm đang chọn (nếu có)' })
  @IsOptional()
  @IsString()
  mucVoucherId?: string;
}

export class DongDoiTraDto {
  @ApiProperty({ description: 'ID dòng chi tiết hóa đơn gốc' })
  @IsString()
  @IsNotEmpty()
  chiTietHoaDonId!: string;

  @ApiProperty({ description: 'Số lượng đổi trả', example: 1 })
  @IsNumber()
  @Min(0.001)
  soLuong!: number;

  @ApiProperty({
    description: 'Tình trạng hàng trả lại: CON_TOT (cộng lại lô) hoặc HONG_LOI (đề xuất phiếu hủy)',
    example: 'CON_TOT',
  })
  @IsString()
  @IsNotEmpty()
  tinhTrangHang!: 'CON_TOT' | 'HONG_LOI';
}

export class TaoPhieuDoiTraDto {
  @ApiProperty({ description: 'ID hóa đơn gốc' })
  @IsString()
  @IsNotEmpty()
  hoaDonGocId!: string;

  @ApiProperty({ enum: HinhThucDoiTra, description: 'Hình thức: HOAN_TIEN hoặc DOI_HANG' })
  @IsEnum(HinhThucDoiTra)
  hinhThuc!: HinhThucDoiTra;

  @ApiProperty({ description: 'Lý do đổi trả' })
  @IsString()
  @IsNotEmpty()
  lyDo!: string;

  @ApiProperty({ type: [DongDoiTraDto], description: 'Danh sách dòng hàng trả lại' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongDoiTraDto)
  dong!: DongDoiTraDto[];
}

export class HuyHoaDonDto {
  @ApiProperty({ description: 'Lý do hủy hóa đơn (bắt buộc theo FR-DT-03)' })
  @IsString()
  @IsNotEmpty()
  lyDo!: string;
}

export class SuKienPosItemDto {
  @ApiProperty({ enum: ['XOA_MON', 'HUY_DON_LUU_TAM', 'IN_LAI'] })
  @IsString()
  @IsNotEmpty()
  loai!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  hangHoaId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  soLuong?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  thoiGian?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mayId?: string;
}

export class GhiSuKienPosDto {
  @ApiProperty({ type: [SuKienPosItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SuKienPosItemDto)
  suKien!: SuKienPosItemDto[];
}

