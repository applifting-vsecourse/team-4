import {
  EventOverview,
  TermOverview,
} from '@/modules/registrations/domain/event-overview';
import { ApiProperty } from '@nestjs/swagger';

export class TermOverviewDto {
  @ApiProperty({ format: 'uuid' })
  termId!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty()
  confirmed!: number;

  @ApiProperty({ description: 'Waiting for the evaluation.' })
  pending!: number;

  @ApiProperty()
  waitlisted!: number;

  @ApiProperty({ description: 'Beds of the rooms available in the term.' })
  baseBeds!: number;

  @ApiProperty({
    description: 'Extra beds of the rooms available in the term.',
  })
  extraBeds!: number;

  @ApiProperty({ description: 'Confirmed with a saved room.' })
  placed!: number;

  @ApiProperty({ description: 'Confirmed without a saved room.' })
  unplaced!: number;

  static from(model: TermOverview): TermOverviewDto {
    return { ...model };
  }
}

export class OverviewPaymentsDto {
  @ApiProperty({
    description:
      'In haléře; every payment of the event, cancelled registrations included.',
  })
  receivedMinor!: number;

  @ApiProperty({
    description:
      'In haléře; the sum of the remaining debts of active registrations.',
  })
  debtMinor!: number;

  @ApiProperty({ description: 'Paid or overpaid active registrations.' })
  paidCount!: number;

  @ApiProperty()
  partialCount!: number;

  @ApiProperty()
  unpaidCount!: number;
}

export class EventOverviewDto {
  @ApiProperty({
    description: 'Registrations with a term not cancelled, each once.',
  })
  peopleCount!: number;

  @ApiProperty({ description: 'Confirmed participations over all terms.' })
  confirmedTotal!: number;

  @ApiProperty({ description: 'Pending participations over all terms.' })
  pendingTotal!: number;

  @ApiProperty({ description: 'Waitlisted participations over all terms.' })
  waitlistedTotal!: number;

  @ApiProperty({ type: [TermOverviewDto], description: 'By start.' })
  terms!: TermOverviewDto[];

  @ApiProperty({ type: OverviewPaymentsDto })
  payments!: OverviewPaymentsDto;

  @ApiProperty({ description: 'Participant change requests to decide.' })
  pendingRequestCount!: number;

  static from(model: EventOverview): EventOverviewDto {
    return {
      ...model,
      terms: model.terms.map((term) => TermOverviewDto.from(term)),
      payments: { ...model.payments },
    };
  }
}
