import { Module } from '@nestjs/common';
import { VanHanhController } from './van-hanh.controller';
import { VanHanhService } from './van-hanh.service';
import { AiProcessManagerService } from './ai-process-manager.service';
import { KhoModule } from '../kho/kho.module';
import { KiemKeModule } from '../kiem-ke/kiem-ke.module';
import { KhachHangModule } from '../khach-hang/khach-hang.module';
import { ThanhToanModule } from '../thanh-toan/thanh-toan.module';
import { RealtimeModule } from '../../realtime/realtime.module';

@Module({
  imports: [
    KhoModule,
    KiemKeModule,
    KhachHangModule,
    ThanhToanModule,
    RealtimeModule,
  ],
  controllers: [VanHanhController],
  providers: [AiProcessManagerService, VanHanhService],
  exports: [VanHanhService, AiProcessManagerService],
})
export class VanHanhModule {}

