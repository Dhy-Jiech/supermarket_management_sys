import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  NguoiDungHienTai,
  ThongTinNguoiDung,
} from '../../common/decorators/nguoi-dung-hien-tai.decorator';
import { ChatbotService } from './chatbot.service';
import {
  CapNhatPromptChatbotDto,
  GuiTinNhanChatbotDto,
} from './dto/chatbot.dto';

@ApiTags('Chatbot Trợ Lý Quản Trị')
@ApiBearerAuth()
@Controller('chatbot')
@UseGuards(JwtAuthGuard)
export class ChatbotController {
  constructor(private readonly chatbotService: ChatbotService) {}

  @Post('message')
  @ApiOperation({
    summary: 'Gửi câu hỏi tới Chatbot trợ lý quản trị và lưu lịch sử hội thoại',
  })
  guiTinNhan(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: GuiTinNhanChatbotDto,
  ) {
    return this.chatbotService.guiTinNhan(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.tenDangNhap,
      dto,
    );
  }

  @Get('history')
  @ApiOperation({
    summary: 'Lấy lịch sử hội thoại của người dùng quản trị đang đăng nhập',
  })
  layLichSu(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('phienId') phienId?: string,
  ) {
    return this.chatbotService.layLichSu(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      phienId,
    );
  }

  @Post('session')
  @ApiOperation({
    summary: 'Tạo một phiên trò chuyện mới với Chatbot quản trị',
  })
  taoPhienMoi(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.chatbotService.taoPhienMoi(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      nguoiDung.tenDangNhap,
    );
  }

  @Delete('history')
  @ApiOperation({
    summary: 'Xóa mềm phiên trò chuyện hiện tại hoặc toàn bộ lịch sử của tài khoản',
  })
  xoaPhien(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Query('phienId') phienId?: string,
  ) {
    return this.chatbotService.xoaPhien(
      nguoiDung.chiNhanhId,
      nguoiDung.id,
      phienId,
    );
  }

  @Get('config')
  @ApiOperation({
    summary: 'Xem System Prompt điều khiển AI và thống kê hiệu quả Cache giảm token',
  })
  layCauHinh(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.chatbotService.layCauHinhChatbot(nguoiDung.chiNhanhId);
  }

  @Put('config')
  @ApiOperation({
    summary: 'Cập nhật System Prompt điều khiển hành vi AI (lưu trong cau_hinh)',
  })
  capNhatCauHinh(
    @NguoiDungHienTai() nguoiDung: ThongTinNguoiDung,
    @Body() dto: CapNhatPromptChatbotDto,
  ) {
    return this.chatbotService.capNhatSystemPrompt(
      nguoiDung.chiNhanhId,
      dto.systemPrompt,
      nguoiDung.tenDangNhap,
    );
  }

  @Post('cache/clear')
  @ApiOperation({
    summary: 'Xóa bộ nhớ đệm (cache dữ liệu & cache phản hồi) của Chatbot theo chi nhánh',
  })
  xoaCache(@NguoiDungHienTai() nguoiDung: ThongTinNguoiDung) {
    return this.chatbotService.xoaCache(nguoiDung.chiNhanhId);
  }
}

