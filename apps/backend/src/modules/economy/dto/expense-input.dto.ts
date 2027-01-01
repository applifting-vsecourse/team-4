import { MAX_EXPENSE_MINOR } from '@/modules/economy/domain/economy';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const trimmed = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** An operating expense that has been paid. */
export class ExpenseInputDto {
  @ApiProperty({ maxLength: 200, example: 'Pronájem chaty' })
  @Transform(trimmed)
  @IsString({ message: 'Zadejte název výdaje.' })
  @IsNotEmpty({ message: 'Zadejte název výdaje.' })
  @MaxLength(200, { message: 'Název může mít nejvýše 200 znaků.' })
  name!: string;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_EXPENSE_MINOR,
    example: 200000,
    description: 'Amount in haléře (CZK × 100), so at most two decimals.',
  })
  @IsDefined({ message: 'Zadejte částku.' })
  @IsInt({ message: 'Částka může mít nejvýše dvě desetinná místa.' })
  @Min(1, { message: 'Částka musí být větší než nula.' })
  @Max(MAX_EXPENSE_MINOR, {
    message: 'Částka může být nejvýše 10 000 000 Kč.',
  })
  amountMinor!: number;

  @ApiProperty({
    format: 'date',
    example: '2027-06-20',
    description: 'Day the expense was paid; not after today in Europe/Prague.',
  })
  @IsString({ message: 'Zadejte datum zaplacení.' })
  @Matches(CALENDAR_DATE, { message: 'Zadejte platné datum zaplacení.' })
  @IsISO8601({ strict: true }, { message: 'Zadejte platné datum zaplacení.' })
  paidOn!: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'Poznámka musí být text.' })
  @MaxLength(500, { message: 'Poznámka může mít nejvýše 500 znaků.' })
  note?: string | null;
}

export class NewExpenseDto extends ExpenseInputDto {
  @ApiProperty({
    format: 'uuid',
    description: 'One per attempt; a repeat with the same key adds nothing.',
  })
  @IsUUID()
  submissionKey!: string;
}
