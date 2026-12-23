import { Body, Controller, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BanHangOnlineService } from './ban-hang-online.service';
import { DinhViNguocDto, TinhPhiShipOnlineDto } from './dto/ban-hang-online.dto';

@ApiTags('Online - Phí Vận Chuyển & Định Vị')
@Controller('online')
export class OnlinePhiShipController {
  constructor(private readonly banHangOnlineService: BanHangOnlineService) {}

  @Post('tinh-phi-ship')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tính khoảng cách đường bộ (OSRM / fallback Haversine × 1.25) và phí vận chuyển theo cấu hình cửa hàng',
  })
  tinhPhiShip(
    @Body() dto: TinhPhiShipOnlineDto,
    @Query('maChiNhanh') maChiNhanh?: string,
  ) {
    return this.banHangOnlineService.tinhPhiShipOnline(dto, maChiNhanh);
  }

  @Post('dinh-vi-nguoc')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gợi ý địa chỉ tiếng Việt từ tọa độ GPS (Reverse Geocoding qua OpenStreetMap Nominatim)',
  })
  dinhViNguoc(@Body() dto: DinhViNguocDto) {
    return this.banHangOnlineService.dinhViNguocOnline(dto);
  }
}

