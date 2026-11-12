import { Module } from '@nestjs/common';
import { KhuyenMaiController } from './khuyen-mai.controller';
import { KhuyenMaiService } from './khuyen-mai.service';

@Module({
  controllers: [KhuyenMaiController],
  providers: [KhuyenMaiService],
  exports: [KhuyenMaiService],
})
export class KhuyenMaiModule {}

