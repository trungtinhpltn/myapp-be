import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateLoyaltyDto {
  @ApiProperty({ example: 10000, description: 'Cứ bao nhiêu đồng...' })
  @IsInt()
  @Min(1)
  earnAmount: number;
  @ApiProperty({ example: 10, description: '...thì được bấy nhiêu điểm' })
  @IsInt()
  @Min(0)
  earnPoints: number;
  @ApiProperty({
    example: 10,
    description: '1 điểm = bao nhiêu đồng khi đổi giảm giá',
  })
  @IsInt()
  @Min(1)
  pointValue: number;
  @ApiProperty({ example: 1000, description: 'Số điểm tối thiểu để được đổi' })
  @IsInt()
  @Min(0)
  minPointsToRedeem: number;

  @ApiProperty({ example: 50, description: 'Giảm tối đa bao nhiêu % hóa đơn' })
  @IsInt()
  @Min(0)
  @Max(100)
  maxRedeemPercent: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  isEnabled: boolean;
}

export class PatchLoyaltySettingDto extends PartialType(UpdateLoyaltyDto) {}

export class LoyaltyPreviewDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  customerId?: number;

  @ApiProperty({ example: 200000, description: 'Tổng tiền hàng của giỏ' })
  @IsInt()
  @Min(0)
  subtotal: number;

  @ApiPropertyOptional({
    example: 1000,
    description: 'Số điểm khách muốn dùng',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  pointsToUse?: number;
}
