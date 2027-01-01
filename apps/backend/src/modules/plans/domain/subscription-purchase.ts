import { SubscriptionPlan } from '@/generated/prisma/client';
import { periodEnd } from '@/modules/plans/domain/calendar-period';
import { SubscriptionPeriod } from '@/modules/plans/domain/entitlement';

export type PurchaseKind = 'activation' | 'renewal' | 'change';

export type NextPeriod =
  | { kind: PurchaseKind; plan: SubscriptionPlan; startsAt: Date; endsAt: Date }
  /** A change of plan is scheduled: nothing more can be bought until it starts. */
  | { kind: 'change_scheduled'; plan: SubscriptionPlan };

/**
 * A period of another plan that follows the paid time and has not started
 * yet. `periods` are those ending after `at`, oldest first.
 */
export function scheduledChange(
  periods: readonly SubscriptionPeriod[],
  at: Date,
): SubscriptionPeriod | null {
  for (let index = 1; index < periods.length; index += 1) {
    const period = periods[index];
    if (
      period.startsAt.getTime() > at.getTime() &&
      period.plan !== periods[index - 1].plan
    )
      return period;
  }
  return null;
}

/**
 * The period a purchase of `plan` paid at `at` adds, from the periods ending
 * after `at`, oldest first. A first activation, or one after the paid time
 * ended, starts at the payment. While paid time is still to run, a purchase
 * continues where it ends, so no paid time is lost: a renewal of the same
 * plan, or a change to the other one. Until a scheduled change starts, the
 * plan it replaces is neither renewed nor changed again.
 */
export function nextPeriod(
  periods: readonly SubscriptionPeriod[],
  plan: SubscriptionPlan,
  at: Date,
): NextPeriod {
  const latest = periods[periods.length - 1];
  if (!latest || latest.endsAt.getTime() <= at.getTime()) {
    return {
      kind: 'activation',
      plan,
      startsAt: at,
      endsAt: periodEnd(at, plan),
    };
  }
  if (scheduledChange(periods, at)) return { kind: 'change_scheduled', plan };
  return {
    kind: latest.plan === plan ? 'renewal' : 'change',
    plan,
    startsAt: latest.endsAt,
    endsAt: periodEnd(latest.endsAt, plan),
  };
}

/**
 * A succeeded purchase: an activation when its period starts at the payment,
 * otherwise a renewal or a change by the plan of the period it follows.
 */
export function kindOfStored(
  period: { plan: SubscriptionPlan; startsAt: Date },
  completedAt: Date,
  previousPlan: SubscriptionPlan | null,
): PurchaseKind {
  if (period.startsAt.getTime() <= completedAt.getTime()) return 'activation';
  return previousPlan === null || previousPlan === period.plan
    ? 'renewal'
    : 'change';
}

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
