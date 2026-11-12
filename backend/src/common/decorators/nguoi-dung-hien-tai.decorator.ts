import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface ThongTinNguoiDung {
  id: string;
  chiNhanhId: string;
  tenDangNhap: string;
  hoTen: string;
  vaiTroMa: string;
  danhSachQuyen: string[];
  batBuocDoiMk: boolean;
}

export const NguoiDungHienTai = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): ThongTinNguoiDung => {
    const request = ctx.switchToHttp().getRequest();
    return request.nguoiDung;
  },
);

