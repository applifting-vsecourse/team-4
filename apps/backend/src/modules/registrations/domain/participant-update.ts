import { formatDateRange, formatMoney } from '@/core/email/templates/format';
import { ResultEventPayload } from '@/modules/accommodation/domain/term-decision';
import { ParticipationStatus } from '@/modules/registrations/domain/registration';
import {
  ChangeNeeds,
  ChangeSummary,
  HealthChange,
} from '@/modules/registrations/domain/registration-change';
import { TransportDirection } from '@/modules/registrations/domain/registration-needs';

/** The saved event a participant e-mail reports (F45-1). */
export type ParticipantUpdateReason =
  | 'evaluation'
  | 'waitlistConfirmed'
  | 'organizerChange'
  | 'balanceChanged'
  | 'requestReceived'
  | 'requestApproved'
  | 'requestRejected'
  | 'paymentRecorded';

/** `proposed`: a term a change request would add or move, not yet decided. */
export type UpdateTermStatus = ParticipationStatus | 'proposed';

export type UpdateTerm = {
  label: string;
  startDate: string;
  endDate: string;
  status: UpdateTermStatus;
};

/** One value a change request touches, as the participant reads it. */
export type UpdateChange = {
  label: string;
  original: string;
  proposed: string;
};

export type UpdatePayment = {
  /** The payment this message is about; only for `paymentRecorded`. */
  recorded: { amountMinor: number; receivedOn: string } | null;
  receivedMinor: number;
  /** Confirmed terms − payments: positive a debt, negative an overpayment. */
  balanceMinor: number;
  /** Null for a free event; a debt always has it. */
  bank: {
    prefix: string | null;
    number: string;
    bankCode: string;
    variableSymbol: string;
    /** Set once, from the first moment something was owed. */
    reminderAt: string | null;
  } | null;
};

/**
 * What the e-mail says, frozen in the transaction of the event. The link to
 * the app is not part of it: a token is issued only when the message is sent.
 */
export type ParticipantUpdatePayload = {
  reason: ParticipantUpdateReason;
  eventName: string;
  /** Full price of all selected terms at the time of the update; absent on older queued messages. */
  selectedPriceMinor?: number;
  organizer: { name: string; email: string | null; phone: string | null };
  /** The valid terms after the event. */
  terms: UpdateTerm[];
  /**
   * Only for `waitlistConfirmed`: the terms that got the freed place. Absent
   * on messages queued before it was recorded.
   */
  freedTerms?: UpdateTerm[];
  /** Only for `requestReceived`, kept apart from the valid terms. */
  proposedTerms: UpdateTerm[] | null;
  /** The values a change request touches; empty for every other event. */
  changes: UpdateChange[];
  payment: UpdatePayment;
  /** False when the contact e-mail is not the account's sign-in e-mail. */
  hasMagicLink: boolean;
};

/** Debt, overpayment or neither, from a balance. */
export const balanceKind = (
  balanceMinor: number,
): 'debt' | 'settled' | 'overpaid' =>
  balanceMinor > 0 ? 'debt' : balanceMinor < 0 ? 'overpaid' : 'settled';

/**
 * Whether the participant is told about a change they made themselves: only
 * when it moved what is owed (the other triggers have their own reasons).
 */
export const changedBalance = (before: number, after: number): boolean =>
  before !== after;

/** A term of the registration still counts when it is not released. */
export const isSelected = (term: { status: UpdateTermStatus }): boolean =>
  term.status !== 'cancelled';

const NOT_PROVIDED = 'Neuvedeno';

const GENDER_LABELS: Record<string, string> = {
  female: 'Žena',
  male: 'Muž',
  other: 'Jiná odpověď',
  undisclosed: 'Nechci uvést',
};
const TRANSPORT_LABELS: Record<string, string> = {
  own: 'Vlastní doprava',
  shared: 'Společná doprava',
};
const DIET_LABELS: Record<string, string> = {
  vegetarian: 'Vegetariánská',
  vegan: 'Veganská',
  gluten_free: 'Bezlepková',
  lactose_free: 'Bezlaktózová',
};
const FIELD_LABELS: Record<string, string> = {
  firstName: 'Jméno',
  lastName: 'Příjmení',
  phone: 'Telefon',
  gender: 'Pohlaví pro ubytování',
  genderOther: 'Vlastní odpověď',
};

const transportText =
  (direction: TransportDirection) =>
  (needs: ChangeNeeds): string => {
    const choice =
      direction === 'there' ? needs.transportThere : needs.transportBack;
    const note =
      direction === 'there'
        ? needs.transportThereNote
        : needs.transportBackNote;
    return (
      [choice ? (TRANSPORT_LABELS[choice] ?? choice) : '', note]
        .filter(Boolean)
        .join(' · ') || NOT_PROVIDED
    );
  };

