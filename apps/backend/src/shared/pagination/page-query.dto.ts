import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Query of a cursor-paged list; each list sets its own default and maximum. */
export class PageQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    description:
      'Page size; each list has its own default and cuts a larger value to its maximum.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Velikost stránky musí být celé číslo.' })
  @Min(1, { message: 'Velikost stránky musí být alespoň 1.' })
  @Max(100, { message: 'Velikost stránky je příliš velká.' })
  limit?: number;

  @ApiPropertyOptional({
    description: '`nextCursor` of the previous page; omit for the first page.',
  })
  @IsOptional()
  @IsString()
  // Room for a 200-character name of the catalog in four-byte characters.
  @MaxLength(2000)
  cursor?: string;
}
