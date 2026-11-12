import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let maLoi = 'LOI_HE_THONG';
    let thongDiep = 'Đã có lỗi hệ thống xảy ra. Vui lòng thử lại sau.';
    let chiTiet: any = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        thongDiep = res;
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, any>;
        maLoi = obj.maLoi || obj.error || maLoi;
        thongDiep = obj.thongDiep || obj.message || thongDiep;
        chiTiet = obj.chiTiet || (Array.isArray(obj.message) ? obj.message : null);
      }

      // Map standard status codes to SRS 8.1 error codes if not provided
      if (!maLoi || maLoi === 'LOI_HE_THONG') {
        switch (status) {
          case HttpStatus.BAD_REQUEST:
            maLoi = 'DU_LIEU_KHONG_HOP_LE';
            break;
          case HttpStatus.UNAUTHORIZED:
            maLoi = 'SAI_THONG_TIN';
            break;
          case HttpStatus.FORBIDDEN:
            maLoi = 'KHONG_DU_QUYEN';
            break;
          case HttpStatus.NOT_FOUND:
            maLoi = 'KHONG_TIM_THAY';
            break;
          case HttpStatus.CONFLICT:
            maLoi = 'TRUNG_MA';
            break;
          case HttpStatus.UNPROCESSABLE_ENTITY:
            maLoi = 'DUOI_GIA_VON';
            break;
          case HttpStatus.TOO_MANY_REQUESTS:
            maLoi = 'QUA_TAI';
            break;
        }
      }
    } else if (exception instanceof Error) {
      thongDiep = exception.message;
      if (exception.message.startsWith('DU_LIEU_KHONG_HOP_LE')) {
        status = HttpStatus.BAD_REQUEST;
        maLoi = 'DU_LIEU_KHONG_HOP_LE';
      } else if (exception.message.startsWith('DUOI_GIA_VON')) {
        status = HttpStatus.UNPROCESSABLE_ENTITY;
        maLoi = 'DUOI_GIA_VON';
      } else if (exception.message.startsWith('TRUNG_MA')) {
        status = HttpStatus.CONFLICT;
        maLoi = 'TRUNG_MA';
      }
    }

    response.status(status).json({
      thanhCong: false,
      maLoi,
      thongDiep,
      chiTiet,
      thoiGian: new Date().toISOString(),
    });
  }
}

