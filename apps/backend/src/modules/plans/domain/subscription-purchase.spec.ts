import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';
import {
  kindOfStored,
  nextPeriod,
  paidUntil,
  scheduledChange,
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

const running = period(
  'monthly',
  '2027-02-20T09:00:00.000Z',
  '2027-03-20T09:00:00.000Z',
);

describe('nextPeriod', () => {
  it('activates from the payment without a period', () => {
    expect(nextPeriod([], 'yearly', at)).toEqual({
      kind: 'activation',
      plan: 'yearly',
      startsAt: at,
      endsAt: new Date('2028-03-10T09:00:00.000Z'),
    });
  });

  it('renews a running plan from where it ends', () => {
    expect(nextPeriod([running], 'monthly', at)).toEqual({
      kind: 'renewal',
      plan: 'monthly',
      startsAt: new Date('2027-03-20T09:00:00.000Z'),
      endsAt: new Date('2027-04-20T08:00:00.000Z'),
    });
  });

  it('changes to the other plan from where the paid time ends', () => {
    expect(nextPeriod([running], 'yearly', at)).toEqual({
      kind: 'change',
      plan: 'yearly',
      startsAt: new Date('2027-03-20T09:00:00.000Z'),
      endsAt: new Date('2028-03-20T09:00:00.000Z'),
    });
  });

  it('changes after the renewals already paid', () => {
    const renewal = period(
      'monthly',
      '2027-03-20T09:00:00.000Z',
      '2027-04-20T08:00:00.000Z',
    );
    expect(nextPeriod([running, renewal], 'yearly', at)).toMatchObject({
      kind: 'change',
      startsAt: new Date('2027-04-20T08:00:00.000Z'),
    });
  });

  it('neither renews nor changes the plan again while a change is scheduled', () => {
    const change = period(
      'yearly',
      '2027-03-20T09:00:00.000Z',
      '2028-03-20T09:00:00.000Z',
    );
    for (const plan of ['monthly', 'yearly'] as const) {
      expect(nextPeriod([running, change], plan, at)).toEqual({
        kind: 'change_scheduled',
        plan,
      });
    }
  });

  it('renews or changes a changed plan once it started', () => {
    const changed = period(
      'yearly',
      '2027-03-01T09:00:00.000Z',
      '2028-03-01T09:00:00.000Z',
    );
    expect(nextPeriod([changed], 'yearly', at).kind).toBe('renewal');
    expect(nextPeriod([changed], 'monthly', at)).toMatchObject({
      kind: 'change',
      startsAt: new Date('2028-03-01T09:00:00.000Z'),
    });
  });
});

describe('scheduledChange', () => {
  const change = period(
    'yearly',
    '2027-03-20T09:00:00.000Z',
    '2028-03-20T09:00:00.000Z',
  );

  it('is the following period of another plan until it starts', () => {
    expect(scheduledChange([running, change], at)).toEqual(change);
    expect(
      scheduledChange([running, change], new Date('2027-03-20T08:59:59.999Z')),
    ).toEqual(change);
  });

  it('is gone from the moment the change starts', () => {
    const start = new Date('2027-03-20T09:00:00.000Z');
    expect(scheduledChange([change], start)).toBeNull();
    expect(nextPeriod([change], 'monthly', start).kind).toBe('change');
  });

  it('is null for a renewal of the same plan', () => {
    const renewal = period(
      'monthly',
      '2027-03-20T09:00:00.000Z',
      '2027-04-20T08:00:00.000Z',
    );
    expect(scheduledChange([running, renewal], at)).toBeNull();
  });
});

describe('kindOfStored', () => {
  const later = { plan: 'yearly' as const, startsAt: running.endsAt };

  it('is an activation when the period starts at the payment', () => {
    expect(kindOfStored({ plan: 'yearly', startsAt: at }, at, null)).toBe(
      'activation',
    );
  });

  it('is a renewal when it follows a period of the same plan', () => {
    expect(kindOfStored(later, at, 'yearly')).toBe('renewal');
  });

  it('is a change when it follows a period of the other plan', () => {
    expect(kindOfStored(later, at, 'monthly')).toBe('change');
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
