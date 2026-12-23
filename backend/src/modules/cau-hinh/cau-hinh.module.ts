import { Module } from '@nestjs/common';
import { DinhViBanDoService } from '../../common/services/dinh-vi-ban-do.service';
import { CauHinhController } from './cau-hinh.controller';
import { CauHinhService } from './cau-hinh.service';

@Module({
  controllers: [CauHinhController],
  providers: [CauHinhService, DinhViBanDoService],
  exports: [CauHinhService, DinhViBanDoService],
})
export class CauHinhModule {}
