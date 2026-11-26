import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  thanhCong: boolean;
  duLieu: T;
}

function laDoiTuongDecimal(val: unknown): number | null {
  if (!val || typeof val !== 'object') return null;
  if (Prisma.Decimal.isDecimal(val)) {
    return (val as Prisma.Decimal).toNumber();
  }
  const coToNumber = val as {
    toNumber?: () => number;
    s?: unknown;
    e?: unknown;
    d?: unknown;
  };
  if (typeof coToNumber.toNumber === 'function') {
    const n = coToNumber.toNumber();
    return Number.isFinite(n) ? n : 0;
  }
  // Phòng vệ trường hợp Decimal đã bị clone mất prototype thành { s, e, d }
  if (
    typeof coToNumber.s === 'number' &&
    typeof coToNumber.e === 'number' &&
    Array.isArray(coToNumber.d)
  ) {
    try {
      const dec = Object.assign(new Prisma.Decimal(0), {
        s: coToNumber.s,
        e: coToNumber.e,
        d: coToNumber.d,
      });
      const n = dec.toNumber();
      return Number.isFinite(n) ? n : 0;
    } catch {
      return 0;
    }
  }
  return null;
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
    const soDecimal = laDoiTuongDecimal(val);
    if (soDecimal !== null) {
      return soDecimal;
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
