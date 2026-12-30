import {
  allows,
  entitlementAt,
  SubscriptionPeriod,
} from '@/modules/plans/domain/entitlement';
import {
  FREE_LIMITS,
  PREMIUM_FEATURES,
  SUBSCRIPTION_PRICES_MINOR,
} from '@/modules/plans/domain/plan-catalog';

const at = (iso: string): Date => new Date(iso);

const period = (
  plan: SubscriptionPeriod['plan'],
  startsAt: string,
  endsAt: string,
): SubscriptionPeriod => ({ plan, startsAt: at(startsAt), endsAt: at(endsAt) });

const monthly = period(
  'monthly',
  '2027-01-15T10:00:00Z',
  '2027-02-15T10:00:00Z',
);

describe('plan catalog', () => {
  it('has the final prices and the Free limits', () => {
    expect(SUBSCRIPTION_PRICES_MINOR).toEqual({
      monthly: 39_900,
      yearly: 159_900,
    });
    expect(FREE_LIMITS).toEqual({
      events: 3,
      confirmedParticipantsPerEvent: 25,
    });
  });
});

describe('entitlementAt', () => {
  it('is Free without a period, with the Free limits and no feature', () => {
    const entitlement = entitlementAt([], at('2027-01-20T00:00:00Z'));
    expect(entitlement).toEqual({
      tier: 'free',
      features: [],
      limits: FREE_LIMITS,
    });
    for (const feature of PREMIUM_FEATURES) {
      expect(allows(entitlement, feature)).toBe(false);
    }
  });

  it('includes the start and excludes the end of a period', () => {
    expect(entitlementAt([monthly], at('2027-01-15T10:00:00Z')).tier).toBe(
      'premium',
    );
    expect(entitlementAt([monthly], at('2027-02-15T09:59:59.999Z')).tier).toBe(
      'premium',
    );
    expect(entitlementAt([monthly], at('2027-02-15T10:00:00Z')).tier).toBe(
      'free',
    );
  });

  it('grants nothing for a future or an ended period', () => {
    expect(entitlementAt([monthly], at('2027-01-15T09:59:59.999Z')).tier).toBe(
      'free',
    );
    expect(entitlementAt([monthly], at('2027-03-01T00:00:00Z')).tier).toBe(
      'free',
    );
  });

  it('gives both plans the same features and no limits', () => {
    const yearly = period(
      'yearly',
      '2027-01-15T10:00:00Z',
      '2028-01-15T10:00:00Z',
    );
    const now = at('2027-01-20T00:00:00Z');
    const ofMonthly = entitlementAt([monthly], now);
    const ofYearly = entitlementAt([yearly], now);
    expect(ofMonthly.features).toEqual(PREMIUM_FEATURES);
    expect(ofYearly.features).toEqual(ofMonthly.features);
    expect(ofMonthly.limits).toBeNull();
    expect(ofYearly).toMatchObject({ tier: 'premium', subscription: yearly });
  });

  it('picks the period in force among past and scheduled ones', () => {
    const renewal = period(
      'yearly',
      '2027-02-15T10:00:00Z',
      '2028-02-15T10:00:00Z',
    );
    expect(
      entitlementAt([monthly, renewal], at('2027-02-15T10:00:00Z')),
    ).toMatchObject({ tier: 'premium', subscription: renewal });
  });
});
