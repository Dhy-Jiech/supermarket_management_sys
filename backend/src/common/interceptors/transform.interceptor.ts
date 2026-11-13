import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  thanhCong: boolean;
  duLieu: T;
}

function chuanHoaDuLieuJson(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === 'bigint') return Number(val);
  if (val instanceof Date || Buffer.isBuffer(val) || val instanceof StreamableFile) {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(chuanHoaDuLieuJson);
  }
  if (typeof val === 'object') {
    const coToNumber = val as { toNumber?: () => number; constructor?: { name?: string } };
    if (
      typeof coToNumber.toNumber === 'function' &&
      coToNumber.constructor?.name === 'Decimal'
    ) {
      return coToNumber.toNumber();
    }
    const ketQua: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      ketQua[k] = chuanHoaDuLieuJson(v);
    }
    return ketQua;
  }
  return val;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((duLieu) => {
        if (duLieu instanceof StreamableFile || Buffer.isBuffer(duLieu)) {
          return duLieu as unknown as Response<T>;
        }
        const chuanHoa = chuanHoaDuLieuJson(duLieu);
        if (
          chuanHoa &&
          typeof chuanHoa === 'object' &&
          'thanhCong' in chuanHoa &&
          'duLieu' in chuanHoa
        ) {
          return chuanHoa as Response<T>;
        }
        return {
          thanhCong: true,
          duLieu: chuanHoa as T,
        };
      }),
    );
  }
}
