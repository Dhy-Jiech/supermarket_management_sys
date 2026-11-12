import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';
import { NHAT_KY_KEY, ThongTinNhatKyOptions } from '../decorators/nhat-ky.decorator';
import { ThongTinNguoiDung } from '../decorators/nguoi-dung-hien-tai.decorator';

@Injectable()
export class NhatKyInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const method = request.method;

    const nhatKyOptions = this.reflector.getAllAndOverride<ThongTinNhatKyOptions>(
      NHAT_KY_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Chỉ tự động ghi log cho các request làm thay đổi dữ liệu hoặc có khai báo @GhiNhatKy
    const canGhiLog =
      nhatKyOptions || ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

    if (!canGhiLog) {
      return next.handle();
    }

    const nguoiDung: ThongTinNguoiDung | undefined = request.nguoiDung;
    const hanhDong = nhatKyOptions?.hanhDong || `${method}_${request.url}`;
    const doiTuong = nhatKyOptions?.doiTuong || request.url.split('/')[3] || 'HE_THONG';

    return next.handle().pipe(
      tap({
        next: async (duLieuSau) => {
          try {
            if (nguoiDung?.chiNhanhId) {
              await this.prisma.nhatKyHeThong.create({
                data: {
                  chi_nhanh_id: nguoiDung.chiNhanhId,
                  tai_khoan_id: nguoiDung.id,
                  hanh_dong: hanhDong,
                  doi_tuong: doiTuong,
                  doi_tuong_id: request.params?.id || duLieuSau?.id || null,
                  gia_tri_truoc: request.body ? request.body : undefined,
                  gia_tri_sau: duLieuSau ? duLieuSau : undefined,
                  ly_do: request.body?.lyDo || request.headers['x-ly-do'] || null,
                },
              });
            }
          } catch (e) {
            console.error('Lỗi khi ghi nhật ký hệ thống:', e);
          }
        },
      }),
    );
  }
}

