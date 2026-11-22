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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { KenhGuiDon, LyDoTraHang } from '@prisma/client';

export class TaoNhaCungCapDto {
  @ApiProperty({ description: 'Mã nhà cung cấp duy nhất', example: 'NCC001' })
  @IsString()
  @IsNotEmpty({ message: 'Mã nhà cung cấp không được để trống' })
  maNcc: string;

  @ApiProperty({ description: 'Tên nhà cung cấp', example: 'Công ty CP Thực phẩm Bình An' })
  @IsString()
  @IsNotEmpty({ message: 'Tên nhà cung cấp không được để trống' })
  tenNcc: string;

  @ApiPropertyOptional({ description: 'Số điện thoại liên hệ' })
  @IsOptional()
  @IsString()
  soDienThoai?: string;

  @ApiPropertyOptional({ description: 'Địa chỉ nhà cung cấp' })
  @IsOptional()
  @IsString()
  diaChi?: string;

  @ApiPropertyOptional({ description: 'Điều khoản thanh toán (VD: Công nợ 30 ngày)' })
  @IsOptional()
  @IsString()
  dieuKhoanTt?: string;
}

export class CapNhatNhaCungCapDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tenNcc?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  soDienThoai?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  diaChi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dieuKhoanTt?: string;
}

export class ChiTietHangHoaNccDto {
  @ApiProperty({ description: 'ID hàng hóa nhà cung cấp cung ứng' })
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa ID không được để trống' })
  hangHoaId: string;
}

