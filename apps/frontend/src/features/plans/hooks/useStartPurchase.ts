import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { planKeys, planPath } from "@/features/plans/api/planQueryOptions"
import { subscriptionPurchaseSchema, type SubscriptionPlan } from "@/features/plans/api/planSchemas"

/**
 * Confirms the summary: a pending purchase to pay. The caller keeps one key
 * per summary, so a double click or a retry returns the same purchase.
 */
export function useStartPurchase(organizationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { plan: SubscriptionPlan; submissionKey: string }) =>
      subscriptionPurchaseSchema.parse(
        await api.post(`${planPath(organizationId)}/purchases`, { json: input }).json(),
      ),
    onSuccess: (purchase) => {
      queryClient.setQueryData(planKeys.purchase(organizationId, purchase.id), purchase)
    },
  })
}
