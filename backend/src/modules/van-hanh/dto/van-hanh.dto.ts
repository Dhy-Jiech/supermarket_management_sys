import { IsBoolean, IsOptional, IsString, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GhiNhanSaoLuuDto {
  @ApiProperty({
    description: 'Trạng thái sao lưu thành công hay thất bại',
    example: true,
  })
  @IsBoolean()
  thanhCong: boolean;

  @ApiPropertyOptional({
    description: 'Đường dẫn tệp sao lưu ngoài máy chủ (SRS 10.4)',
    example: 'D:/SaoLuuSieuThi/sieuthi_mini_20261113_0200.dump',
  })
  @IsOptional()
  @IsString()
  duongDanTep?: string;

  @ApiPropertyOptional({
    description: 'Kích thước tệp sao lưu (bytes)',
    example: 15728640,
  })
  @IsOptional()
  @IsNumber()
  kichThuocByte?: number;

  @ApiPropertyOptional({
    description: 'Thông báo lỗi nếu sao lưu hoặc khôi phục thử thất bại',
  })
  @IsOptional()
  @IsString()
  thongBaoLoi?: string;
}

