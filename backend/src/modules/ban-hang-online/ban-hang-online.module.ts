import { Module, forwardRef } from '@nestjs/common';
import { KhoModule } from '../kho/kho.module';
import { ThanhToanModule } from '../thanh-toan/thanh-toan.module';
import { BanHangOnlineService } from './ban-hang-online.service';
import { StorefrontController } from './storefront.controller';
import { DonHangOnlineController } from './don-hang-online.controller';

@Module({
  imports: [KhoModule, forwardRef(() => ThanhToanModule)],
  controllers: [StorefrontController, DonHangOnlineController],
  providers: [BanHangOnlineService],
  exports: [BanHangOnlineService],
})
export class BanHangOnlineModule {}

