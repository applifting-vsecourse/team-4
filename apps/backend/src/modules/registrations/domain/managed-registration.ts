import { answerOf } from '@/modules/accommodation/domain/attributes';
import { needsDetermination } from '@/modules/accommodation/domain/determination';
import {
  HardAttribute,
  ManualValue,
} from '@/modules/accommodation/domain/effective-value';
import { Gender } from '@/modules/registrations/domain/gender';
import { Answer, AnswerView } from '@/modules/registrations/domain/questions';
import {
  amountDueMinor,
  ParticipationStatus,
  RegistrationTermResult,
  selectedPriceMinor,
} from '@/modules/registrations/domain/registration';
import { RegistrationNeeds } from '@/modules/registrations/domain/registration-needs';

/** How a whole registration stands with its payments (data-model.md §3.9). */
export type PaymentState = 'none' | 'unpaid' | 'partial' | 'paid' | 'overpaid';

export const PAYMENT_STATES: readonly PaymentState[] = [
  'none',
  'unpaid',
  'partial',
  'paid',
  'overpaid',
];

/**
 * `none` is nothing due and nothing paid. A payment against a zero obligation
 * is an overpayment, never `none` (S2-11, S2-12).
 */
export const paymentState = (
  dueMinor: number,
  paidMinor: number,
): PaymentState => {
  if (paidMinor > dueMinor) return 'overpaid';
  if (dueMinor === 0) return 'none';
  if (paidMinor === 0) return 'unpaid';
  return paidMinor < dueMinor ? 'partial' : 'paid';
};

/**
 * Entered by the organizer, paid through the QR link (F21-1), or an imported
 * bank transaction paired with the registration (F24).
 */
export type PaymentSource = 'organizer' | 'qr_link' | 'bank_transfer';

export const PAYMENT_SOURCES: readonly PaymentSource[] = [
  'organizer',
  'qr_link',
  'bank_transfer',
];

export type ReceivedPayment = {
  id: string;
  /** Calendar date the money arrived, yyyy-MM-dd. */
  receivedOn: string;
  amountMinor: number;
  source: PaymentSource;
};

/** A refund already made to the participant, entered by the organizer (S6-01). */
export type RecordedRefund = {
  id: string;
  /** Calendar date the money was returned, yyyy-MM-dd. */
  refundedOn: string;
  amountMinor: number;
  note: string | null;
};

/** Received payments minus refunds made: what the registration has paid. */
export const netPaidMinor = (
  payments: readonly { amountMinor: number }[],
  refunds: readonly { amountMinor: number }[],
): number =>
  payments.reduce((sum, payment) => sum + payment.amountMinor, 0) -
  refunds.reduce((sum, refund) => sum + refund.amountMinor, 0);

/** What the list filters on; term and status match on the same term (§3.10). */
export type RegistrationFilter = {
  termId?: string;
  status?: ParticipationStatus;
  payment?: PaymentState;
};

/** The event's hard attribute and the organizer's determination (S3-01). */
export type AccommodationInputs = {
  hardAttribute: HardAttribute | null;
  manualValue: ManualValue | null;
  /** The answers to the event's questions (#485). */
  answers: readonly Answer[];
};

/** A registration as its organizer sees it (S2-11), with the derived amounts. */
export class ManagedRegistrationModel {
  constructor(
    public readonly id: string,
    public readonly receivedAt: Date,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly email: string,
    public readonly phone: string,
    /** By term start. */
    public readonly terms: RegistrationTermResult[],
    public readonly variableSymbol: string,
    /** As stored by S2-16; null while nothing is due. */
    private readonly storedReminderAt: Date | null,
    /** By the day received, then as recorded. */
    public readonly payments: ReceivedPayment[],
    /** Voluntary answer for accommodation (F64); null when not answered. */
    public readonly gender: Gender | null,
    /** The own words for `other`; null otherwise. */
    public readonly genderOther: string | null,
    private readonly accommodation: AccommodationInputs,
    /** By the day refunded, then as recorded. */
    public readonly refunds: RecordedRefund[] = [],
  ) {}

  /**
   * The organizer decides the accommodation by hand (F64): only while a hard
   * attribute applies and the participant has no effective value (S3-01).
   */
  get requiresManualAccommodation(): boolean {
    const hard = this.accommodation.hardAttribute;
    return needsDetermination(
      hard,
      hard
        ? answerOf(hard.attribute, {
            gender: this.gender,
            answers: this.accommodation.answers,
          })
        : null,
      this.accommodation.manualValue,
    );
  }

  get selectedPriceMinor(): number {
    return selectedPriceMinor(this.terms);
  }

  /** Σ confirmed terms (S2-16). */
  get amountDueMinor(): number {
    return amountDueMinor(this.terms);
  }

  /** Received payments minus refunds made (S6-01). */
  get paidMinor(): number {
    return netPaidMinor(this.payments, this.refunds);
  }

  get refundedMinor(): number {
    return this.refunds.reduce((sum, refund) => sum + refund.amountMinor, 0);
  }

  /** Positive is a debt, zero settled, negative an overpayment. */
  get balanceMinor(): number {
    return this.amountDueMinor - this.paidMinor;
  }

  get paymentState(): PaymentState {
    return paymentState(this.amountDueMinor, this.paidMinor);
  }

  /** At most one per registration, and none without an obligation. */
  get reminderAt(): Date | null {
    return this.amountDueMinor > 0 ? this.storedReminderAt : null;
  }
}

/** One registration opened by its organizer: also what only the detail shows. */
export class ManagedRegistrationDetailModel extends ManagedRegistrationModel {
  constructor(
    registration: ConstructorParameters<typeof ManagedRegistrationModel>,
    /** Transport, diet and health (F63). */
    public readonly needs: RegistrationNeeds,
    /** Bumped by every executed change (F35-2a) and organizer correction. */
    public readonly version: number,
    /** Every question of the event with the answer given (#485). */
    public readonly answers: AnswerView[],
  ) {
    super(...registration);
  }
}

export type RegistrationList = {
  /** All registrations of the event, so "no match" is told from "none yet". */
  total: number;
  registrations: ManagedRegistrationModel[];
};
