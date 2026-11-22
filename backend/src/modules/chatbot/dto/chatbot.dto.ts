import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class GuiTinNhanChatbotDto {
  @ApiProperty({
    description: 'Nội dung câu hỏi gửi cho trợ lý quản trị',
    example: 'Doanh thu hôm nay thế nào?',
  })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập nội dung câu hỏi' })
  @MaxLength(2000, { message: 'Câu hỏi tối đa 2000 ký tự' })
  noiDung: string;

  @ApiPropertyOptional({
    description: 'ID phiên trò chuyện hiện tại (bỏ trống sẽ dùng phiên gần nhất hoặc tự tạo)',
  })
  @IsOptional()
  @IsUUID('all', { message: 'phienId không hợp lệ' })
  phienId?: string;
}

export class CapNhatPromptChatbotDto {
  @ApiProperty({
    description: 'System Prompt chỉ dẫn AI chỉ trả lời dựa trên dữ liệu thật của hệ thống',
  })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập nội dung System Prompt' })
  @MaxLength(4000, { message: 'System Prompt tối đa 4000 ký tự' })
  systemPrompt: string;
}

