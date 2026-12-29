import { periodEnd } from '@/modules/plans/domain/calendar-period';

const iso = (date: Date): string => date.toISOString();

describe('periodEnd', () => {
  it('ends a month later on the same day and time in Prague', () => {
    // 10:00 CET.
    expect(
      iso(periodEnd(new Date('2027-01-15T09:00:00.000Z'), 'monthly')),
    ).toBe('2027-02-15T09:00:00.000Z');
  });

  it('ends a year later on the same day and time', () => {
    expect(iso(periodEnd(new Date('2027-01-15T09:00:00.000Z'), 'yearly'))).toBe(
      '2028-01-15T09:00:00.000Z',
    );
  });

  it('keeps the local time across the change to summer time', () => {
    // 10:00 CET on 15 March is 10:00 CEST on 15 April.
    expect(
      iso(periodEnd(new Date('2027-03-15T09:00:00.000Z'), 'monthly')),
    ).toBe('2027-04-15T08:00:00.000Z');
  });

  it('keeps the local time across the change to winter time', () => {
    // 10:00 CEST on 15 October is 10:00 CET on 15 November.
    expect(
      iso(periodEnd(new Date('2027-10-15T08:00:00.000Z'), 'monthly')),
    ).toBe('2027-11-15T09:00:00.000Z');
  });

  it('takes the last day of a shorter month', () => {
    // 31 January 12:00 CET → 28 February 2027.
    expect(
      iso(periodEnd(new Date('2027-01-31T11:00:00.000Z'), 'monthly')),
    ).toBe('2027-02-28T11:00:00.000Z');
  });

  it('takes 29 February in a leap year', () => {
    expect(
      iso(periodEnd(new Date('2028-01-31T11:00:00.000Z'), 'monthly')),
    ).toBe('2028-02-29T11:00:00.000Z');
  });

  it('takes 28 February a year after 29 February', () => {
    expect(iso(periodEnd(new Date('2028-02-29T11:00:00.000Z'), 'yearly'))).toBe(
      '2029-02-28T11:00:00.000Z',
    );
  });

  it('counts the month from its local day near midnight', () => {
    // 31 March 00:30 CEST, still 30 March in UTC, ends on 30 April 00:30 CEST,
    // not on 1 May as a month counted in UTC would.
    expect(
      iso(periodEnd(new Date('2027-03-30T22:30:00.000Z'), 'monthly')),
    ).toBe('2027-04-29T22:30:00.000Z');
  });

  it('moves a time the clock skips forward by the skipped hour', () => {
    // 28 February 02:30 CET; on 28 March 2027 the clock jumps from 02:00 to 03:00.
    expect(
      iso(periodEnd(new Date('2027-02-28T01:30:00.000Z'), 'monthly')),
    ).toBe('2027-03-28T01:30:00.000Z');
  });

  it('keeps the offset of the start for a time shown twice', () => {
    // 31 October 2026 02:30 CET; 31 October 2027 shows 02:30 in CEST and CET.
    expect(iso(periodEnd(new Date('2026-10-31T01:30:00.000Z'), 'yearly'))).toBe(
      '2027-10-31T01:30:00.000Z',
    );
  });

  it('keeps the milliseconds', () => {
    expect(
      iso(periodEnd(new Date('2027-01-15T09:00:00.123Z'), 'monthly')),
    ).toBe('2027-02-15T09:00:00.123Z');
  });
});
