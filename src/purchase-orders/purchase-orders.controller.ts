import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { PurchaseOrdersService } from './purchase-orders.service.js';
import { Roles } from '../auth/decorators/role.decorator.js';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { AuthUser } from '../auth/types.js';
import {
  CreatePurchaseOrderDto,
  PurchaseOrderQueryDto,
} from './dto/purchase-order.dto.js';

@Controller('purchase-orders')
@ApiBearerAuth('access-token')
export class PurchaseOrdersController {
  constructor(private readonly service: PurchaseOrdersService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(@CurrentUser() user: AuthUser, dto: CreatePurchaseOrderDto) {
    return this.service.create(user.id, dto);
  }

  @Get()
  findAll(@Query() q: PurchaseOrderQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }
}
