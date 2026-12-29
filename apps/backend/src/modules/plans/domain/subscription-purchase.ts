import { SubscriptionPlan } from '@/generated/prisma/client';
import { periodEnd } from '@/modules/plans/domain/calendar-period';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';

export type PurchaseKind = 'activation' | 'renewal';

export type NextPeriod =
  | { kind: PurchaseKind; plan: SubscriptionPlan; startsAt: Date; endsAt: Date }
  /** The last stored period has another plan: a change of plan, not a renewal. */
  | { kind: 'plan_change'; plan: SubscriptionPlan };

/**
 * The period a purchase of `plan` paid at `at` adds. A first activation, or
 * one after the last period ended, starts at the payment. A renewal while a
 * period is still to run continues where the last one ends, so no paid time
 * is lost, and only renews that period's plan.
 */
export function nextPeriod(
  latest: SubscriptionPeriod | null,
  plan: SubscriptionPlan,
  at: Date,
): NextPeriod {
  if (latest && latest.endsAt.getTime() > at.getTime()) {
    if (latest.plan !== plan) return { kind: 'plan_change', plan };
    return {
      kind: 'renewal',
      plan,
      startsAt: latest.endsAt,
      endsAt: periodEnd(latest.endsAt, plan),
    };
  }
  return {
    kind: 'activation',
    plan,
    startsAt: at,
    endsAt: periodEnd(at, plan),
  };
}

/** A succeeded purchase renewed when its period starts after the payment. */
export const kindOfStored = (
  period: { startsAt: Date },
  completedAt: Date,
): PurchaseKind =>
  period.startsAt.getTime() > completedAt.getTime() ? 'renewal' : 'activation';

/** Where the organization's paid time runs to without a gap from `at`; null in Free. */
export function paidUntil(
  periods: readonly SubscriptionPeriod[],
  at: Date,
): Date | null {
  const sorted = [...periods].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
  let until: Date | null = null;
  for (const period of sorted) {
    const from = until ?? at;
    if (period.startsAt.getTime() > from.getTime()) {
      if (until) break;
      continue;
    }
    if (period.endsAt.getTime() > from.getTime()) until = period.endsAt;
  }
  return until;
}
