import {
  calendarDays,
  isCalendarDate,
  MAX_TERM_DAYS,
} from '@/modules/events/domain/calendar-date';

const days = (startDate: string, endDate: string) =>
  calendarDays({ startDate, endDate });

describe('calendarDays', () => {
  it('counts the same day as one day', () => {
    expect(days('2027-07-01', '2027-07-01')).toBe(1);
  });

  it('counts both end days', () => {
    expect(days('2027-07-01', '2027-07-07')).toBe(7);
  });

  it('allows 366 days in a leap year and refuses 367', () => {
    expect(days('2028-01-01', '2028-12-31')).toBe(MAX_TERM_DAYS);
    expect(days('2028-01-01', '2029-01-01')).toBe(MAX_TERM_DAYS + 1);
  });

  it('counts a common year as 365 days', () => {
    expect(days('2027-01-01', '2027-12-31')).toBe(365);
    expect(days('2027-01-01', '2028-01-01')).toBe(366);
  });

  it('is not shifted by a daylight-saving change', () => {
    expect(days('2027-03-27', '2027-03-29')).toBe(3);
    expect(days('2027-10-30', '2027-11-01')).toBe(3);
    expect(days('2027-03-01', '2027-10-31')).toBe(245);
  });
});

describe('isCalendarDate', () => {
  it.each(['2027-07-01', '2028-02-29', '9999-12-31'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each([
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-1-1',
    'x',
    '',
  ])('refuses %s', (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});
