import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TrangThaiXuLyChenhLech } from '@prisma/client';

export function IsTienDem(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isTienDem',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, _args: ValidationArguments) {
          if (typeof value === 'number') {
            return Number.isInteger(value) && value >= 0;
          }
          if (typeof value === 'object' && value !== null) {
            const tm = value.tienMat;
            const ck = value.chuyenKhoan;
            const hopLeTm = typeof tm === 'number' && Number.isInteger(tm) && tm >= 0;
            const hopLeCk =
              ck === undefined ||
              (typeof ck === 'number' && Number.isInteger(ck) && ck >= 0);
            return hopLeTm && hopLeCk;
          }
          return false;
        },
        defaultMessage(_args: ValidationArguments) {
          return 'tienDem phải là số nguyên không âm hoặc object { tienMat, chuyenKhoan }';
        },
      },
    });
  };
}

export class MoCaDto {
  @ApiProperty({ description: 'Quỹ tiền mặt đầu ca (đồng nguyên)', example: 1000000 })
  @IsInt()
  @Min(0)
  quyDauCa!: number;

  @ApiProperty({ description: 'Mã máy POS mở ca', example: 'POS-01' })
  @IsString()
  @IsNotEmpty()
  mayId!: string;

  @ApiPropertyOptional({
    description:
      'Mốc thời gian kết ca chuẩn dự kiến (ISO 8601). Nếu bỏ trống, hệ thống tự lấy theo Lịch làm việc hôm nay (nếu có).',
  })
  @IsOptional()
  @IsString()
  mocKetCa?: string;
}

export class KetCaDto {
  @ApiProperty({
    description:
      'Tiền mặt thực tế nhân viên đếm được khi kết ca (Blind Close) hoặc object { tienMat, chuyenKhoan }',
    example: 2500000,
  })
  @IsTienDem()
  tienDem!: number | { tienMat: number; chuyenKhoan?: number };

  @ApiPropertyOptional({
    description: 'Tổng tiền chuyển khoản thực tế đối chiếu (mặc định bằng hệ thống nếu không truyền)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  tienChuyenKhoanThucTe?: number;

  @ApiPropertyOptional({
    description: 'Lý do giải trình chênh lệch khi kết ca (bắt buộc nếu có chênh lệch)',
  })
  @IsOptional()
  @IsString()
  lyDoChenhLech?: string;

  @ApiPropertyOptional({
    description:
      'Mốc kết ca chuẩn (ISO 8601) dùng làm ranh giới xác định hóa đơn thuộc ca [thoiGianMo, mocKetCa]. Không phụ thuộc thời điểm bấm nút Kết ca.',
  })
  @IsOptional()
  @IsString()
  mocKetCa?: string;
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

export class XuLyChenhLechCaDto {
  @ApiProperty({
    enum: TrangThaiXuLyChenhLech,
    description: 'Trạng thái xử lý chênh lệch của Quản lý (CHUA_XU_LY | DA_TIM_DU | DA_XAC_NHAN_CHENH_LECH)',
  })
  @IsEnum(TrangThaiXuLyChenhLech)
  trangThaiXuLyChenhLech!: TrangThaiXuLyChenhLech;

  @ApiPropertyOptional({
    description: 'Ghi chú / kết quả xử lý chênh lệch của Quản lý (VD: Đã tìm đủ tiền trong két phụ)',
  })
  @IsOptional()
  @IsString()
  ghiChuXuLyChenhLech?: string;
}

