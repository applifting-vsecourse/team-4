import {
  ParticipantUpdatePayload,
  ParticipantUpdateReason,
  UpdateTerm,
} from '@/modules/registrations/domain/participant-update';
import {
  PaymentOverview,
  paymentOverview,
} from '@/modules/registrations/domain/payment-overview';
import { formatDateRange, formatMoney } from './format';
import { NextStep, nextStep } from './next-step';

/**
 * Copy per reason. The event name is the variable of every subject; a
 * recorded payment and a freed place add their own details (`updateLead`).
 */
export const PARTICIPANT_UPDATE_COPY: Record<
  ParticipantUpdateReason,
  { subject: string; heading: string; lead: string }
> = {
  evaluation: {
    subject: 'rozhodnutí o účasti',
    heading: 'Výsledek vyhodnocení',
    lead: 'Organizátor rozhodl o vaší účasti v jednotlivých termínech.',
  },
  waitlistConfirmed: {
    subject: 'uvolnilo se místo, účast potvrzena',
    heading: 'Uvolnilo se místo',
    lead: 'V termínu, kde jste byli náhradník, se uvolnilo místo a vaše účast je potvrzená.',
  },
  organizerChange: {
    subject: 'organizátor upravil přihlášku',
    heading: 'Organizátor upravil vaši přihlášku',
    lead: 'Změny jsou už provedené.',
  },
  balanceChanged: {
    subject: 'změnila se částka k úhradě',
    heading: 'Změnila se částka k úhradě',
    lead: 'Po úpravě vaší přihlášky se změnila částka k úhradě.',
  },
  requestReceived: {
    subject: 'žádost o změnu čeká na schválení',
    heading: 'Žádost o změnu čeká na schválení',
    lead: 'Žádost jsme přijali, ale změna zatím neplatí. Do rozhodnutí organizátora platí vaše dosavadní přihláška.',
  },
  requestApproved: {
    subject: 'žádost o změnu schválena',
    heading: 'Žádost o změnu byla schválena',
    lead: 'Organizátor vaši žádost schválil a změna je provedená.',
  },
  requestRejected: {
    subject: 'žádost o změnu zamítnuta',
    heading: 'Žádost o změnu byla zamítnuta',
    lead: 'Organizátor vaši žádost zamítl. Vaše přihláška zůstává beze změny.',
  },
  paymentRecorded: {
    subject: 'platba přijata',
    heading: 'Přijali jsme vaši platbu',
    lead: 'Zaznamenali jsme vaši platbu.',
  },
};

/** The terms that got a freed place; none on messages queued before they were recorded. */
const freedTerms = (
  update: Pick<ParticipantUpdatePayload, 'reason' | 'freedTerms'>,
): UpdateTerm[] =>
  update.reason === 'waitlistConfirmed' ? (update.freedTerms ?? []) : [];

export const participantUpdateSubject = (
  update: Pick<ParticipantUpdatePayload, 'reason' | 'eventName' | 'freedTerms'>,
): string => {
  const freed = freedTerms(update).map((term) => term.label);
  const subject =
    freed.length === 0
      ? PARTICIPANT_UPDATE_COPY[update.reason].subject
      : `uvolnilo se místo, účast potvrzena ${freed.length === 1 ? 'v termínu' : 'v termínech'} ${freed.join(', ')}`;
  return `akc.io — ${subject}: ${update.eventName}`;
};

/**
 * The opening sentence: a recorded payment with its amount and day, a freed
 * place with the terms and dates it confirms.
 */
export const updateLead = (update: ParticipantUpdatePayload): string => {
  const { recorded } = update.payment;
  if (update.reason === 'paymentRecorded' && recorded) {
    return `Zaznamenali jsme platbu ${formatMoney(recorded.amountMinor)} ze dne ${formatDateRange(recorded.receivedOn, recorded.receivedOn)}.`;
  }
  const freed = freedTerms(update).map(
    (term) =>
      `${term.label} (${formatDateRange(term.startDate, term.endDate)})`,
  );
  if (freed.length === 1) {
    return `V termínu ${freed[0]}, kde jste byli náhradník, se uvolnilo místo a vaše účast v něm je potvrzená.`;
  }
  if (freed.length > 1) {
    return `V termínech ${freed.join(', ')}, kde jste byli náhradník, se uvolnilo místo a vaše účast v nich je potvrzená.`;
  }
  return PARTICIPANT_UPDATE_COPY[update.reason].lead;
};

/** The amounts of the registration after the event, as the app shows them. */
export const updateOverview = (
  update: ParticipantUpdatePayload,
): PaymentOverview =>
  paymentOverview({
    terms: update.terms,
    selectedPriceMinor: update.selectedPriceMinor ?? 0,
    // Confirmed terms are what the balance is measured against.
    dueMinor: update.payment.balanceMinor + update.payment.receivedMinor,
    paidMinor: update.payment.receivedMinor,
  });

/**
 * Older queued messages carry no price: before confirmation and without a
 * payment there is nothing to say about money.
 */
export const showsAmounts = (update: ParticipantUpdatePayload): boolean =>
  !(
    updateOverview(update).kind === 'preliminary' &&
    update.selectedPriceMinor === undefined &&
    update.payment.receivedMinor === 0
  );

/**
 * A waiting request changes nothing yet, so it asks for nothing; every other
 * message asks for what the registration owes after the event.
 */
export const updateNextStep = (update: ParticipantUpdatePayload): NextStep => {
  if (update.reason === 'requestReceived') {
    return {
      kind: 'none',
      text: 'Nemusíte nic dělat. O rozhodnutí organizátora vám pošleme e-mail.',
    };
  }
  const step = nextStep(updateOverview(update), update.terms);
  // A debt always has the bank details; without them there is nothing to pay to.
  if (step.kind === 'pay' && !update.payment.bank) {
    return {
      kind: 'none',
      text: `Zbývá zaplatit ${formatMoney(step.remainingMinor)}. Platební údaje najdete v přihlášce.`,
    };
  }
  return step;
};

/** Whether the message asks for payment, and so carries the payment QR code. */
export const asksForPayment = (update: ParticipantUpdatePayload): boolean =>
  updateNextStep(update).kind === 'pay';
