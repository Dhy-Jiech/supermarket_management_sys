import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  IsArray,
  ValidateNested,
  Min,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { KieuKiemKe } from '@prisma/client';

export class TaoKeHoachKiemKeDto {
  @ApiProperty({ description: 'Ngày bắt đầu kiểm kê (ISO Date)', example: '2026-11-15' })
  @IsString()
  @IsNotEmpty()
  ngayBatDau: string;

  @ApiPropertyOptional({ description: 'Ngày kết thúc dự kiến (ISO Date)', example: '2026-11-16' })
  @IsOptional()
  @IsString()
  ngayKetThuc?: string;

  @ApiPropertyOptional({
    description: 'Kiểu kiểm kê (tùy chọn giữ tương thích ngược; hệ thống mặc định chuẩn hóa 1 luồng CHI_TIET theo lô FEFO)',
    enum: KieuKiemKe,
  })
  @IsOptional()
  @IsEnum(KieuKiemKe)
  loaiKiemKe?: KieuKiemKe;

  @ApiPropertyOptional({ description: 'ID nhóm hàng phạm vi kiểm kê' })
  @IsOptional()
  @IsString()
  nhomHangId?: string;

  @ApiPropertyOptional({ description: 'Khu vực kệ hàng kiểm kê', example: 'Kệ A1 - Đồ uống' })
  @IsOptional()
  @IsString()
  khuVuc?: string;

  @ApiPropertyOptional({
    description: 'Danh sách ID tài khoản nhân viên được phân công thực hiện',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  nguoiThucHienIds?: string[];
}

export class TaoPhieuKiemKeDto {
  @ApiPropertyOptional({ description: 'ID kế hoạch kiểm kê (nếu bỏ trống sẽ tự tạo kế hoạch nhanh từ POS)' })
  @IsOptional()
  @IsString()
  keHoachId?: string;

  @ApiPropertyOptional({ description: 'ID nhóm hàng kiểm kê (khi tạo nhanh từ POS)' })
  @IsOptional()
  @IsString()
  nhomHangId?: string;

  @ApiPropertyOptional({ description: 'Khu vực kiểm kê (khi tạo nhanh từ POS)' })
  @IsOptional()
  @IsString()
  khuVuc?: string;

  @ApiPropertyOptional({
    description: 'Kiểu kiểm kê (tùy chọn giữ tương thích ngược; hệ thống luôn dùng luồng thống nhất CHI_TIET theo lô FEFO)',
    enum: KieuKiemKe,
  })
  @IsOptional()
  @IsEnum(KieuKiemKe)
  loaiKiemKe?: KieuKiemKe;
}

export class DongDemKiemKeItemDto {
  @ApiPropertyOptional({ description: 'ID dòng chi tiết kiểm kê (idempotent)' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'ID hàng hóa được đếm' })
  @IsString()
  @IsNotEmpty()
  hangHoaId: string;

  @ApiPropertyOptional({ description: 'ID lô hàng (khi kiểm kê CHI_TIET)' })
  @IsOptional()
  @IsString()
  loHangId?: string;

  @ApiProperty({ description: 'Số lượng thực tế đếm được', example: 25 })
  @IsNumber()
  @Min(0, { message: 'Số lượng thực tế đếm không được âm' })
  slThucTe: number;

  @ApiPropertyOptional({
    description: 'Thời điểm đếm thực tế tại máy quét (ISO 8601 UTC)',
    example: '2026-11-13T04:30:00.000Z',
  })
  @IsOptional()
  @IsString()
  thoiGianDem?: string;

  @ApiPropertyOptional({ description: 'Ghi chú dòng đếm' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class GhiNhanDemDongDto {
  @ApiProperty({ description: 'Số lượng thực tế đếm được tại thời điểm T', example: 3 })
  @IsNumber()
  @Min(0, { message: 'Số lượng thực tế đếm không được âm' })
  slThucTe: number;

  @ApiPropertyOptional({
    description: 'Thời điểm đếm T riêng của dòng này (ISO 8601). Mặc định server lấy thời điểm hiện tại.',
  })
  @IsOptional()
  @IsString()
  thoiDiemDem?: string;

  @ApiPropertyOptional({ description: 'Ghi chú nguyên nhân chênh lệch (nếu có)' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class GuiDuyetKiemKeDto {
  @ApiPropertyOptional({ description: 'Lý do/ghi chú tổng hợp khi gửi Quản lý duyệt chênh lệch' })
  @IsOptional()
  @IsString()
  lyDo?: string;
}

export class CapNhatDongKiemKeDto {
  @ApiPropertyOptional({
    description: 'Mảng các dòng đếm kiểm kê cuốn chiếu',
    type: [DongDemKiemKeItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongDemKiemKeItemDto)
  dong?: DongDemKiemKeItemDto[];
}

export class DongPhieuDieuChinhDto {
  @ApiProperty({ description: 'ID hàng hóa cần điều chỉnh tồn' })
  @IsString()
  @IsNotEmpty()
  hangHoaId: string;

  @ApiPropertyOptional({ description: 'ID lô hàng cần điều chỉnh (nếu có)' })
  @IsOptional()
  @IsString()
  loHangId?: string;

  @ApiPropertyOptional({
    description: 'Số lượng chênh lệch có dấu (+ tăng tồn, - giảm tồn)',
    example: -2,
  })
  @IsOptional()
  @IsNumber()
  chenhLech?: number;

  @ApiPropertyOptional({
    description: 'Số lượng thực tế kiểm đếm (dự phòng khi client gửi slThucTe)',
    example: 7,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  slThucTe?: number;

  @ApiPropertyOptional({ description: 'Ghi chú dòng điều chỉnh' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class CanBangKhoKiemKeDto {
  @ApiPropertyOptional({ description: 'Lý do điều chỉnh cân bằng kho' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional({
    description: 'Danh sách dòng kiểm đếm cập nhật trước khi cân bằng kho',
    type: [DongDemKiemKeItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongDemKiemKeItemDto)
  dong?: DongDemKiemKeItemDto[];
}

export class TaoPhieuDieuChinhDto {
  @ApiPropertyOptional({ description: 'ID phiếu kiểm kê nguồn (nếu lập từ đối soát kiểm kê)' })
  @IsOptional()
  @IsString()
  phieuKiemKeId?: string;

  @ApiPropertyOptional({ description: 'ID dòng soát hạn nguồn (nếu lập từ soát hạn kệ)' })
  @IsOptional()
  @IsString()
  dongSoatHanId?: string;

  @ApiPropertyOptional({ description: 'Lý do điều chỉnh tồn kho (Bắt buộc có nội dung - FR-KK-05)' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional({
    description: 'Danh sách dòng chênh lệch (nếu không truyền sẽ tự lấy từ các dòng chênh lệch của phieuKiemKeId)',
    type: [DongPhieuDieuChinhDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DongPhieuDieuChinhDto)
  dong?: DongPhieuDieuChinhDto[];
}

export class KhongDuyetPhieuDieuChinhDto {
  @ApiPropertyOptional({ description: 'Lý do không duyệt và yêu cầu kiểm kê lại' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional({ description: 'Lý do từ chối (alias của lyDo)' })
  @IsOptional()
  @IsString()
  lyDoTuChoi?: string;
}

