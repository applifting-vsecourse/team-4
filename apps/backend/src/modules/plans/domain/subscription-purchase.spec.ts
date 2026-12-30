import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import {
  kindOfStored,
  nextPeriod,
  paidUntil,
} from '@/modules/plans/domain/subscription-purchase';

const at = new Date('2027-03-10T09:00:00.000Z');

const period = (
  plan: SubscriptionPeriod['plan'],
  startsAt: string,
  endsAt: string,
): SubscriptionPeriod => ({
  plan,
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
});

describe('nextPeriod', () => {
  it('activates from the payment without a period', () => {
    expect(nextPeriod(null, 'yearly', at)).toEqual({
      kind: 'activation',
      plan: 'yearly',
      startsAt: at,
      endsAt: new Date('2028-03-10T09:00:00.000Z'),
    });
  });

  it('activates from the payment after the last period ended', () => {
    const ended = period(
      'monthly',
      '2027-01-01T09:00:00.000Z',
      '2027-02-01T09:00:00.000Z',
    );
    expect(nextPeriod(ended, 'monthly', at)).toMatchObject({
      kind: 'activation',
      startsAt: at,
    });
  });

  it('renews a running plan from where it ends', () => {
    const running = period(
      'monthly',
      '2027-02-20T09:00:00.000Z',
      '2027-03-20T09:00:00.000Z',
    );
    expect(nextPeriod(running, 'monthly', at)).toEqual({
      kind: 'renewal',
      plan: 'monthly',
      startsAt: new Date('2027-03-20T09:00:00.000Z'),
      endsAt: new Date('2027-04-20T08:00:00.000Z'),
    });
  });

  it('treats a period ending exactly now as ended', () => {
    const ending = period(
      'monthly',
      '2027-02-10T09:00:00.000Z',
      at.toISOString(),
    );
    expect(nextPeriod(ending, 'yearly', at).kind).toBe('activation');
  });

  it('refuses another plan while a period is to run', () => {
    const running = period(
      'monthly',
      '2027-02-20T09:00:00.000Z',
      '2027-03-20T09:00:00.000Z',
    );
    expect(nextPeriod(running, 'yearly', at)).toEqual({
      kind: 'plan_change',
      plan: 'yearly',
    });
  });
});

describe('kindOfStored', () => {
  it('is a renewal when the period starts after the payment', () => {
    expect(
      kindOfStored({ startsAt: new Date('2027-03-20T09:00:00.000Z') }, at),
    ).toBe('renewal');
  });

  it('is an activation when the period starts at the payment', () => {
    expect(kindOfStored({ startsAt: at }, at)).toBe('activation');
  });
});

describe('paidUntil', () => {
  it('is null in Free', () => {
    expect(paidUntil([], at)).toBeNull();
  });

  it('runs through renewals that follow without a gap', () => {
    expect(
      paidUntil(
        [
          period(
            'monthly',
            '2027-03-20T09:00:00.000Z',
            '2027-04-20T08:00:00.000Z',
          ),
          period(
            'monthly',
            '2027-02-20T09:00:00.000Z',
            '2027-03-20T09:00:00.000Z',
          ),
        ],
        at,
      ),
    ).toEqual(new Date('2027-04-20T08:00:00.000Z'));
  });

  it('stops at a gap', () => {
    expect(
      paidUntil(
        [
          period(
            'monthly',
            '2027-02-20T09:00:00.000Z',
            '2027-03-20T09:00:00.000Z',
          ),
          period(
            'monthly',
            '2027-03-25T09:00:00.000Z',
            '2027-04-25T08:00:00.000Z',
          ),
        ],
        at,
      ),
    ).toEqual(new Date('2027-03-20T09:00:00.000Z'));
  });

  it('is null when only a later period is stored', () => {
    expect(
      paidUntil(
        [
          period(
            'monthly',
            '2027-03-25T09:00:00.000Z',
            '2027-04-25T08:00:00.000Z',
          ),
        ],
        at,
      ),
    ).toBeNull();
  });
});
