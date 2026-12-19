import { toDate } from '@/modules/events/domain/calendar-date';

/** The same bound as one payment (S2-12). */
export const MAX_REFUND_MINOR = 1_000_000_000;

export type RefundFields = {
  amountMinor: number;
  /** Calendar date the money was returned, yyyy-MM-dd. */
  refundedOn: string;
  note: string | null;
};

export type RefundInput = RefundFields & {
  /** Generated when the dialog opens and sent with every retry. */
  submissionKey: string;
};

/** What the registration's payments still hold: received minus the other refunds. */
export const refundableMinor = (
  payments: readonly { amountMinor: number }[],
  otherRefunds: readonly { amountMinor: number }[],
): number =>
  payments.reduce((sum, payment) => sum + payment.amountMinor, 0) -
  otherRefunds.reduce((sum, refund) => sum + refund.amountMinor, 0);

/** Whether a stored refund is the one this request describes. */
export const isSameRefund = (
  stored: {
    registrationId: string;
    amountMinor: number;
    refundedOn: Date;
    note: string | null;
  },
  registrationId: string,
  input: RefundInput,
): boolean =>
  stored.registrationId === registrationId &&
  stored.amountMinor === input.amountMinor &&
  stored.refundedOn.getTime() === toDate(input.refundedOn).getTime() &&
  stored.note === input.note;
