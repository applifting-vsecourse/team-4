// Calendar dates (`yyyy-MM-dd`) without time or zone, stored as Postgres
// `date`. Prisma reads a `date` as midnight UTC, so the conversion stays in UTC
// and a date never shifts by a day (data-model.md §3.4).

export const toDate = (value: string): Date =>
  new Date(`${value}T00:00:00.000Z`);

export const fromDate = (value: Date): string =>
  value.toISOString().slice(0, 10);

/** A real calendar day in the `yyyy-MM-dd` form; `2027-02-30` is not one. */
export const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = toDate(value);
  return !Number.isNaN(day.getTime()) && fromDate(day) === value;
};

export type DateRange = { startDate: string; endDate: string };

/** Both ends are inclusive: 1.–7. and 7.–10. overlap, 1.–7. and 8.–10. do not. */
export const rangesOverlap = (a: DateRange, b: DateRange): boolean =>
  a.startDate <= b.endDate && b.startDate <= a.endDate;

/** The longest term, counted in calendar days with both end days included. */
export const MAX_TERM_DAYS = 366;

const DAY_MS = 86_400_000;

/**
 * Calendar days of a range, both ends included; one day for the same date.
 * Computed on UTC midnights, so a daylight-saving change never adds or drops one.
 */
export const calendarDays = (range: DateRange): number =>
  Math.round(
    (toDate(range.endDate).getTime() - toDate(range.startDate).getTime()) /
      DAY_MS,
  ) + 1;
