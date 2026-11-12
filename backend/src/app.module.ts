import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './common/prisma/prisma.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { TaiKhoanModule } from './modules/tai-khoan/tai-khoan.module';
import { CauHinhModule } from './modules/cau-hinh/cau-hinh.module';
import { DanhMucModule } from './modules/danh-muc/danh-muc.module';
import { KhuyenMaiModule } from './modules/khuyen-mai/khuyen-mai.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    TaiKhoanModule,
    CauHinhModule,
    DanhMucModule,
    KhuyenMaiModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
  ],
})
export class AppModule {}
