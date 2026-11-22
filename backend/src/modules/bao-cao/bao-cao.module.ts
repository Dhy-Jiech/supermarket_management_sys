import { Module } from '@nestjs/common';
import { BaoCaoService } from './bao-cao.service';
import { BaoCaoPhanTichService } from './bao-cao-phan-tich.service';
import { BaoCaoController } from './bao-cao.controller';

@Module({
  controllers: [BaoCaoController],
  providers: [BaoCaoService, BaoCaoPhanTichService],
  exports: [BaoCaoService, BaoCaoPhanTichService],
})
export class BaoCaoModule {}

