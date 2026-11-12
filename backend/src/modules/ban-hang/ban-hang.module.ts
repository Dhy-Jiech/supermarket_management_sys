import { Module } from '@nestjs/common';
import { BanHangController } from './ban-hang.controller';
import { BanHangService } from './ban-hang.service';
import { KhoModule } from '../kho/kho.module';

@Module({
  imports: [KhoModule],
  controllers: [BanHangController],
  providers: [BanHangService],
  exports: [BanHangService],
})
export class BanHangModule {}

