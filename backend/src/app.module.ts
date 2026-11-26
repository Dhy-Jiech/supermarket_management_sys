import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './common/prisma/prisma.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { RealtimeModule } from './realtime/realtime.module';
import { TaiKhoanModule } from './modules/tai-khoan/tai-khoan.module';
import { CauHinhModule } from './modules/cau-hinh/cau-hinh.module';
import { DanhMucModule } from './modules/danh-muc/danh-muc.module';
import { KhuyenMaiModule } from './modules/khuyen-mai/khuyen-mai.module';
import { MuaHangModule } from './modules/mua-hang/mua-hang.module';
import { KhoModule } from './modules/kho/kho.module';
import { ThanhToanModule } from './modules/thanh-toan/thanh-toan.module';
import { CaLamViecModule } from './modules/ca-lam-viec/ca-lam-viec.module';
import { BanHangModule } from './modules/ban-hang/ban-hang.module';
import { KiemKeModule } from './modules/kiem-ke/kiem-ke.module';
import { BaoCaoModule } from './modules/bao-cao/bao-cao.module';
import { KhachHangModule } from './modules/khach-hang/khach-hang.module';
import { VanHanhModule } from './modules/van-hanh/van-hanh.module';
import { ChatbotModule } from './modules/chatbot/chatbot.module';
import { BanHangOnlineModule } from './modules/ban-hang-online/ban-hang-online.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RealtimeModule,
    TaiKhoanModule,
    CauHinhModule,
    DanhMucModule,
    KhuyenMaiModule,
    MuaHangModule,
    KhoModule,
    ThanhToanModule,
    CaLamViecModule,
    BanHangModule,
    KiemKeModule,
    BaoCaoModule,
    KhachHangModule,
    VanHanhModule,
    ChatbotModule,
    BanHangOnlineModule,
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
