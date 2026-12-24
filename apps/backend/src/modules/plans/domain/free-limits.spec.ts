import { entitlementAt } from '@/modules/plans/domain/entitlement';
import {
  eventLimitRefusal,
  participantLimitRefusal,
} from '@/modules/plans/domain/free-limits';

const now = new Date('2027-01-20T00:00:00Z');
const free = entitlementAt([], now);
const premium = entitlementAt(
  [
    {
      plan: 'monthly',
      startsAt: new Date('2027-01-15T00:00:00Z'),
      endsAt: new Date('2027-02-15T00:00:00Z'),
    },
  ],
  now,
);

describe('eventLimitRefusal', () => {
  it('allows the third event in Free and refuses the fourth', () => {
    expect(eventLimitRefusal(free, 2)).toBeNull();
    expect(eventLimitRefusal(free, 3)).toEqual({
      limit: 'events',
      used: 3,
      allowed: 3,
    });
  });

  it('never refuses with Premium', () => {
    expect(eventLimitRefusal(premium, 50)).toBeNull();
  });
});

describe('participantLimitRefusal', () => {
  it('allows the 25th person in Free and refuses the 26th', () => {
    expect(participantLimitRefusal(free, 24, 1)).toBeNull();
    expect(participantLimitRefusal(free, 25, 1)).toEqual({
      limit: 'confirmed_participants',
      used: 25,
      adding: 1,
      allowed: 25,
    });
  });

  it('refuses a batch that only goes over together', () => {
    expect(participantLimitRefusal(free, 23, 2)).toBeNull();
    expect(participantLimitRefusal(free, 24, 2)).toMatchObject({ adding: 2 });
  });

  it('allows confirming people already counted, even over the limit', () => {
    expect(participantLimitRefusal(free, 30, 0)).toBeNull();
  });

  it('never refuses with Premium', () => {
    expect(participantLimitRefusal(premium, 100, 10)).toBeNull();
  });
});
