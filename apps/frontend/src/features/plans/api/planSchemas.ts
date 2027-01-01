import { z } from "zod"

export const subscriptionPlanSchema = z.enum(["monthly", "yearly"])

export const premiumFeatureSchema = z.enum([
  "room_proposals",
  "transport_lists",
  "meal_reports",
  "economics",
])

/** A paid period `[startsAt, endsAt)`. */
export const subscriptionPeriodSchema = z.object({
  plan: subscriptionPlanSchema,
  startsAt: z.string(),
  endsAt: z.string(),
})

/** What the organization, or one of its events, may use now. */
export const entitlementSchema = z.object({
  tier: z.enum(["free", "premium"]),
  /** The period in force now; null in Free. */
  subscription: subscriptionPeriodSchema.nullable(),
  features: z.array(premiumFeatureSchema),
  limits: z
    .object({
      events: z.number().int().nonnegative(),
      confirmedParticipantsPerEvent: z.number().int().nonnegative(),
    })
    .nullable(),
  usage: z.object({
    events: z.number().int().nonnegative(),
    confirmedParticipants: z.number().int().nonnegative().optional(),
  }),
})

/**
 * An activation starts at the payment; a renewal of the same plan and a change
 * to the other one continue where the paid time ends.
 */
export const purchaseKindSchema = z.enum(["activation", "renewal", "change"])

/** A plan the organization can buy now, with the period it would add. */
export const purchaseOptionSchema = z.object({
  plan: subscriptionPlanSchema,
  amountMinor: z.number().int().positive(),
  kind: purchaseKindSchema,
  /** For an activation, the start if paid now. */
  startsAt: z.string(),
  endsAt: z.string(),
})

export const purchaseOptionsSchema = z.object({
  /** Where the paid time runs to without a gap, renewals included; null in Free. */
  paidUntil: z.string().nullable(),
  /** The other plan that follows the paid time, until it starts; nothing can be bought meanwhile. */
  scheduledChange: subscriptionPeriodSchema.nullable(),
  options: z.array(purchaseOptionSchema),
})

/** One confirmed activation, renewal or change with its test payment. */
export const subscriptionPurchaseSchema = z.object({
  id: z.string().uuid(),
  organizationId: z.string().uuid(),
  plan: subscriptionPlanSchema,
  amountMinor: z.number().int().positive(),
  status: z.enum(["pending", "succeeded", "failed"]),
  /**
   * The stored period once succeeded; while pending, the one a payment now
   * would add. Null when failed or no longer payable.
   */
  period: z
    .object({ kind: purchaseKindSchema, startsAt: z.string(), endsAt: z.string() })
    .nullable(),
  completedAt: z.string().nullable(),
})

export type SubscriptionPlan = z.infer<typeof subscriptionPlanSchema>
export type Entitlement = z.infer<typeof entitlementSchema>
export type PurchaseKind = z.infer<typeof purchaseKindSchema>
export type SubscriptionPeriod = z.infer<typeof subscriptionPeriodSchema>
export type PurchaseOption = z.infer<typeof purchaseOptionSchema>
export type PurchaseOptions = z.infer<typeof purchaseOptionsSchema>
export type SubscriptionPurchase = z.infer<typeof subscriptionPurchaseSchema>
export type PaymentOutcome = "succeeded" | "failed"
