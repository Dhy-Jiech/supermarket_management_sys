import {
  IsBoolean,
  IsOptional,
  IsString,
  IsNumber,
  IsIn,
  IsArray,
  ArrayMinSize,
  IsNotEmpty,
} from 'class-validator';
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

  @ApiPropertyOptional({
    description: 'Ngưỡng PatchCore tùy chỉnh (nếu để trống dùng ngưỡng tự động)',
    example: 0.55,
  })
  @IsOptional()
  @IsNumber()
  nguongTuyChinh?: number;

  @ApiPropertyOptional({
    description: 'Có trả kèm ảnh khoanh vùng lỗi từ AI server hay không',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  kemAnhKhoanhVung?: boolean;

  @ApiPropertyOptional({
    description: 'Có trả kèm ảnh heatmap PatchCore hay không',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  kemBanDoNhiet?: boolean;
}

export class PhanHoiAiDto {
  @ApiProperty({
    description: 'Chế độ phản hồi Active Learning gửi tới AI Camera server',
    enum: ['reward_correct', 'penalize_false_positive', 'penalize_missed_defect'],
    example: 'reward_correct',
  })
  @IsIn(['reward_correct', 'penalize_false_positive', 'penalize_missed_defect'])
  cheDo: 'reward_correct' | 'penalize_false_positive' | 'penalize_missed_defect';

  @ApiPropertyOptional({
    description: 'Mã lớp lỗi bỏ sót (0: Mất nắp, 1: Móp méo, 2: Rách nhãn)',
    example: 1,
  })
  @IsOptional()
  @IsNumber()
  maLopLoi?: number;
}

export class DangKySanPhamAiDto {
  @ApiProperty({
    description: 'Tên hoặc mã sản phẩm dùng để AI định danh & phát hiện lỗi',
    example: 'tra_xanh_c2_dao',
  })
  @IsString()
  @IsNotEmpty({ message: 'Tên sản phẩm không được để trống' })
  tenSanPham: string;

  @ApiProperty({
    description: 'Danh sách ảnh mẫu dạng base64 (khuyến nghị 3-8 góc chụp)',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất 1 ảnh mẫu để huấn luyện AI' })
  @IsString({ each: true })
  anhBase64List: string[];

  @ApiPropertyOptional({
    description: 'Bắt buộc YOLO phát hiện được vật thể trong ảnh mẫu',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  yeuCauPhatHienVatThe?: boolean;
}


