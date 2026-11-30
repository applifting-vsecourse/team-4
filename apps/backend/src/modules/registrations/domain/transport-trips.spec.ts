import {
  staysOf,
  transportTrips,
  TripRegistration,
  TripTerm,
} from '@/modules/registrations/domain/transport-trips';

const T1: TripTerm = {
  id: 't1',
  label: 'Turnus 1',
  startDate: '2027-07-01',
  endDate: '2027-07-07',
};
// Starts the day after T1 ends: no free day, one stay.
const T2: TripTerm = {
  id: 't2',
  label: 'Turnus 2',
  startDate: '2027-07-08',
  endDate: '2027-07-14',
};
// A free day (15th) after T2: a separate stay.
const T3: TripTerm = {
  id: 't3',
  label: 'Turnus 3',
  startDate: '2027-07-16',
  endDate: '2027-07-22',
};

const registration = (
  id: string,
  confirmedTermIds: string[],
  overrides: Partial<TripRegistration> = {},
): TripRegistration => ({
  id,
  firstName: id,
  lastName: 'Nováková',
  phone: '+420777123456',
  confirmedTermIds,
  transportThere: 'shared',
  transportThereNote: '',
  transportBack: 'shared',
  transportBackNote: '',
  ...overrides,
});

const counts = (trip: { own: number; shared: number; unanswered: number }) => [
  trip.own,
  trip.shared,
  trip.unanswered,
];

describe('staysOf (S5-03)', () => {
  it('joins terms without a free day between them', () => {
    expect(staysOf([T2, T1]).map((stay) => stay.map((t) => t.id))).toEqual([
      ['t1', 't2'],
    ]);
  });

  it('keeps a stay apart after a free day', () => {
    expect(staysOf([T1, T3]).map((stay) => stay.map((t) => t.id))).toEqual([
      ['t1'],
      ['t3'],
    ]);
  });
});

describe('transportTrips (S5-03)', () => {
  it('counts a continuing stay once: arrival at the first term, departure at the last', () => {
    const [t1, t2] = transportTrips(
      [T1, T2],
      [registration('Anna', ['t1', 't2'])],
    );
    expect(counts(t1.there)).toEqual([0, 1, 0]);
    expect(counts(t1.back)).toEqual([0, 0, 0]);
    expect(counts(t2.there)).toEqual([0, 0, 0]);
    expect(counts(t2.back)).toEqual([0, 1, 0]);
    expect(t1.there.date).toBe('2027-07-01');
    expect(t2.back.date).toBe('2027-07-14');
  });

  it('uses the same choice for each separate stay', () => {
    const trips = transportTrips(
      [T1, T2, T3],
      [registration('Eva', ['t1', 't3'], { transportBack: 'own' })],
    );
    const [t1, , t3] = trips;
    expect(counts(t1.there)).toEqual([0, 1, 0]);
    expect(counts(t1.back)).toEqual([1, 0, 0]);
    expect(counts(t3.there)).toEqual([0, 1, 0]);
    expect(counts(t3.back)).toEqual([1, 0, 0]);
  });

  it('lists the shared travellers by surname with the note of the direction', () => {
    const [t1] = transportTrips(
      [T1],
      [
        registration('Petr', ['t1'], {
          lastName: 'Svoboda',
          transportThereNote: 'Nastupuje v Brně',
        }),
        registration('Jana', ['t1'], { lastName: 'Čermáková' }),
        registration('Olga', ['t1'], { transportThere: 'own' }),
      ],
    );
    expect(t1.there.travellers.map((t) => [t.lastName, t.note])).toEqual([
      ['Čermáková', ''],
      ['Svoboda', 'Nastupuje v Brně'],
    ]);
    expect(counts(t1.there)).toEqual([1, 2, 0]);
  });

  it('counts a registration from before transport was asked apart', () => {
    const [t1] = transportTrips(
      [T1],
      [
        registration('Old', ['t1'], {
          transportThere: null,
          transportBack: null,
        }),
      ],
    );
    expect(counts(t1.there)).toEqual([0, 0, 1]);
    expect(t1.there.travellers).toEqual([]);
  });

  it('leaves out terms that are not confirmed', () => {
    const [t1] = transportTrips([T1], [registration('Pending', [])]);
    expect(counts(t1.there)).toEqual([0, 0, 0]);
  });
});