export class GanHangHoaNccDto {
  @ApiPropertyOptional({
    description: 'Danh sách ID hàng hóa mà nhà cung cấp cung cấp (FR-MH-01)',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  hangHoaIds?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách mặt hàng liên kết với nhà cung cấp (không lưu giá cố định)',
    type: [ChiTietHangHoaNccDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietHangHoaNccDto)
  danhSach?: ChiTietHangHoaNccDto[];
}

export class ChiTietDonDatDto {
  @ApiProperty({ description: 'ID hàng hóa cần đặt' })
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa ID không được để trống' })
  hangHoaId: string;

  @ApiPropertyOptional({ description: 'ID đơn vị quy đổi (nếu đặt theo đơn vị quy đổi như Cọc/Thùng; bỏ trống = đơn vị cơ sở)' })
  @IsOptional()
  @IsString()
  donViId?: string;

  @ApiProperty({ description: 'Số lượng đặt mua', example: 20 })
  @IsNumber()
  @Min(0.001, { message: 'Số lượng đặt phải lớn hơn 0' })
  slDat: number;

  @ApiPropertyOptional({ description: 'Đơn giá dự kiến (đồng) — nếu bỏ trống sẽ tự lấy giá NCC', example: 8000 })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Đơn giá dự kiến không được âm' })
  donGiaDuKien?: number;

  @ApiPropertyOptional({ description: 'Số lượng hệ thống đề xuất (D10)' })
  @IsOptional()
  @IsNumber()
  slDeXuat?: number;

  @ApiPropertyOptional({
    description: 'Cờ xác nhận đã xem xét số lượng đặt (UR-MH-02)',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  daXemXet?: boolean;
}

export class TaoDonDatHangDto {
  @ApiProperty({ description: 'ID nhà cung cấp' })
  @IsString()
  @IsNotEmpty({ message: 'Nhà cung cấp ID không được để trống' })
  nccId: string;

  @ApiProperty({ type: [ChiTietDonDatDto] })
  @IsArray()
  @IsNotEmpty({ message: 'Chi tiết đơn đặt không được để trống' })
  @ValidateNested({ each: true })
  @Type(() => ChiTietDonDatDto)
  chiTietList: ChiTietDonDatDto[];

  @ApiPropertyOptional({ description: 'Ghi chú đơn đặt hàng' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class CapNhatDonDatHangDto {
  @ApiPropertyOptional({ type: [ChiTietDonDatDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietDonDatDto)
  chiTietList?: ChiTietDonDatDto[];

  @ApiPropertyOptional({ description: 'Đánh dấu toàn bộ dòng đã được quản lý xem xét' })
  @IsOptional()
  @IsBoolean()
  daXemXetTatCa?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class GuiDonDatHangDto {
  @ApiProperty({ enum: KenhGuiDon, description: 'Kênh gửi đơn: ZALO hoặc PDF (D12)' })
  @IsEnum(KenhGuiDon, { message: 'Kênh gửi đơn không hợp lệ (ZALO hoặc PDF)' })
  kenhGui: KenhGuiDon;

  @ApiPropertyOptional({
    description: 'Xác nhận đã xem xét số lượng khi gửi đơn',
  })
  @IsOptional()
  @IsBoolean()
  xacNhanDaXemXet?: boolean;
}

export class YeuCauBoSungDonDto {
  @ApiProperty({
    description: 'Nội dung yêu cầu NCC giao bổ sung khi thiếu/lỗi (FR-MH-07)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Ghi chú yêu cầu bổ sung không được để trống' })
  ghiChu: string;
}

export class ChiTietNhanHangDto {
  @ApiProperty({ description: 'ID hàng hóa nhận' })
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa ID không được để trống' })
  hangHoaId: string;

  @ApiPropertyOptional({ description: 'Số lượng đặt (nếu nhập đối chiếu)' })
  @IsOptional()
  @IsNumber()
  slDat?: number;

  @ApiPropertyOptional({ description: 'ID đơn vị quy đổi (nếu nhận theo đơn vị quy đổi như Cọc/Thùng; bỏ trống = đơn vị cơ sở)' })
  @IsOptional()
  @IsString()
  donViId?: string;

  @ApiProperty({ description: 'Số lượng thực nhận', example: 20 })
  @IsNumber()
  @Min(0, { message: 'Số lượng thực nhận không được âm' })
  slThucNhan: number;

  @ApiPropertyOptional({ description: 'Số lượng giao thiếu' })
  @IsOptional()
  @IsNumber()
  slThieu?: number;

  @ApiPropertyOptional({ description: 'Số lượng hàng hỏng/lỗi' })
  @IsOptional()
  @IsNumber()
  slLoi?: number;

  @ApiPropertyOptional({
    description: 'Phân loại lỗi để xét ưu tiên trạng thái đơn D13: HONG hoặc LOI',
    example: 'LOI',
  })
  @IsOptional()
  @IsString()
  loaiLoi?: 'HONG' | 'LOI';

  @ApiPropertyOptional({ description: 'Hạn sử dụng của lô (YYYY-MM-DD) - gắn tại lô theo D11' })
  @IsOptional()
  @IsString()
  hanSuDung?: string;

  @ApiPropertyOptional({
    description: 'D11: Mức cảnh báo cận date 1 (ngày) gắn riêng cho lô này (mặc định 7)',
    example: 7,
  })
  @IsOptional()
  @IsNumber()
  mucCanhBao1?: number;

  @ApiPropertyOptional({
    description: 'D11: Mức cảnh báo cận date 2 (ngày) gắn riêng cho lô này (mặc định 30)',
    example: 30,
  })
  @IsOptional()
  @IsNumber()
  mucCanhBao2?: number;

  @ApiPropertyOptional({ description: 'Giá nhập đơn vị cơ sở (đồng) — nếu bỏ trống sẽ tự lấy từ đơn đặt hoặc giá NCC', example: 8000 })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Giá nhập không được âm' })
  giaNhap?: number;

  @ApiPropertyOptional({ description: 'Mã lô nhà sản xuất/nhập kho' })
  @IsOptional()
  @IsString()
  maLo?: string;

  @ApiPropertyOptional({ description: 'Alias của maLo theo SRS 6.3' })
  @IsOptional()
  @IsString()
  soLo?: string;
}

export class TaoPhieuNhanHangDto {
  @ApiPropertyOptional({ description: 'ID đơn đặt hàng liên kết (nếu có)' })
  @IsOptional()
  @IsString()
  donDatHangId?: string;

  @ApiProperty({ description: 'ID nhà cung cấp' })
  @IsString()
  @IsNotEmpty({ message: 'Nhà cung cấp ID không được để trống' })
  nccId: string;

  @ApiPropertyOptional({ type: [ChiTietNhanHangDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietNhanHangDto)
  chiTietList?: ChiTietNhanHangDto[];

  @ApiPropertyOptional({
    description: 'Alias của chiTietList theo SRS 6.3',
    type: [ChiTietNhanHangDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietNhanHangDto)
  dong?: ChiTietNhanHangDto[];
}

export class ChiTietTraHangDto {
  @ApiPropertyOptional({
    description:
      'ID lô hàng cần trừ tồn (bỏ trống nếu trả hàng lỗi/sai hàng chưa nhập vào tồn kho)',
  })
  @IsOptional()
  @IsString()
  loHangId?: string;

  @ApiProperty({ description: 'ID hàng hóa trả lại NCC' })
  @IsString()
  @IsNotEmpty({ message: 'Hàng hóa ID không được để trống' })
  hangHoaId: string;

  @ApiProperty({ description: 'Số lượng trả', example: 2 })
  @IsNumber()
  @Min(0.001, { message: 'Số lượng trả phải lớn hơn 0' })
  soLuong: number;

  @ApiPropertyOptional({
    enum: LyDoTraHang,
    description: 'Lý do trả: THIEU, LOI, SAI_HANG',
  })
  @IsOptional()
  @IsEnum(LyDoTraHang)
  lyDo?: LyDoTraHang;

  @ApiPropertyOptional({
    enum: LyDoTraHang,
    description: 'Alias của lyDo theo SRS 6.3',
  })
  @IsOptional()
  @IsEnum(LyDoTraHang)
  lyDoTra?: LyDoTraHang;

  @ApiPropertyOptional({ description: 'Đơn giá hoàn/ghi giảm công nợ' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  donGia?: number;
}

export class TaoPhieuTraHangDto {
  @ApiProperty({ description: 'ID phiếu nhận hàng gốc' })
  @IsString()
  @IsNotEmpty({ message: 'Phiếu nhận hàng ID không được để trống' })
  phieuNhanId: string;

  @ApiPropertyOptional({ description: 'Lý do lập phiếu trả hàng' })
  @IsOptional()
  @IsString()
  lyDo?: string;

  @ApiPropertyOptional({
    description:
      'Nếu false thì lưu ở trạng thái CHO_DUYET chờ gọi /phieu-tra-hang/:id/xac-nhan; mặc định true thực hiện luôn',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  xacNhanNgay?: boolean;

  @ApiPropertyOptional({ type: [ChiTietTraHangDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietTraHangDto)
  chiTietList?: ChiTietTraHangDto[];

  @ApiPropertyOptional({
    description: 'Alias của chiTietList theo SRS 6.3',
    type: [ChiTietTraHangDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietTraHangDto)
  dong?: ChiTietTraHangDto[];
}

export class GhiGiamCongNoDto {
  @ApiProperty({ description: 'ID nhà cung cấp' })
  @IsString()
  @IsNotEmpty({ message: 'Nhà cung cấp ID không được để trống' })
  nccId: string;

  @ApiProperty({ description: 'Số tiền thanh toán/ghi giảm (đồng)', example: 500000 })
  @IsNumber()
  @Min(1, { message: 'Số tiền thanh toán phải lớn hơn 0' })
  soTien: number;

  @ApiPropertyOptional({ description: 'Ghi chú thanh toán' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class ChiTietChotDoiSoatDto {
  @ApiPropertyOptional({ description: 'ID dòng chi tiết phiếu nhận' })
  @IsOptional()
  @IsString()
  chiTietId?: string;

  @ApiProperty({ description: 'ID hàng hóa' })
  @IsString()
  @IsNotEmpty()
  hangHoaId: string;

  @ApiProperty({ description: 'Tổng số lượng giao tới thực tế (trước khi trừ lỗi) hoặc SL đạt chuẩn nếu truyền kèm slThieu' })
  @IsNumber()
  @Min(0)
  slThucNhan: number;

  @ApiPropertyOptional({ description: 'Số lượng hàng lỗi trả lại trực tiếp tại chỗ cho NCC' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  slLoi?: number;

  @ApiPropertyOptional({ description: 'Loại lỗi: HONG hoặc LOI' })
  @IsOptional()
  @IsString()
  loaiLoi?: 'HONG' | 'LOI';

  @ApiPropertyOptional({ description: 'Đơn giá nhập NCC (đồng)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  giaNhap?: number;

  @ApiPropertyOptional({ description: 'Mã lô cập nhật (nếu sửa)' })
  @IsOptional()
  @IsString()
  maLo?: string;

  @ApiPropertyOptional({ description: 'Hạn sử dụng cập nhật YYYY-MM-DD (nếu sửa)' })
  @IsOptional()
  @IsString()
  hanSuDung?: string;
}

export class ChotDoiSoatPhieuNhanDto {
  @ApiPropertyOptional({
    description: 'Danh sách dòng chỉnh sửa trước khi chốt đối soát (nếu không truyền thì chốt nguyên trạng)',
    type: [ChiTietChotDoiSoatDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietChotDoiSoatDto)
  chiTietList?: ChiTietChotDoiSoatDto[];

  @ApiPropertyOptional({
    description: 'Alias của chiTietList',
    type: [ChiTietChotDoiSoatDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChiTietChotDoiSoatDto)
  dong?: ChiTietChotDoiSoatDto[];
}

export class DongNhapGiaPhieuNhanDto {
  @ApiProperty({ description: 'ID dòng chi tiết phiếu nhận (chi_tiet_phieu_nhan.id)' })
  @IsString()
  @IsNotEmpty({ message: 'chiTietId không được để trống' })
  chiTietId: string;

  @ApiPropertyOptional({
    description: 'ID đơn vị quy đổi dùng để báo giá (bỏ trống = đơn vị cơ sở)',
  })
  @IsOptional()
  @IsString()
  donViId?: string;

  @ApiPropertyOptional({
    description: 'Đơn giá NCC báo theo ĐVT đã chọn (đồng >= 0)',
    example: 15000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Đơn giá nhập không được âm' })
  donGia?: number;

  @ApiPropertyOptional({
    description: 'Thành tiền dòng NCC báo (đồng >= 0) — tự chia ngược ra đơn giá cơ sở',
    example: 150000,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Thành tiền dòng không được âm' })
  thanhTien?: number;
}

export class NhapGiaPhieuNhanDto {
  @ApiProperty({
    description: 'Danh sách giá nhập NCC báo cho các dòng hàng đạt chuẩn',
    type: [DongNhapGiaPhieuNhanDto],
  })
  @IsArray()
  @IsNotEmpty({ message: 'Danh sách dòng nhập giá không được rỗng' })
  @ValidateNested({ each: true })
  @Type(() => DongNhapGiaPhieuNhanDto)
  chiTietList: DongNhapGiaPhieuNhanDto[];

  @ApiPropertyOptional({
    description: 'Cho phép Quản lý cập nhật lại giá khi phiếu đã ở trạng thái HOAN_TAT',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  choPhepCapNhatLai?: boolean;

  @ApiPropertyOptional({ description: 'Ghi chú khi nhập/sửa giá NCC' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}
