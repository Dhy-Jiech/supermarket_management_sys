import { Global, Module } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';
import { ScannerGateway } from './scanner.gateway';

@Global()
@Module({
  providers: [RealtimeGateway, ScannerGateway],
  exports: [RealtimeGateway, ScannerGateway],
})
export class RealtimeModule {}

