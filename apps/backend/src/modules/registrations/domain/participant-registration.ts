import { Gender } from '@/modules/registrations/domain/gender';
import {
  netPaidMinor,
  PaymentState,
  paymentState,
  ReceivedPayment,
  RecordedRefund,
} from '@/modules/registrations/domain/managed-registration';
import {
  Answer,
  missingRequired,
  Question,
  RegistrationForm,
} from '@/modules/registrations/domain/questions';
import {
  amountDueMinor,
  BankAccount,
  EventSummary,
  PaymentInstructions,
  RegistrationTermResult,
  selectedPriceMinor,
} from '@/modules/registrations/domain/registration';
import { RegistrationNeeds } from '@/modules/registrations/domain/registration-needs';

/**
 * A registration as its own participant reads it (S2-14): the event, every
 * term with its own status, and the payment summary. Payment never changes
 * the participation status.
 */
export class ParticipantRegistrationModel {
  constructor(
    public readonly id: string,
    public readonly receivedAt: Date,
    public readonly event: EventSummary,
    /** By term start. */
    public readonly terms: RegistrationTermResult[],
    public readonly variableSymbol: string,
    /** Null for a registration to a free event (S3-C04). */
    public readonly account: BankAccount | null,
    /** As stored by S2-16; null while nothing is due. */
    private readonly storedReminderAt: Date | null,
    /** By the day received, then as recorded. */
    public readonly payments: ReceivedPayment[],
    private readonly paymentToken: string,
    /** The participant's data; the e-mail is the identity and never changes. */
    public readonly contact: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      /** Voluntary answer for accommodation (F64); null when not answered. */
      gender: Gender | null;
      /** The own words for `other`; null otherwise. */
      genderOther: string | null;
    },
    /** Bumped by every executed change (F35-2a). */
    public readonly version: number,
    /** A change waits for the organizer's decision. */
    public readonly hasPendingChange: boolean,
    /** Transport, diet and health (F63). */
    public readonly needs: RegistrationNeeds,
    /**
     * The event's form (#485): its questions, the one that splits rooms
     * required, and whether gender is required for the same reason.
     */
    public readonly form: RegistrationForm,
    /** The answers given to the questions. */
    public readonly answers: Answer[],
    /** By the day refunded, then as recorded. */
    public readonly refunds: RecordedRefund[] = [],
  ) {}

  get questions(): Question[] {
    return this.form.questions;
  }

  /** Required questions without an answer: Úprava přihlášky asks for them first (#485). */
  get missingAnswers(): Question[] {
    return missingRequired(this.questions, this.answers);
  }

  /** Rooms are split by gender and it has no answer yet: asked for first too. */
  get isGenderMissing(): boolean {
    return this.form.isGenderRequired && this.contact.gender === null;
  }

  /** Every term released. */
  get isCancelled(): boolean {
    return this.terms.every((term) => term.status === 'cancelled');
  }

  /** Changes are offered for an active registration without a waiting request. */
  get canChange(): boolean {
    return !this.isCancelled && !this.hasPendingChange;
  }

  /** Price of the selected terms; unconfirmed ones included. */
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

  /** Token of the QR payment link; null when nothing is left to pay. */
  get paymentLinkToken(): string | null {
    return this.balanceMinor > 0 ? this.paymentToken : null;
  }

  get paymentState(): PaymentState {
    return paymentState(this.amountDueMinor, this.paidMinor);
  }

  /**
   * Only while something is still owed: the remaining amount, where to pay
   * and the reminder date. Null at zero obligation or when settled, so
   * nothing asks the participant to pay.
   */
  get paymentInstructions(): PaymentInstructions | null {
    if (this.balanceMinor <= 0 || !this.storedReminderAt || !this.account) {
      return null;
    }
    return {
      amountMinor: this.balanceMinor,
      variableSymbol: this.variableSymbol,
      account: this.account,
      reminderAt: this.storedReminderAt,
    };
  }
}
