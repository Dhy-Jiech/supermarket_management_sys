import { IsString, IsNotEmpty, MinLength, MaxLength, IsOptional, IsUUID, IsArray, IsBoolean } from 'class-validator';

export class DangNhapDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên đăng nhập không được để trống' })
  tenDangNhap: string;

  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  matKhau: string;
}

export class LamMoiTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'Refresh token không được để trống' })
  refreshToken: string;
}

export class DuyetPinDto {
  @IsString()
  @IsNotEmpty({ message: 'Mã PIN không được để trống' })
  @MinLength(4, { message: 'Mã PIN tối thiểu 4 ký tự' })
  @MaxLength(6, { message: 'Mã PIN tối đa 6 ký tự' })
  maPin: string;
}

export class DoiMatKhauDto {
  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu hiện tại không được để trống' })
  matKhauHienTai: string;

  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu mới không được để trống' })
  @MinLength(6, { message: 'Mật khẩu mới phải từ 6 ký tự trở lên' })
  matKhauMoi: string;
}

export class DoiPinDto {
  @IsString()
  @IsNotEmpty({ message: 'Mã PIN mới không được để trống' })
  @MinLength(4, { message: 'Mã PIN phải từ 4 đến 6 số' })
  @MaxLength(6, { message: 'Mã PIN phải từ 4 đến 6 số' })
  maPinMoi: string;
}

export class TaoTaiKhoanDto {
  @IsString()
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  hoTen: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên đăng nhập không được để trống' })
  tenDangNhap: string;

  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu khởi tạo không được để trống' })
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự' })
  matKhau: string;

  @IsUUID('all', { message: 'Vai trò ID không hợp lệ' })
  vaiTroId: string;

  @IsOptional()
  @IsString()
  soDienThoai?: string;

  @IsOptional()
  @IsString()
  maPin?: string;
}

export class CapNhatTaiKhoanDto {
  @IsOptional()
  @IsString()
  hoTen?: string;

  @IsOptional()
  @IsUUID('all', { message: 'Vai trò ID không hợp lệ' })
  vaiTroId?: string;

  @IsOptional()
  @IsString()
  soDienThoai?: string;
}

export class DatLaiMatKhauDto {
  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu tạm mới không được để trống' })
  @MinLength(6, { message: 'Mật khẩu tạm tối thiểu 6 ký tự' })
  matKhauMoi: string;
}

export class TaoLichLamViecDto {
  @IsUUID('all', { message: 'Tài khoản ID không hợp lệ' })
  taiKhoanId: string;

  @IsString()
  @IsNotEmpty({ message: 'Ngày làm việc không được để trống (YYYY-MM-DD)' })
  ngay: string;

  @IsString()
  @IsNotEmpty({ message: 'Giờ bắt đầu không được để trống (HH:mm)' })
  gioBatDau: string;

  @IsString()
  @IsNotEmpty({ message: 'Giờ kết thúc không được để trống (HH:mm)' })
  gioKetThuc: string;

  @IsOptional()
  @IsString()
  ghiChu?: string;
}
