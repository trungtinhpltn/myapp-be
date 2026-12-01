import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination-query.dto.js';

export class PurchaseItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  productId: number;

  @ApiProperty({ example: 100, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 3500, description: 'Giá nhập 1 đơn vị (VND)' })
  @IsInt()
  @Min(0)
  price: number;
}

export class CreatePurchaseOrderDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  supplierId: number;

  @ApiPropertyOptional({ example: 'Giao hàng đợt 1 tháng 11' })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({ type: [PurchaseItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseItemDto)
  items: PurchaseItemDto[];
}

export class PurchaseOrderQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Lọc theo nhà cung cấp' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  supplierId?: number;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'Từ ngày (yyyy-mm-dd)',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-30',
    description: 'Đến hết ngày (yyyy-mm-dd)',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}
