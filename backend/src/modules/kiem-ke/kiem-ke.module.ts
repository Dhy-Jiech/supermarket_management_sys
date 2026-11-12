import { Module } from '@nestjs/common';
import { KiemKeService } from './kiem-ke.service';
import { KiemKeController } from './kiem-ke.controller';
import { KhoModule } from '../kho/kho.module';

@Module({
  imports: [KhoModule],
  controllers: [KiemKeController],
  providers: [KiemKeService],
  exports: [KiemKeService],
})
export class KiemKeModule {}

