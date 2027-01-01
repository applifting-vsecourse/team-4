import { formatCzk } from "@/lib/money"

import type { SubscriptionPlan } from "@/features/plans/api/planSchemas"

export const PLAN_NAMES: Record<SubscriptionPlan, string> = {
  monthly: "Premium měsíčně",
  yearly: "Premium ročně",
}

/** As in „Vybrat roční předplatné“. */
export const PLAN_ADJECTIVES: Record<SubscriptionPlan, string> = {
  monthly: "měsíční",
  yearly: "roční",
}

/**
 * The yearly price per month, as the price list shows it. It is only a
 * comparison: the whole year is paid at once.
 */
export const monthlyEquivalent = (plan: SubscriptionPlan, amountMinor: number) =>
  plan === "yearly" ? formatCzk(Math.round(amountMinor / 12)) : null
