import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TrangThaiDanhGia } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class TaoDanhGiaSanPhamDto {
  @ApiProperty({ description: 'ID đơn hàng Online đã hoàn thành' })
  @IsUUID('all', { message: 'donHangOnlineId không hợp lệ' })
  donHangOnlineId: string;

  @ApiProperty({ description: 'ID sản phẩm cần đánh giá' })
  @IsUUID('all', { message: 'hangHoaId không hợp lệ' })
  hangHoaId: string;

  @ApiProperty({ description: 'Số điện thoại đặt hàng để xác thực quyền đánh giá' })
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại đặt hàng' })
  @MaxLength(25, { message: 'Số điện thoại quá dài' })
  soDienThoai: string;

  @ApiProperty({ description: 'Số sao từ 1 đến 5', minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt({ message: 'Số sao phải là số nguyên từ 1 đến 5' })
  @Min(1, { message: 'Số sao tối thiểu là 1' })
  @Max(5, { message: 'Số sao tối đa là 5' })
  soSao: number;

  @ApiPropertyOptional({
    description: 'Nội dung nhận xét (tùy chọn; nếu nhập cần từ 5 đến 1.000 ký tự)',
  })
  @IsOptional()
  @IsString({ message: 'Nội dung nhận xét phải là chuỗi' })
  @MaxLength(1000, { message: 'Nội dung nhận xét tối đa 1.000 ký tự' })
  noiDung?: string;
}

export class TruyVanDanhGiaSanPhamDto {
  @ApiPropertyOptional({ description: 'Lọc theo số sao (1-5)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  soSao?: number;

  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: 'Số bản ghi mỗi trang', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class CapNhatTrangThaiDanhGiaDto {
  @ApiProperty({ enum: TrangThaiDanhGia })
  @IsEnum(TrangThaiDanhGia, { message: 'Trạng thái đánh giá phải là HIEN_THI hoặc DA_AN' })
  trangThai: TrangThaiDanhGia;
}

export class PhanHoiDanhGiaDto {
  @ApiProperty({ description: 'Nội dung phản hồi của cửa hàng KeyMart' })
  @IsString({ message: 'Nội dung phản hồi phải là chuỗi' })
  @IsNotEmpty({ message: 'Vui lòng nhập nội dung phản hồi' })
  @MinLength(2, { message: 'Nội dung phản hồi tối thiểu 2 ký tự' })
  @MaxLength(1000, { message: 'Nội dung phản hồi tối đa 1.000 ký tự' })
  phanHoiCuaHang: string;
}