const dietText = (needs: ChangeNeeds): string =>
  [
    needs.hasNoDietRestriction
      ? 'Bez omezení'
      : needs.diet.map((choice) => DIET_LABELS[choice] ?? choice).join(', '),
    needs.dietNote,
  ]
    .filter(Boolean)
    .join(' · ') || NOT_PROVIDED;

// Health details are sensitive and e-mail is not a safe place for them: the
// message says that they changed, and the text stays in the app (F10-1).
const HEALTH_GIVEN = 'Uvedeno (text je jen v aplikaci)';
const HEALTH_UPDATED =
  'Zdravotní údaje byly aktualizovány (text je jen v aplikaci)';

// The history keeps only how the note changed (#561), so a cleared note is
// reported as removed, without the text it had.
const HEALTH_ROWS: Record<HealthChange, UpdateChange> = {
  added: {
    label: 'Zdravotní omezení',
    original: NOT_PROVIDED,
    proposed: HEALTH_GIVEN,
  },
  changed: {
    label: 'Zdravotní omezení',
    original: HEALTH_GIVEN,
    proposed: HEALTH_UPDATED,
  },
  cleared: {
    label: 'Zdravotní omezení',
    original: 'Uvedeno',
    proposed: 'Smazáno',
  },
};

const TERM_STATUS_LABELS: Record<ParticipationStatus, string> = {
  confirmed: 'Potvrzeno',
  waitlisted: 'Náhradník',
  pending: 'Čeká na rozhodnutí organizátora',
  cancelled: 'Odhlášeno',
};

/**
 * The values of a stored change summary, in the words of the app. With
 * `withTerms` (the organizer's change, F10-1) also each term that changed
 * and the amount due.
 */
export const changedValues = (
  summary: Pick<ChangeSummary, 'values'> &
    Partial<
      Pick<
        ChangeSummary,
        'answers' | 'health' | 'terms' | 'original' | 'proposed'
      >
    > & {
      needs?: ChangeSummary['needs'];
    },
  { withTerms = false }: { withTerms?: boolean } = {},
): UpdateChange[] => {
  const text = (value: string | null): string => value ?? NOT_PROVIDED;
  const rows: UpdateChange[] = summary.values.map((value) => {
    if (value.field === 'gender') {
      const answer = (v: string | null): string =>
        v ? (GENDER_LABELS[v] ?? v) : NOT_PROVIDED;
      return {
        label: FIELD_LABELS.gender,
        original: answer(value.original),
        proposed: answer(value.proposed),
      };
    }
    return {
      label: FIELD_LABELS[value.field] ?? value.field,
      original: text(value.original),
      proposed: text(value.proposed),
    };
  });
  const needs = summary.needs;
  if (needs) {
    for (const [label, format] of [
      ['Doprava tam', transportText('there')],
      ['Doprava zpět', transportText('back')],
      ['Strava', dietText],
    ] as const) {
      const original = format(needs.original);
      const proposed = format(needs.proposed);
      if (original !== proposed) rows.push({ label, original, proposed });
    }
  }
  if (summary.health) rows.push({ ...HEALTH_ROWS[summary.health] });
  for (const answer of summary.answers ?? []) {
    rows.push({
      label: answer.question,
      original: answer.original?.label ?? NOT_PROVIDED,
      proposed: answer.proposed?.label ?? NOT_PROVIDED,
    });
  }
  if (!withTerms) return rows;
  const status = (value: ParticipationStatus | null): string =>
    value ? TERM_STATUS_LABELS[value] : 'Nepřihlášeno';
  for (const term of summary.terms ?? []) {
    if (term.original === term.proposed) continue;
    rows.push({
      label: `Termín ${term.label} (${formatDateRange(term.startDate, term.endDate)})`,
      original: status(term.original),
      proposed: status(term.proposed),
    });
  }
  if (
    summary.original &&
    summary.proposed &&
    summary.original.dueMinor !== summary.proposed.dueMinor
  ) {
    rows.push({
      label: 'Celkem k úhradě',
      original: formatMoney(summary.original.dueMinor),
      proposed: formatMoney(summary.proposed.dueMinor),
    });
  }
  return rows;
};

/**
 * A decision that gave a waitlisted term its place is the freed-place message;
 * every other decision (a batch or a single confirmation, a waitlisting) is
 * the evaluation result. The terms in the message carry each state.
 */
export const resultReason = (
  result: Pick<ResultEventPayload, 'decided'>,
): Extract<ParticipantUpdateReason, 'evaluation' | 'waitlistConfirmed'> =>
  result.decided.some(
    (term) => term.from === 'waitlisted' && term.to === 'confirmed',
  )
    ? 'waitlistConfirmed'
    : 'evaluation';
