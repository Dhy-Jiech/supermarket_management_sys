import { Module } from '@nestjs/common';
import { ThanhToanController } from './thanh-toan.controller';
import { ThanhToanService } from './thanh-toan.service';
import { DICH_VU_THANH_TOAN_PORT } from '../../ports/dich-vu-thanh-toan.port';
import { SepayAdapter } from '../../adapters/thanh-toan/sepay.adapter';

@Module({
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

