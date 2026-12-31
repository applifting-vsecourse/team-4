import {
  TermTrips,
  Traveller,
  Trip,
} from '@/modules/registrations/domain/transport-trips';
import { ApiProperty } from '@nestjs/swagger';

export class TravellerDto implements Traveller {
  @ApiProperty({ format: 'uuid' })
  registrationId!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ example: '+420777123456' })
  phone!: string;

  @ApiProperty({ description: 'The note for this direction; "" is none.' })
  note!: string;

  @ApiProperty({ description: 'Marked as boarded on exactly this journey.' })
  isBoarded!: boolean;
}

export class TripDto implements Trip {
  @ApiProperty({
    format: 'date',
    description: "The term's start there, its end back.",
  })
  date!: string;

  @ApiProperty()
  own!: number;

  @ApiProperty()
  shared!: number;

  @ApiProperty({
    description: 'Registered before transport was asked; no choice stored.',
  })
  unanswered!: number;

  @ApiProperty({
    type: [TravellerDto],
    description: 'By the shared transport, by surname.',
  })
  travellers!: TravellerDto[];
}

export class TermTripsDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty({ type: TripDto })
  there!: TripDto;

  @ApiProperty({ type: TripDto })
  back!: TripDto;
}

export class EventTransportDto {
  @ApiProperty({ type: [TermTripsDto], description: 'By start.' })
  terms!: TermTripsDto[];

  static from(terms: TermTrips[]): EventTransportDto {
    return { terms };
  }
}
