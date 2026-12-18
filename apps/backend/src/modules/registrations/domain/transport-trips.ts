import {
  TransportChoice,
  TransportDirection,
} from '@/modules/registrations/domain/registration-needs';

/** A term of the event, dates as YYYY-MM-DD. */
export type TripTerm = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
};

/** A registration with its confirmed terms and transport each way. */
export type TripRegistration = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  confirmedTermIds: readonly string[];
  transportThere: TransportChoice | null;
  transportThereNote: string;
  transportBack: TransportChoice | null;
  transportBackNote: string;
};

/** A traveller marked as boarded on one journey: its term, direction and date. */
export type TripBoarding = {
  registrationId: string;
  termId: string;
  direction: TransportDirection;
  tripDate: string;
};

export type Traveller = {
  registrationId: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** The note for this direction; "" is none. */
  note: string;
  /** Marked as boarded on exactly this journey. */
  isBoarded: boolean;
};

/** One journey of a term: everyone arriving at its start or leaving at its end. */
export type Trip = {
  /** The day of the journey: the term's start there, its end back. */
  date: string;
  own: number;
  shared: number;
  /** Registered before transport was asked (S5-03). */
  unanswered: number;
  /** Travelling by the shared transport, by surname. */
  travellers: Traveller[];
};

export type TermTrips = TripTerm & { there: Trip; back: Trip };

const nextDay = (date: string): string => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
};

/**
 * Confirmed terms without a free calendar day between them, joined into one
 * stay (S5-03). Each stay has one arrival, at the start of its first term,
 * and one departure, at the end of its last; there are no journeys between
 * its terms.
 */
export const staysOf = (terms: readonly TripTerm[]): TripTerm[][] => {
  const stays: TripTerm[][] = [];
  const sorted = [...terms].sort(
    (a, b) =>
      a.startDate.localeCompare(b.startDate) ||
      a.endDate.localeCompare(b.endDate),
  );
  let end = '';
  for (const term of sorted) {
    const current = stays[stays.length - 1];
    if (current && term.startDate <= nextDay(end)) {
      current.push(term);
      if (term.endDate > end) end = term.endDate;
    } else {
      stays.push([term]);
      end = term.endDate;
    }
  }
  return stays;
};

/** The term a stay arrives at and the one it leaves from. */
const endsOf = (stay: TripTerm[]): { first: TripTerm; last: TripTerm } => ({
  first: stay[0],
  last: stay.reduce((latest, term) =>
    term.endDate > latest.endDate ? term : latest,
  ),
});

const boardingKey = (boarding: TripBoarding): string =>
  [
    boarding.termId,
    boarding.direction,
    boarding.tripDate,
    boarding.registrationId,
  ].join('|');

/**
 * Správa akce → Doprava (S5-03): per term and direction, who travels and how.
 * The same choice holds for every separate stay of a registration. A boarding
 * counts only for someone on the journey's list and only on the journey it
 * was marked on (S6-02); any other is left out.
 */
export const transportTrips = (
  terms: readonly TripTerm[],
  registrations: readonly TripRegistration[],
  boardings: readonly TripBoarding[] = [],
): TermTrips[] => {
  const boarded = new Set(boardings.map(boardingKey));
  const isBoarded = (
    term: TripTerm,
    direction: TransportDirection,
    registrationId: string,
  ): boolean =>
    boarded.has(
      boardingKey({
        termId: term.id,
        direction,
        tripDate: direction === 'there' ? term.startDate : term.endDate,
        registrationId,
      }),
    );
  const trips = new Map(
    terms.map((term) => [
      term.id,
      {
        there: emptyTrip(term.startDate),
        back: emptyTrip(term.endDate),
      },
    ]),
  );
  const byId = new Map(terms.map((term) => [term.id, term]));
  for (const registration of registrations) {
    const confirmed = registration.confirmedTermIds.flatMap((id) => {
      const term = byId.get(id);
      return term ? [term] : [];
    });
    for (const stay of staysOf(confirmed)) {
      const { first, last } = endsOf(stay);
      add(
        trips.get(first.id)!.there,
        registration,
        'there',
        isBoarded(first, 'there', registration.id),
      );
      add(
        trips.get(last.id)!.back,
        registration,
        'back',
        isBoarded(last, 'back', registration.id),
      );
    }
  }
  return terms.map((term) => {
    const { there, back } = trips.get(term.id)!;
    return { ...term, there: sorted(there), back: sorted(back) };
  });
};

const emptyTrip = (date: string): Trip => ({
  date,
  own: 0,
  shared: 0,
  unanswered: 0,
  travellers: [],
});

const add = (
  trip: Trip,
  registration: TripRegistration,
  direction: TransportDirection,
  isBoarded: boolean,
): void => {
  const choice =
    direction === 'there'
      ? registration.transportThere
      : registration.transportBack;
  if (choice === 'own') trip.own += 1;
  else if (choice === null) trip.unanswered += 1;
  else {
    trip.shared += 1;
    trip.travellers.push({
      registrationId: registration.id,
      firstName: registration.firstName,
      lastName: registration.lastName,
      phone: registration.phone,
      note:
        direction === 'there'
          ? registration.transportThereNote
          : registration.transportBackNote,
      isBoarded,
    });
  }
};

const collator = new Intl.Collator('cs');

const sorted = (trip: Trip): Trip => ({
  ...trip,
  travellers: [...trip.travellers].sort(
    (a, b) =>
      collator.compare(a.lastName, b.lastName) ||
      collator.compare(a.firstName, b.firstName),
  ),
});

/**
 * Whether the registration is on the shared list of the journey as it is
 * now: the term and direction, on the same date (S6-02).
 */
export const travelsOn = (
  trips: readonly TermTrips[],
  boarding: TripBoarding,
): boolean => {
  const trip = trips.find((term) => term.id === boarding.termId)?.[
    boarding.direction
  ];
  return (
    trip?.date === boarding.tripDate &&
    trip.travellers.some(
      (traveller) => traveller.registrationId === boarding.registrationId,
    )
  );
};
