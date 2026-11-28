import { bedTotals, RoomBeds } from '@/modules/events/domain/event';
import { paymentState } from '@/modules/registrations/domain/managed-registration';
import {
  amountDueMinor,
  ParticipationStatus,
} from '@/modules/registrations/domain/registration';

/** One term of the event with its beds and saved room placements. */
export type OverviewTermInput = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  rooms: RoomBeds[];
  /** Registrations with a saved room in this term; a proposal is not saved. */
  placedRegistrationIds: readonly string[];
};

export type OverviewRegistrationInput = {
  id: string;
  terms: readonly {
    termId: string;
    status: ParticipationStatus;
    priceMinor: number;
  }[];
  /** Every payment recorded to the registration. */
  paidMinor: number;
};

export type EventOverviewInput = {
  /** By start. */
  terms: readonly OverviewTermInput[];
  registrations: readonly OverviewRegistrationInput[];
  pendingRequestCount: number;
};

export type TermOverview = {
  termId: string;
  label: string;
  startDate: string;
  endDate: string;
  confirmed: number;
  pending: number;
  waitlisted: number;
  baseBeds: number;
  extraBeds: number;
  /** Confirmed with a saved room. */
  placed: number;
  /** Confirmed without a saved room. */
  unplaced: number;
};

/** Správa akce → Přehled (F36): what the organizer orients by. */
export type EventOverview = {
  /** Registrations with at least one term not cancelled, each once. */
  peopleCount: number;
  /** Participations summed over the terms; one person can have several. */
  confirmedTotal: number;
  pendingTotal: number;
  waitlistedTotal: number;
  terms: TermOverview[];
  payments: {
    /** Everything recorded for the event, cancelled registrations included. */
    receivedMinor: number;
    /** The remaining debts of active registrations; overpayments don't offset them. */
    debtMinor: number;
    paidCount: number;
    partialCount: number;
    unpaidCount: number;
  };
  pendingRequestCount: number;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const eventOverview = (input: EventOverviewInput): EventOverview => {
  const active = input.registrations.filter((registration) =>
    registration.terms.some((term) => term.status !== 'cancelled'),
  );
  const statusOf = (registrationId: string, termId: string) =>
    active
      .find((registration) => registration.id === registrationId)
      ?.terms.find((term) => term.termId === termId)?.status;

  const terms = input.terms.map((term): TermOverview => {
    const statuses = active.flatMap((registration) =>
      registration.terms
        .filter((entry) => entry.termId === term.id)
        .map((entry) => entry.status),
    );
    const count = (status: ParticipationStatus) =>
      statuses.filter((entry) => entry === status).length;
    const confirmed = count('confirmed');
    // Only a confirmed participation's room counts as an assignment.
    const placed = new Set(
      term.placedRegistrationIds.filter(
        (id) => statusOf(id, term.id) === 'confirmed',
      ),
    ).size;
    const beds = bedTotals(term.rooms);
    return {
      termId: term.id,
      label: term.label,
      startDate: term.startDate,
      endDate: term.endDate,
      confirmed,
      pending: count('pending'),
      waitlisted: count('waitlisted'),
      baseBeds: beds.baseBeds,
      extraBeds: beds.extraBeds,
      placed,
      unplaced: confirmed - placed,
    };
  });

  const states = active.map((registration) => {
    const due = amountDueMinor([...registration.terms]);
    return {
      debt: Math.max(due - registration.paidMinor, 0),
      state: paymentState(due, registration.paidMinor),
    };
  });
  const countState = (...wanted: string[]) =>
    states.filter((entry) => wanted.includes(entry.state)).length;

  return {
    peopleCount: active.length,
    confirmedTotal: sum(terms.map((term) => term.confirmed)),
    pendingTotal: sum(terms.map((term) => term.pending)),
    waitlistedTotal: sum(terms.map((term) => term.waitlisted)),
    terms,
    payments: {
      receivedMinor: sum(
        input.registrations.map((registration) => registration.paidMinor),
      ),
      debtMinor: sum(states.map((entry) => entry.debt)),
      paidCount: countState('paid', 'overpaid'),
      partialCount: countState('partial'),
      unpaidCount: countState('unpaid'),
    },
    pendingRequestCount: input.pendingRequestCount,
  };
};
