import {
  EconomySummary,
  EventEconomy,
  EventExpenseModel,
} from '@/modules/economy/domain/economy';
import { ApiProperty } from '@nestjs/swagger';

export class EventExpenseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'In haléře.' })
  amountMinor!: number;

  @ApiProperty({ format: 'date' })
  paidOn!: string;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  static from(model: EventExpenseModel): EventExpenseDto {
    return { ...model };
  }
}

export class EconomySummaryDto {
  @ApiProperty({
    description:
      'Current obligation of the confirmed terms, paid part included; ' +
      'never added to the actual income. In haléře.',
  })
  expectedIncomeMinor!: number;

  @ApiProperty({
    description: 'Every recorded payment, cancelled registrations included.',
  })
  receivedMinor!: number;

  @ApiProperty({ description: 'Refunds already made.' })
  refundedMinor!: number;

  @ApiProperty({ description: 'Received minus refunded.' })
  actualIncomeMinor!: number;

  @ApiProperty({ description: 'Recorded operating expenses already paid.' })
  expensesMinor!: number;

  @ApiProperty({
    description: 'Expected income minus paid expenses; not a forecast.',
  })
  expectedResultMinor!: number;

  @ApiProperty({ description: 'Actual income minus paid expenses.' })
  actualBalanceMinor!: number;

  @ApiProperty({
    description:
      'Sum of the positive balances of the registrations, as in Platby.',
  })
  outstandingMinor!: number;

  static from(model: EconomySummary): EconomySummaryDto {
    return { ...model };
  }
}

export class EventEconomyDto {
  @ApiProperty({ type: EconomySummaryDto })
  summary!: EconomySummaryDto;

  @ApiProperty({
    type: [EventExpenseDto],
    description: 'Newest first: by the day paid, then the latest recorded.',
  })
  expenses!: EventExpenseDto[];

  static from(model: EventEconomy): EventEconomyDto {
    return {
      summary: EconomySummaryDto.from(model.summary),
      expenses: model.expenses.map(EventExpenseDto.from),
    };
  }
}
