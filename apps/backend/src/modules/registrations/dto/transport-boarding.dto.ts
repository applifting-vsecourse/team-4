import { isCalendarDate } from '@/modules/events/domain/calendar-date';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, ValidateBy } from 'class-validator';

export class TransportBoardingInputDto {
  @ApiProperty({
    format: 'date',
    example: '2027-07-04',
    description:
      'The date of the journey as the list showed it; 400 for anything but ' +
      'a real calendar day. A journey whose date has moved since is another ' +
      'one: 409 `transport_traveller_not_on_trip`.',
  })
  @ValidateBy({
    name: 'isCalendarDate',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && isCalendarDate(value),
      defaultMessage: () => 'date must be a calendar day (yyyy-MM-dd)',
    },
  })
  date!: string;

  @ApiProperty({ description: 'True marks as boarded, false takes it back.' })
  @IsBoolean()
  isBoarded!: boolean;
}

export class TransportBoardingDto {
  @ApiProperty()
  isBoarded!: boolean;
}
