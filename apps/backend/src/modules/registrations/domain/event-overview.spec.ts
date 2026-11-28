import {
  eventOverview,
  EventOverviewInput,
  OverviewRegistrationInput,
  OverviewTermInput,
} from '@/modules/registrations/domain/event-overview';

const term = (
  id: string,
  overrides: Partial<OverviewTermInput> = {},
): OverviewTermInput => ({
  id,
  label: `Turnus ${id}`,
  startDate: '2027-07-01',
  endDate: '2027-07-07',
  rooms: [],
  placedRegistrationIds: [],
  ...overrides,
});

const registration = (
  id: string,
  terms: OverviewRegistrationInput['terms'],
  paidMinor = 0,
): OverviewRegistrationInput => ({ id, terms, paidMinor });

const overview = (input: Partial<EventOverviewInput>) =>
  eventOverview({
    terms: [],
    registrations: [],
    pendingRequestCount: 0,
    ...input,
  });

describe('eventOverview (F36)', () => {
  it('shows zeros for an event without registrations', () => {
    expect(overview({ terms: [term('1')] })).toEqual({
      peopleCount: 0,
      confirmedTotal: 0,
      pendingTotal: 0,
      waitlistedTotal: 0,
      terms: [
        {
          termId: '1',
          label: 'Turnus 1',
          startDate: '2027-07-01',
          endDate: '2027-07-07',
          confirmed: 0,
          pending: 0,
          waitlisted: 0,
          baseBeds: 0,
          extraBeds: 0,
          placed: 0,
          unplaced: 0,
        },
      ],
      payments: {
        receivedMinor: 0,
        debtMinor: 0,
        paidCount: 0,
        partialCount: 0,
        unpaidCount: 0,
      },
      pendingRequestCount: 0,
    });
  });

  it('counts a person confirmed on two terms once, with two participations and a room only where saved', () => {
    const result = overview({
      terms: [term('1', { placedRegistrationIds: ['anna'] }), term('2')],
      registrations: [
        registration('anna', [
          { termId: '1', status: 'confirmed', priceMinor: 100_000 },
          { termId: '2', status: 'confirmed', priceMinor: 100_000 },
        ]),
      ],
    });
    expect(result.peopleCount).toBe(1);
    expect(result.confirmedTotal).toBe(2);
    expect(
      result.terms.map(({ placed, unplaced }) => ({ placed, unplaced })),
    ).toEqual([
      { placed: 1, unplaced: 0 },
      { placed: 0, unplaced: 1 },
    ]);
  });

  it('separates the states per term and leaves cancelled ones and fully cancelled registrations out', () => {
    const result = overview({
      terms: [term('1'), term('2')],
      registrations: [
        registration('a', [
          { termId: '1', status: 'pending', priceMinor: 0 },
          { termId: '2', status: 'cancelled', priceMinor: 0 },
        ]),
        registration('b', [
          { termId: '1', status: 'waitlisted', priceMinor: 0 },
          { termId: '2', status: 'waitlisted', priceMinor: 0 },
        ]),
        registration('gone', [
          { termId: '1', status: 'cancelled', priceMinor: 0 },
        ]),
      ],
    });
    expect(result.peopleCount).toBe(2);
    expect(
      result.terms.map(({ confirmed, pending, waitlisted }) => ({
        confirmed,
        pending,
        waitlisted,
      })),
    ).toEqual([
      { confirmed: 0, pending: 1, waitlisted: 1 },
      { confirmed: 0, pending: 0, waitlisted: 1 },
    ]);
    expect(result.pendingTotal).toBe(1);
    expect(result.waitlistedTotal).toBe(2);
  });

  it('counts the beds of available rooms, extra beds apart', () => {
    const [result] = overview({
      terms: [
        term('1', {
          rooms: [
            { isAvailable: true, baseBeds: 4, extraBeds: 1 },
            { isAvailable: true, baseBeds: 3, extraBeds: 0 },
            { isAvailable: false, baseBeds: 6, extraBeds: 2 },
          ],
        }),
      ],
    }).terms;
    expect(result).toMatchObject({ baseBeds: 7, extraBeds: 1 });
  });

  it('does not count a room kept by a participation that is no longer confirmed', () => {
    const [result] = overview({
      terms: [term('1', { placedRegistrationIds: ['a'] })],
      registrations: [
        registration('a', [
          { termId: '1', status: 'waitlisted', priceMinor: 0 },
        ]),
      ],
    }).terms;
    expect(result).toMatchObject({ confirmed: 0, placed: 0, unplaced: 0 });
  });

  it('does not let an overpayment reduce another registration’s debt', () => {
    const { payments } = overview({
      terms: [term('1')],
      registrations: [
        registration(
          'anna',
          [{ termId: '1', status: 'confirmed', priceMinor: 250_000 }],
          0,
        ),
        registration(
          'petr',
          [{ termId: '1', status: 'confirmed', priceMinor: 100_000 }],
          150_000,
        ),
      ],
    });
    expect(payments.debtMinor).toBe(250_000);
    expect(payments).toMatchObject({ paidCount: 1, unpaidCount: 1 });
  });

  it('receives the payments of a cancelled registration without counting it', () => {
    const result = overview({
      terms: [term('1')],
      registrations: [
        registration(
          'active',
          [{ termId: '1', status: 'confirmed', priceMinor: 300_000 }],
          100_000,
        ),
        registration(
          'cancelled',
          [{ termId: '1', status: 'cancelled', priceMinor: 300_000 }],
          200_000,
        ),
      ],
    });
    expect(result.peopleCount).toBe(1);
    expect(result.payments).toEqual({
      receivedMinor: 300_000,
      debtMinor: 200_000,
      paidCount: 0,
      partialCount: 1,
      unpaidCount: 0,
    });
  });

  it('leaves a registration with nothing due out of the payment states', () => {
    const { payments } = overview({
      terms: [term('1')],
      registrations: [
        registration('a', [
          { termId: '1', status: 'pending', priceMinor: 100_000 },
        ]),
      ],
    });
    expect(payments).toMatchObject({
      debtMinor: 0,
      paidCount: 0,
      partialCount: 0,
      unpaidCount: 0,
    });
  });
});
