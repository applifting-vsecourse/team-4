import { PageQueryDto } from '@/shared/pagination/page-query.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const toBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

/** Search, filters and the page of the public catalog. */
export class CatalogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Part of the name or organizer; case and diacritics ignored.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Part of the place; case and diacritics ignored.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  place?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'A term must end on or after this day.',
  })
  @IsOptional()
  @Matches(CALENDAR_DATE, { message: 'Zadejte platné datum.' })
  @IsISO8601({ strict: true }, { message: 'Zadejte platné datum.' })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'A term must start on or before this day.',
  })
  @IsOptional()
  @Matches(CALENDAR_DATE, { message: 'Zadejte platné datum.' })
  @IsISO8601({ strict: true }, { message: 'Zadejte platné datum.' })
  to?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Only events open for registration.',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  open?: boolean;
}
