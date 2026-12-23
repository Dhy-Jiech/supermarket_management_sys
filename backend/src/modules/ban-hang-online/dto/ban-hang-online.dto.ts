import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HinhThucNhanHangOnline,
  PhuongThucThanhToanOnline,
  TrangThaiDonHangOnline,
} from '@prisma/client';

export class TruyVanSanPhamStorefrontDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nhomHangId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tuKhoa?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  chiKhuyenMai?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  chiConHang?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  giaTu?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  giaDen?: string;

  @ApiPropertyOptional({
    enum: ['BAN_CHAY', 'GIA_TANG', 'GIA_GIAM', 'MOI_NHAT', 'KHUYEN_MAI'],
  })
  @IsOptional()
  @IsString()
  sapXep?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  page?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  limit?: string;
}

export class DongGioHangOnlineDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'hangHoaId không được để trống' })
  hangHoaId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'donViId không được để trống' })
  donViId: string;

  @ApiProperty()
  @IsNumber({}, { message: 'soLuong phải là số' })
  @Min(0.001, { message: 'Số lượng phải lớn hơn 0' })
  soLuong: number;
}

export class TinhThuGioHangStorefrontDto {
  @ApiProperty({ type: [DongGioHangOnlineDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongGioHangOnlineDto)
  dong: DongGioHangOnlineDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  maKhuyenMai?: string;

  @ApiPropertyOptional({ enum: HinhThucNhanHangOnline })
  @IsOptional()
  @IsEnum(HinhThucNhanHangOnline)
  hinhThucNhan?: HinhThucNhanHangOnline;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  diaChiGiao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  viDoGiao?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  kinhDoGiao?: number;
}

export class TaoDonHangOnlineDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập họ tên người nhận' })
  @MaxLength(120)
  hoTenNguoiNhan: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại liên hệ' })
  @MaxLength(20)
  soDienThoai: string;

  @ApiProperty({ enum: HinhThucNhanHangOnline })
  @IsEnum(HinhThucNhanHangOnline, { message: 'Hình thức nhận hàng không hợp lệ' })
  hinhThucNhan: HinhThucNhanHangOnline;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  diaChiGiao?: string;

  @ApiPropertyOptional({ description: 'Vĩ độ giao hàng (GPS từ trình duyệt khách hàng)' })
  @IsOptional()
  @IsNumber({}, { message: 'viDoGiao phải là số' })
  @Min(-90, { message: 'viDoGiao phải từ -90 đến 90' })
  @Max(90, { message: 'viDoGiao phải từ -90 đến 90' })
  viDoGiao?: number;

  @ApiPropertyOptional({ description: 'Kinh độ giao hàng (GPS từ trình duyệt khách hàng)' })
  @IsOptional()
  @IsNumber({}, { message: 'kinhDoGiao phải là số' })
  @Min(-180, { message: 'kinhDoGiao phải từ -180 đến 180' })
  @Max(180, { message: 'kinhDoGiao phải từ -180 đến 180' })
  kinhDoGiao?: number;

  @ApiPropertyOptional({ description: 'Ngày muốn nhận hàng (YYYY-MM-DD theo múi giờ Việt Nam UTC+7)' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  ngayMuonNhan?: string;

  @ApiPropertyOptional({ description: 'Khung giờ mong muốn nhận hàng' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  khungGioNhan?: string;

  @ApiPropertyOptional({ description: 'Bí danh tương thích cho khungGioNhan' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  khungGioMongMuon?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  ghiChu?: string;

  @ApiProperty({ enum: PhuongThucThanhToanOnline })
  @IsEnum(PhuongThucThanhToanOnline, { message: 'Phương thức thanh toán không hợp lệ' })
  phuongThucThanhToan: PhuongThucThanhToanOnline;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  maKhuyenMai?: string;

  @ApiProperty({ type: [DongGioHangOnlineDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongGioHangOnlineDto)
  dong: DongGioHangOnlineDto[];
}

export class KhachHuyDonOnlineDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập mã đơn hàng' })
  maDon: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại đặt hàng' })
  soDienThoai: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  lyDo?: string;
}

export class CapNhatTrangThaiDonOnlineDto {
  @ApiProperty({ enum: TrangThaiDonHangOnline })
  @IsEnum(TrangThaiDonHangOnline, { message: 'Trạng thái đơn hàng không hợp lệ' })
  trangThai: TrangThaiDonHangOnline;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  lyDoHuy?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  choPhepDuoiGiaVon?: boolean;
}

export class XacNhanThanhToanTayDonOnlineDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Bắt buộc nhập lý do khi xác nhận thanh toán thủ công' })
  @MaxLength(500)
  lyDo: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  maThamChieuNganHang?: string;
}

export class TinhPhiShipOnlineDto {
  @ApiPropertyOptional({ description: 'Địa chỉ giao hàng khách nhập (dùng Nominatim khi không có tọa độ)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  diaChi?: string;

  @ApiPropertyOptional({ description: 'Vĩ độ khách hàng (lat GPS)' })
  @IsOptional()
  @IsNumber({}, { message: 'Vĩ độ phải là số' })
  @Min(-90)
  @Max(90)
  viDo?: number;

  @ApiPropertyOptional({ description: 'Kinh độ khách hàng (lng GPS)' })
  @IsOptional()
  @IsNumber({}, { message: 'Kinh độ phải là số' })
  @Min(-180)
  @Max(180)
  kinhDo?: number;

  @ApiProperty({ description: 'Tổng tiền hàng sau giảm giá (VNĐ)' })
  @IsNumber({}, { message: 'Tổng tiền hàng phải là số' })
  @Min(0, { message: 'Tổng tiền hàng không được âm' })
  tongTienHang: number;

  @ApiPropertyOptional({ enum: HinhThucNhanHangOnline })
  @IsOptional()
  @IsEnum(HinhThucNhanHangOnline)
  hinhThucNhan?: HinhThucNhanHangOnline;
}

export class DinhViNguocDto {
  @ApiProperty({ description: 'Vĩ độ (latitude)' })
  @IsNumber({}, { message: 'Vĩ độ phải là số' })
  @Min(-90)
  @Max(90)
  viDo: number;

  @ApiProperty({ description: 'Kinh độ (longitude)' })
  @IsNumber({}, { message: 'Kinh độ phải là số' })
  @Min(-180)
  @Max(180)
  kinhDo: number;
}
