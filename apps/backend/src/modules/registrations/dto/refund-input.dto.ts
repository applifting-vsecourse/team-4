import { MAX_REFUND_MINOR } from '@/modules/registrations/domain/refund';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What an organizer corrects on a recorded refund (S6-01). */
export class RefundUpdateDto {
  @ApiProperty({
    minimum: 1,
    maximum: MAX_REFUND_MINOR,
    example: 50000,
    description: 'Amount in haléře (CZK × 100), so at most two decimals.',
  })
  @IsDefined({ message: 'Zadejte částku.' })
  @IsInt({ message: 'Částka může mít nejvýše dvě desetinná místa.' })
  @Min(1, { message: 'Částka musí být větší než nula.' })
  @Max(MAX_REFUND_MINOR, {
    message: 'Částka může být nejvýše 10 000 000 Kč.',
  })
  amountMinor!: number;

  @ApiProperty({
    format: 'date',
    example: '2027-07-12',
    description:
      'Day the money was returned; not after today in Europe/Prague.',
  })
  @IsString({ message: 'Zadejte datum vrácení.' })
  @Matches(CALENDAR_DATE, { message: 'Zadejte platné datum vrácení.' })
  @IsISO8601({ strict: true }, { message: 'Zadejte platné datum vrácení.' })
  refundedOn!: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'Poznámka musí být text.' })
  @MaxLength(500, { message: 'Poznámka může mít nejvýše 500 znaků.' })
  note?: string | null;
}

/** A refund already made, entered by hand (S6-01). No money moves through the app. */
export class RefundInputDto extends RefundUpdateDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Generated when the dialog opens and sent with every retry. The same ' +
      'key and content return the saved refund (200) without a second ' +
      'record; the same key with other content gives 409 `submission_key_reused`.',
  })
  @IsUUID('all', { message: 'Neplatný identifikátor odeslání.' })
  submissionKey!: string;
}
