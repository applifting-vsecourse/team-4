import { SubscriptionPlan } from '@/generated/prisma/client';
import {
  FREE_LIMITS,
  FreeLimits,
  PREMIUM_FEATURES,
  PremiumFeature,
} from '@/modules/plans/domain/plan-catalog';

/** One stored paid period, `[startsAt, endsAt)`. */
export type SubscriptionPeriod = {
  plan: SubscriptionPlan;
  startsAt: Date;
  endsAt: Date;
};

/** What an organization, and so each of its events, may use at one moment. */
export type Entitlement =
  | { tier: 'free'; features: readonly PremiumFeature[]; limits: FreeLimits }
  | {
      tier: 'premium';
      subscription: SubscriptionPeriod;
      features: readonly PremiumFeature[];
      limits: null;
    };

const FREE: Entitlement = { tier: 'free', features: [], limits: FREE_LIMITS };

/** The period that covers `at`: a future or ended one grants nothing. */
export const coversAt = (period: SubscriptionPeriod, at: Date): boolean =>
  period.startsAt.getTime() <= at.getTime() &&
  at.getTime() < period.endsAt.getTime();

export function entitlementAt(
  periods: readonly SubscriptionPeriod[],
  at: Date,
): Entitlement {
  const current = periods.find((period) => coversAt(period, at));
  if (!current) return FREE;
  return {
    tier: 'premium',
    subscription: current,
    features: PREMIUM_FEATURES,
    limits: null,
  };
}

export const allows = (
  entitlement: Entitlement,
  feature: PremiumFeature,
): boolean => entitlement.features.includes(feature);
