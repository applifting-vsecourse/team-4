import { Gender, GENDERS } from '@/modules/registrations/domain/gender';
import {
  ManagedRegistrationDetailModel,
  ManagedRegistrationModel,
  PAYMENT_SOURCES,
  PAYMENT_STATES,
  PaymentSource,
  PaymentState,
  ReceivedPayment,
  RecordedRefund,
  RegistrationList,
} from '@/modules/registrations/domain/managed-registration';
import { RegistrationNeedsDto } from '@/modules/registrations/dto/registration-needs.dto';
import { AnswerViewDto } from '@/modules/registrations/dto/registration-questions.dto';
import { RegistrationTermResultDto } from '@/modules/registrations/dto/registration-result.dto';
import { ApiProperty } from '@nestjs/swagger';

const PAYMENT_STATE_DESCRIPTION =
  '`none`: nothing due, nothing paid · `unpaid` · `partial` · `paid` · ' +
  '`overpaid`, which includes a payment with nothing due.';

export class RegistrationSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time', description: 'Server time of receipt.' })
  receivedAt!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ description: 'E.164.' })
  phone!: string;

  @ApiProperty({
    type: [RegistrationTermResultDto],
    description: 'Selected terms by start, each with its own status.',
  })
  terms!: RegistrationTermResultDto[];

  @ApiProperty({ description: 'Σ confirmed terms, in haléře.' })
  amountDueMinor!: number;

  @ApiProperty({
    description: 'Σ received payments minus refunds made, in haléře.',
  })
  paidMinor!: number;

  @ApiProperty({ description: 'Σ refunds made, in haléře.' })
  refundedMinor!: number;

  @ApiProperty({
    description: 'Due − paid: positive a debt, 0 settled, negative overpaid.',
  })
  balanceMinor!: number;

  @ApiProperty({ enum: PAYMENT_STATES, description: PAYMENT_STATE_DESCRIPTION })
  paymentState!: PaymentState;

  static from(model: ManagedRegistrationModel): RegistrationSummaryDto {
    return {
      id: model.id,
      receivedAt: model.receivedAt.toISOString(),
      firstName: model.firstName,
      lastName: model.lastName,
      email: model.email,
      phone: model.phone,
      terms: model.terms.map(RegistrationTermResultDto.from),
      amountDueMinor: model.amountDueMinor,
      paidMinor: model.paidMinor,
      refundedMinor: model.refundedMinor,
      balanceMinor: model.balanceMinor,
      paymentState: model.paymentState,
    };
  }
}

export class RegistrationListDto {
  @ApiProperty({
    description: 'All registrations of the event, regardless of the filters.',
  })
  total!: number;

  @ApiProperty({
    type: [RegistrationSummaryDto],
    description: 'Those matching the filters, oldest first.',
  })
  registrations!: RegistrationSummaryDto[];

  static from(list: RegistrationList): RegistrationListDto {
    return {
      total: list.total,
      registrations: list.registrations.map(RegistrationSummaryDto.from),
    };
  }
}

export class ReceivedPaymentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date' })
  receivedOn!: string;

  @ApiProperty({ description: 'In haléře.' })
  amountMinor!: number;

  @ApiProperty({
    enum: PAYMENT_SOURCES,
    description:
      '`qr_link` for a payment made through the QR link, `bank_transfer` ' +
      'for a paired bank transaction.',
  })
  source!: PaymentSource;

  static from(model: ReceivedPayment): ReceivedPaymentDto {
    return { ...model };
  }
}

export class RecordedRefundDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date' })
  refundedOn!: string;

  @ApiProperty({ description: 'In haléře.' })
  amountMinor!: number;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  static from(model: RecordedRefund): RecordedRefundDto {
    return { ...model };
  }
}

export class RegistrationDetailDto extends RegistrationSummaryDto {
  @ApiProperty({ description: 'Σ all selected terms, in haléře.' })
  selectedPriceMinor!: number;

  @ApiProperty({
    format: 'date-time',
    nullable: true,
    type: String,
    description:
      'Payment reminder date (not a deadline); null while nothing is due.',
  })
  reminderAt!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Null while nothing is due.',
  })
  variableSymbol!: string | null;

  @ApiProperty({
    type: [ReceivedPaymentDto],
    description: 'By the day received, oldest first.',
  })
  payments!: ReceivedPaymentDto[];

  @ApiProperty({
    type: [RecordedRefundDto],
    description: 'Refunds already made, by the day refunded, oldest first.',
  })
  refunds!: RecordedRefundDto[];

  @ApiProperty({ type: RegistrationNeedsDto })
  needs!: RegistrationNeedsDto;

  @ApiProperty({
    description: 'Send back as `expectedVersion` when correcting the needs.',
  })
  version!: number;

  @ApiProperty({
    enum: GENDERS,
    nullable: true,
    description:
      "The participant's voluntary answer for accommodation; null when not answered.",
  })
  gender!: Gender | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The own words for `gender: other`; null when none.',
  })
  genderOther!: string | null;

  @ApiProperty({
    description:
      'The organizer decides the accommodation by hand: for `other`, ' +
      '`undisclosed` and no answer.',
  })
  requiresManualAccommodation!: boolean;

  @ApiProperty({
    type: [AnswerViewDto],
    description:
      'Every categorical question of the event, in form order, with the ' +
      'answer given or null (#485).',
  })
  answers!: AnswerViewDto[];

  static from(model: ManagedRegistrationDetailModel): RegistrationDetailDto {
    const hasObligation = model.amountDueMinor > 0;
    return {
      ...RegistrationSummaryDto.from(model),
      selectedPriceMinor: model.selectedPriceMinor,
      reminderAt: model.reminderAt?.toISOString() ?? null,
      variableSymbol: hasObligation ? model.variableSymbol : null,
      payments: model.payments.map(ReceivedPaymentDto.from),
      refunds: model.refunds.map(RecordedRefundDto.from),
      needs: RegistrationNeedsDto.from(model.needs),
      version: model.version,
      gender: model.gender,
      genderOther: model.genderOther,
      requiresManualAccommodation: model.requiresManualAccommodation,
      answers: model.answers.map(AnswerViewDto.from),
    };
  }
}
