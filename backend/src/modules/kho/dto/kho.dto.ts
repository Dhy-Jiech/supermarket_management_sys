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
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LoaiBienDongTon, LyDoChiTietHuyHang } from '@prisma/client';

export class CapNhatMucCanhBaoLoDto {
  @ApiProperty({ description: 'Số ngày cảnh báo mức 1 (sát hạn) tại lô', example: 7 })
  @IsNumber()
  @Min(0, { message: 'Mức cảnh báo 1 không được âm' })
  mucCanhBao1: number;

  @ApiProperty({ description: 'Số ngày cảnh báo mức 2 (xa hơn) tại lô', example: 30 })
  @IsNumber()
  @Min(1, { message: 'Mức cảnh báo 2 phải lớn hơn mức cảnh báo 1' })
  mucCanhBao2: number;
}

export class ThanhPhanComboCanDateDto {
  @ApiProperty({ description: 'ID hàng hóa kết hợp trong combo' })
  @IsString()
  @IsNotEmpty()
  hangHoaId: string;

  @ApiProperty({ description: 'Số lượng thành phần', example: 1 })
  @IsNumber()
  @Min(0.001)
  soLuong: number;
}

export class XuLyCanDateDto {
  @ApiPropertyOptional({ description: 'ID lô hàng (nếu truyền qua body)' })
  @IsOptional()
  @IsString()
  loHangId?: string;

  @ApiPropertyOptional({
    description: 'Phương án xử lý cận date: HA_GIA hoặc COMBO',
    default: 'HA_GIA',
  })
  @IsOptional()
  @IsString()
  phuongAn?: 'HA_GIA' | 'COMBO';

  @ApiProperty({ description: 'Giá bán xả hàng (hoặc giá combo) bằng đồng', example: 15000 })
  @IsNumber()
  @Min(0, { message: 'Giá bán xả hàng không được âm' })
  giaXaHang: number;

  @ApiPropertyOptional({
    description: 'D14: Cờ quản lý xác nhận tường minh cho phép bán dưới giá vốn',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  choPhepDuoiGiaVon?: boolean;

  @ApiPropertyOptional({ description: 'Lý do xử lý cận date' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional({ description: 'ID hàng hóa đại diện Combo (khi phuongAn = COMBO)' })
  @IsOptional()
  @IsString()
  comboHangHoaId?: string;

  @ApiPropertyOptional({
    description: 'Danh sách thành phần kết hợp thêm khi tạo COMBO cận date',
    type: [ThanhPhanComboCanDateDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ThanhPhanComboCanDateDto)
  thanhPhanCombo?: ThanhPhanComboCanDateDto[];
}

export interface NhapKhoLoInput {
  hangHoaId: string;
  maLo: string;
  soLuongNhap: number;
  hanSuDung?: Date | null;
  mucCanhBao1?: number;
  mucCanhBao2?: number;
  giaVon: bigint;
  chiTietNhanId?: string;
  chungTuLoai: string;
  chungTuId: string;
  creatorName?: string;
}

export interface TruKhoLoCuTheInput {
  loHangId: string;
  hangHoaId: string;
  soLuongTru: number;
  loaiBienDong: LoaiBienDongTon;
  chungTuLoai: string;
  chungTuId: string;
  creatorName?: string;
}

export class XuatKhoFefoInput {
  hangHoaId: string;
  soLuongCanXuat: number;
  chungTuLoai: string;
  chungTuId: string;
  creatorName?: string;
  boiCanhBan?: 'ONLINE' | 'DONG_BO_OFFLINE';
}

export class PhanBoLoKetQua {
  loHangId: string;
  maLo: string;
  soLuongXuat: number;
  giaVon: number;
  hanSuDung?: Date | null;
}

export interface DieuChinhTonLoInput {
  loHangId?: string;
  hangHoaId: string;
  chenhLech: number;
  chungTuLoai: string;
  chungTuId: string;
  creatorName?: string;
}

export class DongPhieuHuyHangDto {
  @ApiProperty({ description: 'ID lô hàng cần hủy' })
  @IsString()
  @IsNotEmpty()
  loHangId: string;

  @ApiProperty({ description: 'Số lượng cần hủy', example: 2 })
  @IsNumber()
  @Min(0.001, { message: 'Số lượng hủy phải lớn hơn 0' })
  soLuong: number;

  @ApiProperty({
    description: 'Lý do chi tiết hủy hàng (LOI hoặc HET_HAN)',
    enum: LyDoChiTietHuyHang,
    example: LyDoChiTietHuyHang.HET_HAN,
  })
  @IsEnum(LyDoChiTietHuyHang)
  lyDoChiTiet: LyDoChiTietHuyHang;
}

export class TaoPhieuHuyHangDto {
  @ApiPropertyOptional({ description: 'Lý do lập phiếu hủy hàng' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiProperty({
    description: 'Danh sách dòng lô hàng cần hủy',
    type: [DongPhieuHuyHangDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DongPhieuHuyHangDto)
  dong: DongPhieuHuyHangDto[];
}

export class DinhAnhHangLoiDto {
  @ApiProperty({ description: 'Đường dẫn ảnh hàng lỗi' })
  @IsString()
  @IsNotEmpty()
  duongDan: string;

  @ApiPropertyOptional({ description: 'Kết luận nhận diện lỗi (nếu có)' })
  @IsOptional()
  @IsString()
  ketLuan?: string;

  @ApiPropertyOptional({ description: 'Độ tin cậy nhận diện (%)' })
  @IsOptional()
  @IsNumber()
  doTinCay?: number;
}

export class GhiNhanDongSoatHanDto {
  @ApiProperty({ description: 'Số lượng thực tế đã gỡ khỏi kệ (>= 0)', example: 2 })
  @IsNumber()
  @Min(0, { message: 'Số lượng đã gỡ không được âm' })
  slDaGo: number;

  @ApiProperty({ description: 'Số lượng còn lại thực tế trên kệ (>= 0)', example: 8 })
  @IsNumber()
  @Min(0, { message: 'Số lượng còn lại thực tế không được âm' })
  slConLaiThucTe: number;

  @ApiPropertyOptional({ description: 'Ghi chú / lý do chênh lệch khi soát kệ' })
  @IsOptional()
  @IsString()
  ghiChu?: string;

  @ApiPropertyOptional({ description: 'Lý do điều chỉnh tồn (nếu lệch với sổ sách)' })
  @IsOptional()
  @IsString()
  lyDo?: string;
}

