import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsBoolean,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TaoKhachHangDto {
  @ApiProperty({
    description: 'Số điện thoại khách hàng (bắt buộc, tự chuẩn hóa +84 về 0)',
    example: '0901234567',
  })
  @IsString()
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  soDienThoai: string;

  @ApiPropertyOptional({ description: 'Họ tên khách hàng', example: 'Nguyễn Văn A' })
  @IsOptional()
  @IsString()
  hoTen?: string;

  @ApiPropertyOptional({ description: 'Ngày sinh (YYYY-MM-DD)', example: '1990-05-15' })
  @IsOptional()
  @IsString()
  ngaySinh?: string;

  @ApiPropertyOptional({
    description: 'Cờ xác nhận khách đồng ý lưu thông tin cá nhân (FR-KH-01)',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  dongY?: boolean;
}

export class CapNhatKhachHangDto {
  @ApiPropertyOptional({ description: 'Số điện thoại mới' })
  @IsOptional()
  @IsString()
  soDienThoai?: string;

  @ApiPropertyOptional({ description: 'Họ tên khách hàng mới' })
  @IsOptional()
  @IsString()
  hoTen?: string;

  @ApiPropertyOptional({ description: 'Ngày sinh (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  ngaySinh?: string;
}

export class TaoMucVoucherDto {
  @ApiPropertyOptional({ description: 'Mã mức voucher duy nhất (tự sinh nếu bỏ trống)', example: 'VC-0001' })
  @IsOptional()
  @IsString()
  maMuc?: string;

  @ApiProperty({ description: 'Số điểm cần để đổi', example: 1000 })
  @IsNumber()
  @Min(1)
  soDiemCan: number;

  @ApiProperty({ description: 'Số tiền giảm tương ứng (đồng)', example: 100000 })
  @IsNumber()
  @Min(1000)
  soTienGiam: number;

  @ApiPropertyOptional({ description: 'Trạng thái kích hoạt', default: true })
  @IsOptional()
  @IsBoolean()
  kichHoat?: boolean;
}

export class CapNhatMucVoucherDto {
  @ApiPropertyOptional({ description: 'Số điểm cần để đổi' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  soDiemCan?: number;

  @ApiPropertyOptional({ description: 'Số tiền giảm tương ứng (đồng)' })
  @IsOptional()
  @IsNumber()
  @Min(1000)
  soTienGiam?: number;

  @ApiPropertyOptional({ description: 'Trạng thái kích hoạt (false để tắt, không xóa)' })
  @IsOptional()
  @IsBoolean()
  kichHoat?: boolean;
}

export class GiuDiemVoucherDto {
  @ApiProperty({ description: 'ID mức voucher khách chọn đổi' })
  @IsString()
  @IsNotEmpty()
  mucVoucherId: string;

  @ApiProperty({ description: 'ID hóa đơn đang lập trên POS (UUID)' })
  @IsString()
  @IsNotEmpty()
  hoaDonId: string;
}

export class DieuChinhDiemDto {
  @ApiProperty({
    description: 'Số điểm điều chỉnh có dấu (+ cộng thêm, - trừ bớt)',
    example: 50,
  })
  @IsNumber()
  soDiem: number;

  @ApiPropertyOptional({ description: 'Lý do điều chỉnh điểm (bắt buộc)' })
  @IsOptional()
  @IsString()
  lyDo?: string;
}

