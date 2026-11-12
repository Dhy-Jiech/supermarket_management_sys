import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  thanhCong: boolean;
  duLieu: T;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((duLieu) => {
        // If data is already in standard format, return as is
        if (duLieu && typeof duLieu === 'object' && 'thanhCong' in duLieu && 'duLieu' in duLieu) {
          return duLieu;
        }
        return {
          thanhCong: true,
          duLieu,
        };
      }),
    );
  }
}

