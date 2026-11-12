import { IsString, IsNotEmpty } from 'class-validator';

export class CapNhatCauHinhDto {
  @IsString()
  @IsNotEmpty({ message: 'Giá trị cấu hình không được để trống' })
  giaTri: string;
}

