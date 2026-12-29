import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import {
  entitlementSchema,
  purchaseOptionsSchema,
  subscriptionPurchaseSchema,
} from "@/features/plans/api/planSchemas"

export const planPath = (organizationId: string) => `organizations/${organizationId}/plan`

// Everything that depends on the organization's plan sits under one root, so a
// succeeded payment refreshes the organization, its events and the options.
export const planKeys = {
  all: () => ["plans"] as const,
  organization: (organizationId: string) =>
    [...planKeys.all(), "organization", organizationId] as const,
  options: (organizationId: string) => [...planKeys.all(), "options", organizationId] as const,
  purchase: (organizationId: string, purchaseId: string) =>
    [...planKeys.all(), "purchase", organizationId, purchaseId] as const,
}

export const organizationPlanQueryOptions = (organizationId: string) =>
  queryOptions({
    queryKey: planKeys.organization(organizationId),
    queryFn: async () => entitlementSchema.parse(await api.get(planPath(organizationId)).json()),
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
