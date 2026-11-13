import { IsBoolean, IsOptional, IsString, IsNumber, IsIn } from 'class-validator';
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

export class KiemThuAiDto {
  @ApiProperty({
    description: 'Nhóm hàng kiểm thử ngoại quan',
    enum: ['THUC_PHAM', 'GIA_DUNG', 'RAU_CU'],
    example: 'THUC_PHAM',
  })
  @IsIn(['THUC_PHAM', 'GIA_DUNG', 'RAU_CU'])
  nhomHang: 'THUC_PHAM' | 'GIA_DUNG' | 'RAU_CU';

  @ApiPropertyOptional({
    description: 'Chuỗi ảnh base64 chụp từ camera POS',
    example: 'data:image/jpeg;base64,...',
  })
  @IsOptional()
  @IsString()
  anhBase64?: string;

  @ApiPropertyOptional({
    description: 'Mã hàng đối soát (nếu có)',
    example: 'SUA001',
  })
  @IsOptional()
  @IsString()
  maHang?: string;

  @ApiPropertyOptional({
    description: 'Chế độ ép kết quả kiểm thử (dành cho QA/Tester)',
    enum: ['DAT', 'LOI'],
  })
  @IsOptional()
  @IsIn(['DAT', 'LOI'])
  epKetQua?: 'DAT' | 'LOI';
}


