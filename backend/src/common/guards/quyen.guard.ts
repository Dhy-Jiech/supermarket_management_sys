import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { QUYEN_KEY } from '../decorators/quyen.decorator';
import { ThongTinNguoiDung } from '../decorators/nguoi-dung-hien-tai.decorator';

@Injectable()
export class QuyenGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const quyenYeuCau = this.reflector.getAllAndOverride<string[]>(QUYEN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!quyenYeuCau || quyenYeuCau.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const nguoiDung: ThongTinNguoiDung = request.nguoiDung;

    if (!nguoiDung) {
      throw new ForbiddenException({
        maLoi: 'KHONG_DU_QUYEN',
        thongDiep: 'Không xác định được danh tính người dùng',
      });
    }

    // 1. Kiểm tra trực tiếp danh sách quyền của người dùng hiện tại
    const coDuQuyen = quyenYeuCau.every((q) => nguoiDung.danhSachQuyen?.includes(q));
    if (coDuQuyen) {
      return true;
    }

    // 2. Kiểm tra X-Token-Duyet (PIN Quản lý phê duyệt thao tác nhạy cảm - FR-TK-03)
    const tokenDuyet = request.headers['x-token-duyet'];
    if (tokenDuyet) {
      const secret = process.env.JWT_SECRET || 'sieuthi_mini_jwt_super_secret_key_at_least_32_characters';
      try {
        const duyetPayload = jwt.verify(tokenDuyet as string, secret) as {
          loaiToken: string;
          danhSachQuyen?: string[];
          taiKhoanId: string;
        };

        if (duyetPayload.loaiToken === 'X_TOKEN_DUYET') {
          const coQuyenDuyet = quyenYeuCau.every(
            (q) => duyetPayload.danhSachQuyen?.includes(q) || false,
          );
          if (coQuyenDuyet) {
            request.nguoiDuyetId = duyetPayload.taiKhoanId;
            return true;
          }
        }
      } catch (e) {
        throw new ForbiddenException({
          maLoi: 'KHONG_DU_QUYEN',
          thongDiep: 'Token phê duyệt (X-Token-Duyet) không hợp lệ hoặc đã hết hạn (2 phút)',
        });
      }
    }

    throw new ForbiddenException({
      maLoi: 'KHONG_DU_QUYEN',
      thongDiep: `Tài khoản thiếu quyền: ${quyenYeuCau.join(', ')}. Cần có mã quyền hoặc X-Token-Duyet hợp lệ.`,
    });
  }
}
