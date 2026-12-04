import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CustomersService } from './customers.service.js';
import { PaginationDto } from '../common/dto/pagination-query.dto.js';
import {
  AdjustPointsDto,
  CreateCustomerDto,
  UpdateCustomerDto,
} from './dto/customer.dto.js';

@Controller('customers')
@ApiBearerAuth('access-token')
export class CustomersController {
  constructor(private readonly service: CustomersService) {}

  @Get()
  findAll(@Query() q: PaginationDto) {
    return this.service.findAll(q);
  }

  @Get('phone/:phone')
  findByPhone(@Param('phone') phone: string) {
    return this.service.findByPhone(phone);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Get(':id/points')
  pointHistory(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PaginationDto,
  ) {
    return this.service.pointHistory(id, q);
  }

  @Post()
  create(@Body() dto: CreateCustomerDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.service.update(id, dto);
  }

  @Post(':id/points/adjust')
  @HttpCode(HttpStatus.OK)
  adjustPoints(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdjustPointsDto,
  ) {
    return this.service.adjustPoints(id, dto);
  }
}
