import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { LoyaltyService } from './loyalty.service.js';
import { Roles } from '../auth/decorators/role.decorator.js';
import { Role } from '@prisma/client';
import {
  LoyaltyPreviewDto,
  PatchLoyaltySettingDto,
} from './dto/loyalty.dto.js';

@ApiBearerAuth('access-token')
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly service: LoyaltyService) {}

  @Get('settings')
  getSettings() {
    return this.service.getSettings();
  }

  @Patch('settings')
  @Roles(Role.ADMIN)
  updateSettings(@Body() dto: PatchLoyaltySettingDto) {
    return this.service.updateSettings(dto);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem trước điểm tích / điểm đổi / tiền giảm cho giỏ hàng',
  })
  preview(@Body() dto: LoyaltyPreviewDto) {
    return this.service.preview(dto);
  }
}
