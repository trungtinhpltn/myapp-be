import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  NotEquals,
} from 'class-validator';

const stripSpaces = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s.-]/g, '') : value;

export class CreateCustomerDto {
  @ApiProperty({ example: 'MTT' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '0912345678' })
  @Transform(stripSpaces)
  @Matches(/^(0|\+84)[0-9]{9}$/, { message: 'Phonenumber invalid!' })
  phoneNumber: string;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}

export class AdjustPointsDto {
  @ApiProperty({ example: 50, description: 'Dương = cộng, âm = trừ (khác 0)' })
  @IsInt()
  @NotEquals(0)
  points: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  note: string;
}
