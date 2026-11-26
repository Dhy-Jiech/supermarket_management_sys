import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsEnum,
  IsArray,
  ValidateNested,
  ValidateIf,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LoaiHang, KieuKiemKe } from '@prisma/client';

export class TaoNhomHangDto {
  @IsOptional()
  @IsString()
  maNhom?: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên nhóm hàng không được để trống' })
  tenNhom: string;

  @IsOptional()
  @IsString()
  moTa?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  hinhAnhMacDinh?: string | null;

  @IsOptional()
  @IsBoolean()
  batBuocLo?: boolean;

  @IsOptional()
  @IsBoolean()
  batBuocHanDung?: boolean;

  @IsOptional()
  @IsEnum(KieuKiemKe)
  kieuKiemKe?: KieuKiemKe;

  @IsOptional()
  @IsNumber()
  mucCanhBao1?: number;

  @IsOptional()
  @IsNumber()
  mucCanhBao2?: number;

  @IsOptional()
  @IsNumber()
  chuKyKiemKe?: number;
}

export class CapNhatNhomHangDto {
  @IsOptional()
  @IsString()
  tenNhom?: string;

  @IsOptional()
  @IsString()
  moTa?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  hinhAnhMacDinh?: string | null;

  @IsOptional()
  @IsBoolean()
  batBuocLo?: boolean;

  @IsOptional()
  @IsBoolean()
  batBuocHanDung?: boolean;

  @IsOptional()
  @IsEnum(KieuKiemKe)
  kieuKiemKe?: KieuKiemKe;

  @IsOptional()
  @IsNumber()
  mucCanhBao1?: number;

  @IsOptional()
  @IsNumber()
  mucCanhBao2?: number;

  @IsOptional()
  @IsString()
  trangThai?: string;
}

export class DonViQuyDoiDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  maDv?: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên đơn vị không được để trống' })
  tenDv: string;

  @IsNumber()
  @Min(0.001, { message: 'Hệ số quy đổi phải lớn hơn 0' })
  heSoQuyDoi: number;

  @IsOptional()
  @IsString()
  maVach?: string;

  @IsNumber()
  @Min(0, { message: 'Giá bán đơn vị quy đổi không được âm' })
  giaBan: number;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Giá nhập đơn vị quy đổi không được âm' })
  giaNhap?: number;
}

export class CapNhatDonViQuyDoiDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DonViQuyDoiDto)
  danhSach: DonViQuyDoiDto[];
}

export class TaoHangHoaDto {
  @IsOptional()
  @IsString()
  maHang?: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên hàng hóa không được để trống' })
  tenHang: string;

  @IsOptional()
  @IsString()
  maVach?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  hinhAnh?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Nhóm hàng ID không được để trống' })
  nhomHangId: string;

  @IsEnum(LoaiHang, { message: 'Loại hàng không hợp lệ' })
  loaiHang: LoaiHang;

  @IsString()
  @IsNotEmpty({ message: 'Đơn vị cơ sở không được để trống' })
  donViCoSo: string;

  @ValidateIf((o) => o.giaBanCoSo === undefined || o.giaBan !== undefined)
  @IsNumber({}, { message: 'Giá bán đơn vị cơ sở phải là số' })
  @Min(0, { message: 'Giá bán đơn vị cơ sở không được âm' })
  giaBan?: number; // Đơn giá niêm yết cơ sở

  @ValidateIf((o) => o.giaBan === undefined || o.giaBanCoSo !== undefined)
  @IsNumber({}, { message: 'Giá bán cơ sở phải là số' })
  @Min(0, { message: 'Giá bán cơ sở không được âm' })
  giaBanCoSo?: number; // Alias tương thích frontend Quản trị

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Giá nhập cơ sở không được âm' })
  giaNhapCoSo?: number;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Tồn tối thiểu không được âm' })
  tonToiThieu?: number;

  @IsOptional()
  @IsBoolean()
  hienThiOnline?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DonViQuyDoiDto)
  donViQuyDoiList?: DonViQuyDoiDto[];
}

export class CapNhatHangHoaDto {
  @IsOptional()
  @IsString()
  tenHang?: string;

  @IsOptional()
  @IsString()
  maVach?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  hinhAnh?: string | null;

  @IsOptional()
  @IsString()
  nhomHangId?: string;

  @IsOptional()
  @IsEnum(LoaiHang)
  loaiHang?: LoaiHang;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Đơn vị cơ sở không được để trống' })
  donViCoSo?: string;

  @IsOptional()
  @IsNumber()
  tonToiThieu?: number;

  @IsOptional()
  @IsString()
  trangThai?: string;

  @IsOptional()
  @IsBoolean()
  hienThiOnline?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DonViQuyDoiDto)
  donViQuyDoiList?: DonViQuyDoiDto[];
}

export class DoiGiaDonViDto {
  @IsNumber()
  @Min(0, { message: 'Giá bán mới không được âm' })
  giaBanMoi: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do đổi giá không được để trống' })
  lyDo: string;
}

export class XacNhanNhapExcelDto {
  @IsArray()
  @IsNotEmpty({ message: 'Danh sách dòng nhập không được rỗng' })
  danhSachDong: any[];
}
