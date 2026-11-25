import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsObject, IsOptional, IsString, Min } from 'class-validator';

export class TaoQrDto {
  @ApiProperty({ description: 'Số tiền cần thanh toán (đồng nguyên)', example: 150000 })
  @IsInt()
  @Min(1000)
  soTien!: number;

  @ApiProperty({ description: 'Mã máy POS tạo yêu cầu', example: 'POS-01' })
  @IsString()
  @IsNotEmpty()
  mayId!: string;

  @ApiPropertyOptional({ description: 'Tham chiếu hóa đơn (tùy chọn)', example: 'HD-POS01-001' })
  @IsOptional()
  @IsString()
  thamChieuHoaDon?: string;

  @ApiPropertyOptional({
    description:
      'Dữ liệu hóa đơn POS để backend tự động chốt & lưu HoaDon ngay khi Webhook SePay xác nhận tiền vào',
  })
  @IsOptional()
  @IsObject()
  hoaDon?: Record<string, unknown>;
}

export class XacNhanTayQrDto {
  @ApiProperty({ description: 'Lý do xác nhận tay (bắt buộc theo FR-TT-04)', example: 'Khách đã chuyển khoản nhưng mất mạng chưa nhận được webhook' })
  @IsString()
  @IsNotEmpty({ message: 'Bắt buộc nhập lý do khi xác nhận QR thủ công' })
  lyDo!: string;
}

