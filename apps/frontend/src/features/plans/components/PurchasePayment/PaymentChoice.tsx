import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { FormError } from "@/components/FormError"
import { Notice } from "@/components/Notice"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { readApiError } from "@/lib/apiError"
import { formatCzk } from "@/lib/money"

import { planKeys, purchaseQueryOptions } from "@/features/plans/api/planQueryOptions"
import type { PaymentOutcome, SubscriptionPurchase } from "@/features/plans/api/planSchemas"
import { PurchaseDetails } from "@/features/plans/components/PurchaseDetails"
import { TestPaymentNotice } from "@/features/plans/components/TestPaymentNotice"
import { usePayPurchase } from "@/features/plans/hooks/usePayPurchase"
import { returnSearch, type PlanReturn } from "@/features/plans/lib/planReturn"

const LOST = "Výsledek platby se nepodařilo zjistit."

/** A refusal with the server's reason, a lost answer, or a check that found nothing paid. */
type Feedback = { kind: "refused"; message: string } | { kind: "lost" } | { kind: "notPaid" }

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
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [sending, setSending] = useState<PaymentOutcome | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  // Set synchronously: a fast double click can outrun `isPending`.
  const isSending = useRef(false)

  const handlePay = async (outcome: PaymentOutcome) => {
    if (isSending.current) return
    isSending.current = true
    setSending(outcome)
    setFeedback(null)
    try {
      await pay.mutateAsync(outcome)
    } catch (error) {
      const { code, message } = readApiError(error)
      if (code && message) {
        setFeedback({ kind: "refused", message })
        void queryClient.invalidateQueries({
          queryKey: planKeys.purchase(organizationId, purchase.id),
        })
      } else {
        setFeedback({ kind: "lost" })
      }
    } finally {
      isSending.current = false
      setSending(null)
    }
  }

  // A completed purchase replaces this view with its result; a pending one
  // says that nothing was paid, so paying again is safe.
  const checkResult = async () => {
    setIsChecking(true)
    try {
      const current = await queryClient.fetchQuery({
        ...purchaseQueryOptions(organizationId, purchase.id),
        staleTime: 0,
      })
      setFeedback(current.status === "pending" ? { kind: "notPaid" } : null)
    } catch {
      setFeedback({ kind: "lost" })
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <Card>
      <CardContent>
        <div className="space-y-6">
          <TestPaymentNotice />
          <PurchaseDetails
            organizationName={organizationName}
            plan={purchase.plan}
            amountMinor={purchase.amountMinor}
            period={purchase.period}
            layout="grid"
          />
          {feedback?.kind === "lost" ? (
            <FormError
              message={LOST}
              action={
                <PendingButton
                  variant="outline"
                  size="sm"
                  isPending={isChecking}
                  onClick={checkResult}
                >
                  Zjistit výsledek
                </PendingButton>
              }
            />
          ) : null}
          {feedback?.kind === "refused" ? <FormError message={feedback.message} /> : null}
          {feedback?.kind === "notPaid" ? (
            <Notice
              tone="info"
              role="status"
              title="Platba zatím neproběhla. Můžete ji provést znovu."
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              asChild
              variant="outline"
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
      </CardContent>
    </Card>
  )
}
