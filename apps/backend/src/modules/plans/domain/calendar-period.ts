import { SubscriptionPlan } from '@/generated/prisma/client';

/** Periods follow the organizer's calendar, not a fixed number of days. */
const ZONE = 'Europe/Prague';

const DAY_MS = 24 * 60 * 60 * 1000;

type WallTime = {
  year: number;
  /** 1–12. */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const wallFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

function wallTimeOf(instant: number): WallTime {
  const parts = Object.fromEntries(
    wallFormat
      .formatToParts(new Date(instant))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  );
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

const asUtc = (wall: WallTime): number =>
  Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
  );

/** How far Prague is ahead of UTC at the instant, in ms (whole seconds). */
const offsetAt = (instant: number): number => {
  const whole = instant - (((instant % 1000) + 1000) % 1000);
  return asUtc(wallTimeOf(whole)) - whole;
};

const isSameWallTime = (a: WallTime, b: WallTime): boolean =>
  a.year === b.year &&
  a.month === b.month &&
  a.day === b.day &&
  a.hour === b.hour &&
  a.minute === b.minute &&
  a.second === b.second;

/**
 * The instant Prague shows `wall`. A time the clock skips in spring moves
 * forward by the skipped hour; a time shown twice in autumn keeps the offset
 * of `preferredOffset` when it can, else takes the earlier instant.
 */
function instantOf(wall: WallTime, preferredOffset: number): number {
  const naive = asUtc(wall);
  const offsetBefore = offsetAt(naive - DAY_MS);
  const offsets = [...new Set([offsetBefore, offsetAt(naive + DAY_MS)])];
  const shown = offsets
    .map((offset) => ({ offset, instant: naive - offset }))
    .filter(({ instant }) => isSameWallTime(wallTimeOf(instant), wall));
  if (shown.length === 0) return naive - offsetBefore;
  const preferred = shown.find(({ offset }) => offset === preferredOffset);
  return (preferred ?? shown.reduce((a, b) => (a.instant < b.instant ? a : b)))
    .instant;
}

const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const MONTHS: Record<SubscriptionPlan, number> = { monthly: 1, yearly: 12 };

/**
 * The exclusive end of a period starting at `start`: one calendar month or
 * year later on the same day and time in Prague. A day the target month lacks
 * (31 January + 1 month, 29 February + 1 year) becomes its last day.
 */
export function periodEnd(start: Date, plan: SubscriptionPlan): Date {
  const instant = start.getTime();
  const wall = wallTimeOf(instant);
  const months = wall.month - 1 + MONTHS[plan];
  const year = wall.year + Math.floor(months / 12);
  const month = (months % 12) + 1;
  const target: WallTime = {
    ...wall,
    year,
    month,
    day: Math.min(wall.day, daysInMonth(year, month)),
  };
  const milliseconds = ((instant % 1000) + 1000) % 1000;
  return new Date(instantOf(target, offsetAt(instant)) + milliseconds);
}
