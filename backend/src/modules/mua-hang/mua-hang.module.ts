import { Module } from '@nestjs/common';
import { MuaHangController } from './mua-hang.controller';
import { MuaHangService } from './mua-hang.service';
import { AiDeXuatNhapService } from './ai-de-xuat-nhap.service';
import { KhoModule } from '../kho/kho.module';

@Module({
  imports: [KhoModule],
  controllers: [MuaHangController],
  providers: [MuaHangService, AiDeXuatNhapService],
  exports: [MuaHangService],
})
export class MuaHangModule {}
