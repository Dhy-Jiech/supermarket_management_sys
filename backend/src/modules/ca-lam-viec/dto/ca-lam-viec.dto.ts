import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class MoCaDto {
  @ApiProperty({ description: 'Quỹ tiền mặt đầu ca (đồng nguyên)', example: 1000000 })
  @IsInt()
  @Min(0)
  quyDauCa!: number;

  @ApiProperty({ description: 'Mã máy POS mở ca', example: 'POS-01' })
  @IsString()
  @IsNotEmpty()
  mayId!: string;
}

export class KetCaDto {
  @ApiProperty({
    description: 'Tiền mặt thực tế nhân viên đếm được khi kết ca (Blind Close)',
    example: 2500000,
  })
  @IsInt()
  @Min(0)
  tienDem!: number;

  @ApiPropertyOptional({
    description: 'Tổng tiền chuyển khoản thực tế đối chiếu (mặc định bằng hệ thống nếu không truyền)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  tienChuyenKhoanThucTe?: number;
}

export class DongGiaiTrinhDto {
  @ApiProperty({ description: 'ID dòng đối soát' })
  @IsString()
  @IsNotEmpty()
  dongDoiSoatId!: string;

  @ApiProperty({ description: 'Lý do giải trình chênh lệch' })
  @IsString()
  @IsNotEmpty()
  lyDo!: string;
}

export class GiaiTrinhCaDto {
  @ApiProperty({ type: [DongGiaiTrinhDto], description: 'Danh sách giải trình cho các dòng có chênh lệch' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongGiaiTrinhDto)
  dong!: DongGiaiTrinhDto[];
}

export class XacNhanChenhLechDto {
  @ApiPropertyOptional({
    description: 'ID dòng đối soát cần xác nhận (nếu bỏ trống sẽ xác nhận toàn bộ các dòng của ca)',
  })
  @IsOptional()
  @IsString()
  dongId?: string;

  @ApiPropertyOptional({ description: 'Ghi chú biên bản kết ca của quản lý' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

