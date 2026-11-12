import { Module } from '@nestjs/common';
import { KhoController } from './kho.controller';
import { KhoService } from './kho.service';

@Module({
  controllers: [KhoController],
  providers: [KhoService],
  exports: [KhoService],
})
export class KhoModule {}

