import { useSuspenseQuery } from "@tanstack/react-query"

import { purchaseQueryOptions } from "@/features/plans/api/planQueryOptions"
import { PaymentChoice } from "@/features/plans/components/PurchasePayment/PaymentChoice"
import { PurchaseResult } from "@/features/plans/components/PurchasePayment/PurchaseResult"
import type { PlanReturn } from "@/features/plans/lib/planReturn"

type PurchasePaymentProps = {
  organizationId: string
  organizationName: string
  purchaseId: string
  from: PlanReturn
}

/**
 * The test payment of one purchase. It reads the purchase on every visit, so
 * a refresh, Back or a second tab shows the stored result instead of paying
 * again.
 */
export function PurchasePayment({
  organizationId,
  organizationName,
  purchaseId,
  from,
}: PurchasePaymentProps) {
  const { data: purchase } = useSuspenseQuery(purchaseQueryOptions(organizationId, purchaseId))

  if (purchase.status === "pending" && purchase.period) {
    return (
      <PaymentChoice
        organizationId={organizationId}
        organizationName={organizationName}
        purchase={purchase}
        from={from}
      />
    )
  }
  return (
    <PurchaseResult
      organizationId={organizationId}
      purchase={purchase}
      from={from}
    />
  )
}
