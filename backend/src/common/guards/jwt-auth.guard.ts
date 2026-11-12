import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { CONG_KHAI_KEY } from '../decorators/cong-khai.decorator';
import { ThongTinNguoiDung } from '../decorators/nguoi-dung-hien-tai.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const laCongKhai = this.reflector.getAllAndOverride<boolean>(CONG_KHAI_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (laCongKhai) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Thiếu token xác thực hoặc định dạng không hợp lệ',
      });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'sieuthi_mini_jwt_super_secret_key_at_least_32_characters';

    try {
      const decoded = jwt.verify(token, secret) as ThongTinNguoiDung & { loaiToken?: string };
      
      // Chặn dùng refresh token thay cho access token
      if (decoded.loaiToken && decoded.loaiToken !== 'ACCESS') {
        throw new UnauthorizedException({
          maLoi: 'SAI_THONG_TIN',
          thongDiep: 'Token không đúng loại ACCESS token',
        });
      }

      request.nguoiDung = decoded;
      return true;
    } catch (err) {
      throw new UnauthorizedException({
        maLoi: 'SAI_THONG_TIN',
        thongDiep: 'Token đã hết hạn hoặc không hợp lệ',
      });
    }
  }
}

