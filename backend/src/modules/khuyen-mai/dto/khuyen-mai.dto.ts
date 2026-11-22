import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsEnum,
  IsArray,
  ValidateNested,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  DonViGiamGia,
  LoaiDieuKienKhuyenMai,
  LoaiKhuyenMai,
} from '@prisma/client';

export class TaoKhuyenMaiDto {
  @IsString()
  @IsNotEmpty({ message: 'Mã khuyến mãi không được để trống' })
  maKm: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên chương trình không được để trống' })
  tenKm: string;

  @IsEnum(LoaiKhuyenMai, { message: 'Loại khuyến mãi không hợp lệ' })
  loai: LoaiKhuyenMai;

  @IsOptional()
  @IsEnum(DonViGiamGia, { message: 'Đơn vị giảm giá phải là PHAN_TRAM hoặc SO_TIEN' })
  donViGiam?: DonViGiamGia;

  @IsNumber()
  @Min(0, { message: 'Mức giảm không được âm' })
  mucGiam: number;

  @IsOptional()
  @IsNumber()
  mucGiamToiDa?: number;

  @IsOptional()
  @IsEnum(LoaiDieuKienKhuyenMai, {
    message: 'Loại điều kiện phải là TAT_CA hoặc DON_TOI_THIEU',
  })
  loaiDieuKien?: LoaiDieuKienKhuyenMai;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Giá trị đơn tối thiểu không được âm' })
  giaTriDonToiThieu?: number;

  @IsOptional()
  @IsString()
  nhomHangId?: string;

  @IsOptional()
  @IsString()
  hangHoaId?: string;

  @IsOptional()
  @IsString()
  loHangId?: string;

  @IsOptional()
  @IsBoolean()
  apDungTheoLo?: boolean;

  @IsString()
  @IsNotEmpty({ message: 'Thời gian bắt đầu không được để trống' })
  ngayBd: string;

  @IsString()
  @IsNotEmpty({ message: 'Thời gian kết thúc không được để trống' })
  ngayKt: string;
}

export class CapNhatKhuyenMaiDto {
  @IsOptional()
  @IsString()
  tenKm?: string;

  @IsOptional()
  @IsEnum(LoaiKhuyenMai)
  loai?: LoaiKhuyenMai;

  @IsOptional()
  @IsEnum(DonViGiamGia)
  donViGiam?: DonViGiamGia;

  @IsOptional()
  @IsNumber()
  mucGiam?: number;

  @IsOptional()
  @IsNumber()
  mucGiamToiDa?: number;

  @IsOptional()
  @IsEnum(LoaiDieuKienKhuyenMai)
  loaiDieuKien?: LoaiDieuKienKhuyenMai;

  @IsOptional()
  @IsNumber()
  @Min(0)
  giaTriDonToiThieu?: number;

  @IsOptional()
  @IsString()
  nhomHangId?: string | null;

  @IsOptional()
  @IsString()
  hangHoaId?: string | null;

  @IsOptional()
  @IsString()
  loHangId?: string | null;

  @IsOptional()
  @IsBoolean()
  apDungTheoLo?: boolean;

  @IsOptional()
  @IsString()
  ngayBd?: string;

  @IsOptional()
  @IsString()
  ngayKt?: string;

  @IsOptional()
  @IsString()
  trangThai?: string;
}

export class ChiTietComboDto {
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa con ID không được để trống' })
  hangHoaId: string;

  @IsNumber()
  @Min(0.001, { message: 'Số lượng phải lớn hơn 0' })
  soLuong: number;
}

export class TaoComboDto {
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa ID đại diện combo không được để trống' })
  hangHoaId: string;

  @IsNumber()
  @Min(0, { message: 'Giá bán combo không được âm' })
  giaCombo: number;

  @IsString()
  @IsNotEmpty({ message: 'Ngày bắt đầu combo không được để trống' })
  ngayBatDau: string;

  @IsOptional()
  @IsString()
  ngayKetThuc?: string;

  @IsArray()
  @IsNotEmpty({ message: 'Danh sách chi tiết combo không được rỗng' })
  @ValidateNested({ each: true })
  @Type(() => ChiTietComboDto)
  chiTietList: ChiTietComboDto[];
}
