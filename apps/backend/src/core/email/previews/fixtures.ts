import { ConfirmationTerm } from '@/core/email/templates/registration-confirmation';
import {
  ParticipantUpdatePayload,
  UpdatePayment,
  UpdateTerm,
} from '@/modules/registrations/domain/participant-update';

/**
 * Sample data of the e-mail previews (`pnpm backend email:dev`). Links point
 * at the local app; previews render the `cid:` images as missing, the way a
 * client with blocked images shows them.
 */
export const APP_URL = 'http://localhost:3050';
export const SIGN_IN_URL = `${APP_URL}/my-registrations/verify?token=preview-token`;
export const PAY_URL = `${APP_URL}/platba/preview-payment-token`;
export const EVENT_NAME = 'Letní tábor Lipnice 2027';

export const term = (
  label: string,
  startDate: string,
  endDate: string,
  status: UpdateTerm['status'],
): UpdateTerm => ({ label, startDate, endDate, status });

export const FIRST = term('1. turnus', '2027-07-04', '2027-07-11', 'confirmed');
export const SECOND = term(
  '2. turnus',
  '2027-07-11',
  '2027-07-18',
  'waitlisted',
);
export const THIRD = term('3. turnus', '2027-07-18', '2027-07-25', 'pending');

const BANK: NonNullable<UpdatePayment['bank']> = {
  prefix: '19',
  number: '2301234567',
  bankCode: '2010',
  variableSymbol: '2027014',
  reminderAt: '2027-06-14T22:00:00.000Z',
};

/** A registration with one confirmed term (3 000 Kč) and one waitlisted. */
export const update = (
  overrides: Partial<ParticipantUpdatePayload> = {},
  payment: Partial<UpdatePayment> = {},
): ParticipantUpdatePayload => ({
  reason: 'evaluation',
  eventName: EVENT_NAME,
  selectedPriceMinor: 650_000,
  organizer: {
    name: 'Spolek Lipnice',
    email: 'tabor@lipnice.example',
    phone: '+420 603 214 587',
  },
  terms: [FIRST, SECOND],
  proposedTerms: null,
  changes: [],
  hasMagicLink: true,
  payment: {
    recorded: null,
    receivedMinor: 0,
    balanceMinor: 300_000,
    bank: BANK,
    ...payment,
  },
  ...overrides,
});

export const updateProps = (
  overrides: Partial<ParticipantUpdatePayload> = {},
  payment: Partial<UpdatePayment> = {},
): {
  update: ParticipantUpdatePayload;
  url: string;
  payUrl: string;
} => ({
  update: update(overrides, payment),
  url: SIGN_IN_URL,
  payUrl: PAY_URL,
});

export const confirmationTerm = (
  value: UpdateTerm,
  priceMinor: number,
): ConfirmationTerm => ({
  ...value,
  priceMinor,
  status: value.status as ConfirmationTerm['status'],
});
