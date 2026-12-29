import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { FormError } from "@/components/FormError"
import { PageSection } from "@/components/PageSection"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { readApiError } from "@/lib/apiError"
import { formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { planKeys } from "@/features/plans/api/planQueryOptions"
import type { PaymentOutcome, SubscriptionPurchase } from "@/features/plans/api/planSchemas"
import { PurchaseDetails } from "@/features/plans/components/PurchaseDetails"
import { TestPaymentNotice } from "@/features/plans/components/TestPaymentNotice"
import { usePayPurchase } from "@/features/plans/hooks/usePayPurchase"
import { returnSearch, type PlanReturn } from "@/features/plans/lib/planReturn"

const LOST = "Výsledek platby se nepodařilo zjistit."

type PaymentChoiceProps = {
  organizationId: string
  organizationName: string
  purchase: SubscriptionPurchase
  from: PlanReturn
}

// The test payment: the organizer picks how it ends. A lost response is
// answered by reading the purchase again, never by paying a second time.
export function PaymentChoice({
  organizationId,
  organizationName,
  purchase,
  from,
}: PaymentChoiceProps) {
  const pay = usePayPurchase(organizationId, purchase.id)
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const [sending, setSending] = useState<PaymentOutcome | null>(null)
  // Set synchronously: a fast double click can outrun `isPending`.
  const isSending = useRef(false)
  const purchaseKey = planKeys.purchase(organizationId, purchase.id)

  const handlePay = async (outcome: PaymentOutcome) => {
    if (isSending.current) return
    isSending.current = true
    setSending(outcome)
    setFailure(null)
    try {
      const result = await pay.mutateAsync(outcome)
      if (result.status === "succeeded" && result.period) {
        toast.success(`Předplatné platí do ${formatPragueDateTime(result.period.endsAt)}`)
      }
    } catch (error) {
      const { code, message } = readApiError(error)
      setFailure(code && message ? message : LOST)
      if (code) void queryClient.invalidateQueries({ queryKey: purchaseKey })
    } finally {
      isSending.current = false
      setSending(null)
    }
  }

  const checkResult = () => {
    setFailure(null)
    void queryClient.invalidateQueries({ queryKey: purchaseKey })
  }

  return (
    <PageSection title="Platba">
      <div className="max-w-3xl space-y-6">
        <TestPaymentNotice />
        <PurchaseDetails
          organizationName={organizationName}
          plan={purchase.plan}
          amountMinor={purchase.amountMinor}
          period={purchase.period}
        />
        {failure ? (
          <FormError
            message={failure}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={checkResult}
              >
                Zjistit výsledek
              </Button>
            }
          />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            asChild
            variant="ghost"
          >
            <Link
              to={ROUTES.organizationSettings}
              params={{ organizationId }}
              search={returnSearch(from)}
            >
              Zpět bez platby
            </Link>
          </Button>
          <PendingButton
            variant="outline"
            isPending={sending === "failed"}
            disabled={sending !== null}
            onClick={() => handlePay("failed")}
          >
            Odmítnout platbu
          </PendingButton>
          <PendingButton
            isPending={sending === "succeeded"}
            disabled={sending !== null}
            onClick={() => handlePay("succeeded")}
          >
            Zaplatit {formatCzk(purchase.amountMinor)}
          </PendingButton>
        </div>
      </div>
    </PageSection>
  )
}
