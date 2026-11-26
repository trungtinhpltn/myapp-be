import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination-query.dto.js';
import { Transform, Type } from 'class-transformer';

export class CreateProductDto {
  @ApiProperty({ example: '8934563138165' })
  @IsString()
  @IsNotEmpty()
  barcode: string;

  @ApiProperty({ example: 'Mì Hảo Hảo ' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'gói' })
  @IsString()
  @IsNotEmpty()
  unit: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  categoryId: number;

  @ApiPropertyOptional({ example: 3500 })
  @IsOptional()
  @IsInt()
  @Min(0)
  importPrice?: number;

  @ApiProperty({ example: 5000 })
  @IsInt()
  @Min(0)
  sellingPrice: number;

  @ApiPropertyOptional({
    example: 4500,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  discountPrice?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isOnSale?: boolean;

  @ApiPropertyOptional({
    default: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  minStockQuantity?: number;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true'
    ? true
    : value === false || value === 'false'
      ? false
      : undefined;

export class ProductQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  lowStock?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  isActive?: boolean;
}
