import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CapNhatCauHinhDto {
  @IsString()
  @IsNotEmpty({ message: 'Giá trị cấu hình không được để trống' })
  giaTri: string;
}

export class DinhViDiaChiDto {
  @ApiProperty({ description: 'Địa chỉ cần chuyển đổi sang tọa độ (lat/lng)' })
  @IsString()
  @MinLength(3, { message: 'Vui lòng nhập địa chỉ tối thiểu 3 ký tự' })
  @MaxLength(500, { message: 'Địa chỉ quá dài' })
  diaChi: string;
}

export class CapNhatCauHinhVanChuyenDto {
  @ApiProperty({ description: 'Địa chỉ cửa hàng dùng tính khoảng cách giao hàng' })
  @IsString()
  @IsNotEmpty({ message: 'Địa chỉ cửa hàng không được để trống' })
  @MaxLength(500)
  diaChiCuaHang: string;

  @ApiProperty({ description: 'Vĩ độ cửa hàng (latitude)' })
  @IsNumber({}, { message: 'Vĩ độ cửa hàng phải là số' })
  @Min(-90, { message: 'Vĩ độ phải nằm trong khoảng -90 đến 90' })
  @Max(90, { message: 'Vĩ độ phải nằm trong khoảng -90 đến 90' })
  viDoCuaHang: number;

  @ApiProperty({ description: 'Kinh độ cửa hàng (longitude)' })
  @IsNumber({}, { message: 'Kinh độ cửa hàng phải là số' })
  @Min(-180, { message: 'Kinh độ phải nằm trong khoảng -180 đến 180' })
  @Max(180, { message: 'Kinh độ phải nằm trong khoảng -180 đến 180' })
  kinhDoCuaHang: number;

  @ApiProperty({ description: 'Phí giao hàng cơ bản (VNĐ nguyên)' })
  @IsInt({ message: 'Phí ship cơ bản phải là số nguyên VNĐ' })
  @Min(0, { message: 'Phí ship cơ bản không được âm' })
  phiShipCoBan: number;

  @ApiProperty({ description: 'Số km mở đầu bao gồm trong phí cơ bản' })
  @IsNumber({}, { message: 'Số km mở đầu phải là số' })
  @Min(0, { message: 'Số km mở đầu không được âm' })
  kmCoBan: number;

  @ApiProperty({ description: 'Đơn giá phụ phí cho mỗi km tiếp theo (VNĐ/km nguyên)' })
  @IsInt({ message: 'Đơn giá mỗi km phải là số nguyên VNĐ' })
  @Min(0, { message: 'Đơn giá mỗi km không được âm' })
  donGiaMoiKm: number;

  @ApiProperty({ description: 'Bán kính giao hàng tối đa (km)' })
  @IsNumber({}, { message: 'Bán kính tối đa phải là số' })
  @IsPositive({ message: 'Bán kính giao hàng tối đa phải lớn hơn 0' })
  banKinhToiDaKm: number;

  @ApiProperty({ description: 'Ngưỡng đơn hàng tối thiểu được miễn phí ship (VNĐ nguyên, 0 = tắt)' })
  @IsInt({ message: 'Ngưỡng miễn phí ship phải là số nguyên VNĐ' })
  @Min(0, { message: 'Ngưỡng miễn phí ship không được âm' })
  nguongMienPhiShip: number;
}
