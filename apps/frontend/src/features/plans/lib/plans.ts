import { formatCzk } from "@/lib/money"

import type { SubscriptionPlan } from "@/features/plans/api/planSchemas"

export const PLAN_NAMES: Record<SubscriptionPlan, string> = {
  monthly: "Premium měsíčně",
  yearly: "Premium ročně",
}

/**
 * The yearly price per month, as the price list shows it. It is only a
 * comparison: the whole year is paid at once.
 */
export const monthlyEquivalent = (plan: SubscriptionPlan, amountMinor: number) =>
  plan === "yearly" ? formatCzk(Math.round(amountMinor / 12)) : null
