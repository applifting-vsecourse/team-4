import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { planKeys, planPath } from "@/features/plans/api/planQueryOptions"
import { subscriptionPurchaseSchema, type PaymentOutcome } from "@/features/plans/api/planSchemas"

/**
 * The test payment of a pending purchase. Sending it again answers with the
 * stored result, so a lost response never pays twice. A success refreshes
 * everything that depends on the plan, the organization's events included.
 */
export function usePayPurchase(organizationId: string, purchaseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (outcome: PaymentOutcome) =>
      subscriptionPurchaseSchema.parse(
        await api
          .post(`${planPath(organizationId)}/purchases/${purchaseId}/payment`, {
            json: { outcome },
          })
          .json(),
      ),
    onSuccess: (purchase) => {
      queryClient.setQueryData(planKeys.purchase(organizationId, purchaseId), purchase)
      if (purchase.status === "succeeded") {
        void queryClient.invalidateQueries({ queryKey: planKeys.all() })
      }
    },
  })
}
