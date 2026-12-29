import { useRef, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/PendingButton"
import { readApiError } from "@/lib/apiError"

import type { SubscriptionPlan } from "@/features/plans/api/planSchemas"
import { useStartPurchase } from "@/features/plans/hooks/useStartPurchase"
import { returnSearch, type PlanReturn } from "@/features/plans/lib/planReturn"

type RetryPurchaseButtonProps = {
  organizationId: string
  plan: SubscriptionPlan
  from: PlanReturn
}

// After a failed payment: the same plan again, as a new purchase. One key per
// failed result, so a double click or a lost response is still one purchase.
export function RetryPurchaseButton({ organizationId, plan, from }: RetryPurchaseButtonProps) {
  const [submissionKey] = useState(() => crypto.randomUUID())
  const isSending = useRef(false)
  const start = useStartPurchase(organizationId)
  const navigate = useNavigate()

  const handleRetry = async () => {
    if (isSending.current) return
    isSending.current = true
    try {
      const purchase = await start.mutateAsync({ plan, submissionKey })
      await navigate({
        to: ROUTES.planPurchase,
        params: { organizationId, purchaseId: purchase.id },
        search: returnSearch(from),
      })
    } catch (error) {
      const { code, message } = readApiError(error)
      toast.error(code && message ? message : "Platbu se nepodařilo zahájit znovu.")
    } finally {
      isSending.current = false
    }
  }

  return (
    <PendingButton
      size="sm"
      isPending={start.isPending}
      onClick={handleRetry}
    >
      Zkusit znovu
    </PendingButton>
  )
}
