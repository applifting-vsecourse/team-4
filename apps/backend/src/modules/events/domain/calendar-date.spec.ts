import {
  calendarDays,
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
