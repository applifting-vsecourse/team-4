import {
  entitlementSchema,
  purchaseOptionsSchema,
  subscriptionPurchaseSchema,
  type Entitlement,
  type PurchaseOptions,
  type SubscriptionPurchase,
} from "@/features/plans/api/planSchemas"

// Preview data, parsed with the API schemas so it can't drift from the contract.

/** The first organization of the organizations fixtures. */
const ORGANIZATION_ID = "0190c0de-0000-7000-8000-000000000201"

const PREMIUM_FEATURES = ["room_proposals", "transport_lists", "meal_reports", "economics"]

export const FREE_PLAN: Entitlement = entitlementSchema.parse({
  tier: "free",
  subscription: null,
  features: [],
  limits: { events: 3, confirmedParticipantsPerEvent: 25 },
  usage: { events: 1 },
})

export const PREMIUM_PLAN: Entitlement = entitlementSchema.parse({
  tier: "premium",
  subscription: {
    plan: "monthly",
    startsAt: "2026-12-15T09:30:00.000Z",
    endsAt: "2027-01-15T09:30:00.000Z",
  },
  features: PREMIUM_FEATURES,
  limits: null,
  usage: { events: 1 },
})

export const FREE_OPTIONS: PurchaseOptions = purchaseOptionsSchema.parse({
  paidUntil: null,
  scheduledChange: null,
  options: [
    {
      plan: "monthly",
      amountMinor: 39_900,
      kind: "activation",
      startsAt: "2026-12-29T10:15:00.000Z",
      endsAt: "2027-01-29T10:15:00.000Z",
    },
    {
      plan: "yearly",
      amountMinor: 159_900,
      kind: "activation",
      startsAt: "2026-12-29T10:15:00.000Z",
      endsAt: "2027-12-29T10:15:00.000Z",
    },
  ],
})

/** A running monthly subscription: its renewal and the change to yearly, from where it ends. */
export const PREMIUM_OPTIONS: PurchaseOptions = purchaseOptionsSchema.parse({
  paidUntil: "2027-01-15T09:30:00.000Z",
  scheduledChange: null,
  options: [
    {
      plan: "monthly",
      amountMinor: 39_900,
      kind: "renewal",
      startsAt: "2027-01-15T09:30:00.000Z",
      endsAt: "2027-02-15T09:30:00.000Z",
    },
    {
      plan: "yearly",
      amountMinor: 159_900,
      kind: "change",
      startsAt: "2027-01-15T09:30:00.000Z",
      endsAt: "2028-01-15T09:30:00.000Z",
    },
  ],
})

/** Monthly runs and yearly follows it: nothing can be bought until yearly starts. */
export const SCHEDULED_CHANGE_OPTIONS: PurchaseOptions = purchaseOptionsSchema.parse({
  paidUntil: "2028-01-15T09:30:00.000Z",
  scheduledChange: {
    plan: "yearly",
    startsAt: "2027-01-15T09:30:00.000Z",
    endsAt: "2028-01-15T09:30:00.000Z",
  },
  options: [],
})

export const PENDING_PURCHASE: SubscriptionPurchase = subscriptionPurchaseSchema.parse({
  id: "0190c0de-0000-7000-8000-000000000901",
  organizationId: ORGANIZATION_ID,
  plan: "yearly",
  amountMinor: 159_900,
  status: "pending",
  period: {
    kind: "activation",
    startsAt: "2026-12-29T10:15:00.000Z",
    endsAt: "2027-12-29T10:15:00.000Z",
  },
  completedAt: null,
})

export const SUCCEEDED_PURCHASE: SubscriptionPurchase = subscriptionPurchaseSchema.parse({
  ...PENDING_PURCHASE,
  status: "succeeded",
  completedAt: "2026-12-29T10:15:00.000Z",
})

export const FAILED_PURCHASE: SubscriptionPurchase = subscriptionPurchaseSchema.parse({
  ...PENDING_PURCHASE,
  status: "failed",
  period: null,
  completedAt: "2026-12-29T10:15:00.000Z",
})

/** Another plan started meanwhile: the purchase can no longer be paid. */
export const UNPAYABLE_PURCHASE: SubscriptionPurchase = subscriptionPurchaseSchema.parse({
  ...PENDING_PURCHASE,
  period: null,
})
