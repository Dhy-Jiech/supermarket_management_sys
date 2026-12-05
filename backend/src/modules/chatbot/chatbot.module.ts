import { Module } from '@nestjs/common';
import { BaoCaoModule } from '../bao-cao/bao-cao.module';
import { ChatbotController } from './chatbot.controller';
import { ChatbotService } from './chatbot.service';

@Module({
  imports: [BaoCaoModule],
  controllers: [ChatbotController],
  providers: [ChatbotService],
  exports: [ChatbotService],
})
export class ChatbotModule {}

