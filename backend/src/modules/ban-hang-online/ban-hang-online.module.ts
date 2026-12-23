import { Module, forwardRef } from '@nestjs/common';
import { DinhViBanDoService } from '../../common/services/dinh-vi-ban-do.service';
import { KhoModule } from '../kho/kho.module';
import { ThanhToanModule } from '../thanh-toan/thanh-toan.module';
import { BanHangOnlineService } from './ban-hang-online.service';
import { DanhGiaSanPhamService } from './danh-gia-san-pham.service';
import { StorefrontController } from './storefront.controller';
import { DonHangOnlineController } from './don-hang-online.controller';
import { OnlinePhiShipController } from './online-phi-ship.controller';
import { OnlineDanhGiaController } from './online-danh-gia.controller';
import { DanhGiaQuanTriController } from './danh-gia-quan-tri.controller';

@Module({
  imports: [KhoModule, forwardRef(() => ThanhToanModule)],
  controllers: [
    StorefrontController,
    DonHangOnlineController,
    OnlinePhiShipController,
    OnlineDanhGiaController,
    DanhGiaQuanTriController,
  ],
  providers: [BanHangOnlineService, DanhGiaSanPhamService, DinhViBanDoService],
  exports: [BanHangOnlineService, DanhGiaSanPhamService],
})
export class BanHangOnlineModule {}
