import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, Matches } from 'class-validator';

export class TransportBoardingInputDto {
  @ApiProperty({
    format: 'date',
    example: '2027-07-04',
    description:
      'The date of the journey as the list showed it. A journey whose date ' +
      'has moved since is another one: 409 `transport_traveller_not_on_trip`.',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @ApiProperty({ description: 'True marks as boarded, false takes it back.' })
  @IsBoolean()
  isBoarded!: boolean;
}

export class TransportBoardingDto {
  @ApiProperty()
  isBoarded!: boolean;
}
