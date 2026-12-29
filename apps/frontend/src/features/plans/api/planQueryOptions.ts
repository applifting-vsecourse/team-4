import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import {
  entitlementSchema,
  purchaseOptionsSchema,
  subscriptionPurchaseSchema,
} from "@/features/plans/api/planSchemas"

export const planPath = (organizationId: string) => `organizations/${organizationId}/plan`

// The plan's queries share one root, so a succeeded payment refreshes them all;
// a query that depends on the plan, such as an event's, belongs under it.
export const planKeys = {
  all: () => ["plans"] as const,
  organization: (organizationId: string) =>
    [...planKeys.all(), "organization", organizationId] as const,
  event: (organizationId: string, eventId: string) =>
    [...planKeys.all(), "event", organizationId, eventId] as const,
  options: (organizationId: string) => [...planKeys.all(), "options", organizationId] as const,
  purchase: (organizationId: string, purchaseId: string) =>
    [...planKeys.all(), "purchase", organizationId, purchaseId] as const,
}

export const organizationPlanQueryOptions = (organizationId: string) =>
  queryOptions({
    queryKey: planKeys.organization(organizationId),
    queryFn: async () => entitlementSchema.parse(await api.get(planPath(organizationId)).json()),
  })

/** What the event may use now; an event follows its organization's plan. */
export const eventPlanQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: planKeys.event(organizationId, eventId),
    queryFn: async () =>
      entitlementSchema.parse(
        await api.get(`organizations/${organizationId}/events/${eventId}/plan`).json(),
      ),
  })

export const purchaseOptionsQueryOptions = (organizationId: string) =>
  queryOptions({
    queryKey: planKeys.options(organizationId),
    queryFn: async () =>
      purchaseOptionsSchema.parse(await api.get(`${planPath(organizationId)}/options`).json()),
  })

export const purchaseQueryOptions = (organizationId: string, purchaseId: string) =>
  queryOptions({
    queryKey: planKeys.purchase(organizationId, purchaseId),
    queryFn: async () =>
      subscriptionPurchaseSchema.parse(
        await api.get(`${planPath(organizationId)}/purchases/${purchaseId}`).json(),
      ),
  })
