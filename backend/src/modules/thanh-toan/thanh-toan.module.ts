import { Module, forwardRef } from '@nestjs/common';
import { ThanhToanController } from './thanh-toan.controller';
import { ThanhToanService } from './thanh-toan.service';
import { DICH_VU_THANH_TOAN_PORT } from '../../ports/dich-vu-thanh-toan.port';
import { SepayAdapter } from '../../adapters/thanh-toan/sepay.adapter';
import { BanHangModule } from '../ban-hang/ban-hang.module';
import { BanHangOnlineModule } from '../ban-hang-online/ban-hang-online.module';

@Module({
  imports: [BanHangModule, forwardRef(() => BanHangOnlineModule)],
  controllers: [ThanhToanController],
  providers: [
    ThanhToanService,
    {
      provide: DICH_VU_THANH_TOAN_PORT,
      useClass: SepayAdapter,
    },
  ],
  exports: [ThanhToanService, DICH_VU_THANH_TOAN_PORT],
})
export class ThanhToanModule {}

