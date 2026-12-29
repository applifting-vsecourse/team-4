import { useEffect, useRef } from "react"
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
  const isPayable = purchase.status === "pending" && purchase.period !== null
  const wasPayable = useRef(false)
  const result = useRef<HTMLDivElement>(null)

  // The focused payment button leaves with the choice: keyboard and screen
  // reader users continue at the result instead of the top of the page.
  useEffect(() => {
    if (isPayable) wasPayable.current = true
    else if (wasPayable.current) result.current?.focus()
  }, [isPayable])

  if (isPayable) {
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
    <div
      ref={result}
      tabIndex={-1}
      className="outline-none"
    >
      <PurchaseResult
        organizationId={organizationId}
        organizationName={organizationName}
        purchase={purchase}
        from={from}
      />
    </div>
  )
}
