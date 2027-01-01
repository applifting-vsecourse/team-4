import { http, HttpResponse } from "msw"

import { env } from "@/config/env"

import type {
  Entitlement,
  PurchaseOptions,
  SubscriptionPurchase,
} from "@/features/plans/api/planSchemas"
import {
  FREE_OPTIONS,
  FREE_PLAN,
  PENDING_PURCHASE,
  PREMIUM_OPTIONS,
  PREMIUM_PLAN,
  SCHEDULED_CHANGE_OPTIONS,
} from "@/features/plans/fixtures/plans"

// MSW handlers for Tarif a platby. Install with `msw.use(...)` in a story's
// `beforeEach`.

const PLAN = `${env.VITE_API_URL}/organizations/:organizationId/plan`

/**
 * A backend that keeps its purchases: confirming the summary starts one, its
 * payment completes it once and a later read returns the stored result.
 */
const purchases = (offered: PurchaseOptions, initial: SubscriptionPurchase[] = []) => {
  const stored = new Map(initial.map((purchase) => [purchase.id, purchase]))
  let next = 0
  return [
    http.post(`${PLAN}/purchases`, async ({ request }) => {
      const { plan } = (await request.json()) as { plan: SubscriptionPurchase["plan"] }
      const option = offered.options.find((item) => item.plan === plan)
      const purchase: SubscriptionPurchase = {
        ...PENDING_PURCHASE,
        id: `0190c0de-0000-7000-8000-0000000009${String(50 + next++)}`,
        plan,
        amountMinor: option?.amountMinor ?? PENDING_PURCHASE.amountMinor,
        period: option
          ? { kind: option.kind, startsAt: option.startsAt, endsAt: option.endsAt }
          : PENDING_PURCHASE.period,
      }
      stored.set(purchase.id, purchase)
      return HttpResponse.json(purchase, { status: 201 })
    }),
    http.get(`${PLAN}/purchases/:purchaseId`, ({ params }) => {
      const purchase = stored.get(String(params.purchaseId))
      return purchase
        ? HttpResponse.json(purchase)
        : HttpResponse.json({ message: "Záznam není dostupný" }, { status: 404 })
    }),
    http.post(`${PLAN}/purchases/:purchaseId/payment`, async ({ params, request }) => {
      const purchase = stored.get(String(params.purchaseId))
      if (!purchase) return HttpResponse.json({ message: "Not Found" }, { status: 404 })
      if (purchase.status !== "pending") return HttpResponse.json(purchase)
      const { outcome } = (await request.json()) as { outcome: "succeeded" | "failed" }
      const completed: SubscriptionPurchase = {
        ...purchase,
        status: outcome,
        period: outcome === "succeeded" ? purchase.period : null,
        completedAt: "2026-12-29T10:15:00.000Z",
      }
      stored.set(purchase.id, completed)
      return HttpResponse.json(completed)
    }),
  ]
}

const EVENT_PLAN = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId/plan`

export const planHandlers = {
  /** What an event may use; Premium unless a story says otherwise. */
  event: (plan: Entitlement = PREMIUM_PLAN) => [
    http.get(EVENT_PLAN, () => HttpResponse.json(plan)),
  ],
  /** An organization in Free that can activate either plan. */
  free: (initial?: SubscriptionPurchase[]) => [
    http.get(PLAN, () => HttpResponse.json(FREE_PLAN)),
    http.get(`${PLAN}/options`, () => HttpResponse.json(FREE_OPTIONS)),
    ...purchases(FREE_OPTIONS, initial),
  ],
  /** A running monthly subscription that can be renewed or changed to yearly. */
  premium: (initial?: SubscriptionPurchase[]) => [
    http.get(PLAN, () => HttpResponse.json(PREMIUM_PLAN)),
    http.get(`${PLAN}/options`, () => HttpResponse.json(PREMIUM_OPTIONS)),
    ...purchases(PREMIUM_OPTIONS, initial),
  ],
  /** Monthly runs with a change to yearly scheduled after it. */
  changeScheduled: () => [
    http.get(PLAN, () => HttpResponse.json(PREMIUM_PLAN)),
    http.get(`${PLAN}/options`, () => HttpResponse.json(SCHEDULED_CHANGE_OPTIONS)),
    ...purchases(SCHEDULED_CHANGE_OPTIONS),
  ],
}
