import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { readApiError } from "@/lib/apiError"

import { planKeys } from "@/features/plans/api/planQueryOptions"
import type { PurchaseKind, PurchaseOption } from "@/features/plans/api/planSchemas"
import { PurchaseDetails } from "@/features/plans/components/PurchaseDetails"
import { useStartPurchase } from "@/features/plans/hooks/useStartPurchase"
import { returnSearch, type PlanReturn } from "@/features/plans/lib/planReturn"
import { PLAN_ADJECTIVES } from "@/features/plans/lib/plans"

const FAILED = "Nákup se nepodařilo potvrdit. Zkuste to prosím znovu."

const TRIGGER_LABELS: Record<PurchaseKind, (plan: string) => string> = {
  activation: (plan) => `Vybrat ${plan} předplatné`,
  renewal: () => "Obnovit předplatné",
  change: (plan) => `Změnit na ${plan} předplatné`,
}

const TITLES: Record<PurchaseKind, string> = {
  activation: "Souhrn předplatného",
  renewal: "Souhrn obnovení",
  change: "Souhrn změny předplatného",
}

type PurchaseSummaryDialogProps = {
  organizationId: string
  organizationName: string
  option: PurchaseOption
  from: PlanReturn
}

// The summary before the test payment. Opening and closing it stores nothing;
// „Pokračovat k platbě“ starts the purchase under the key of this opening, so
// a double click or a retry after a lost response is still one purchase.
export function PurchaseSummaryDialog({
  organizationId,
  organizationName,
  option,
  from,
}: PurchaseSummaryDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [submissionKey, setSubmissionKey] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  // Set synchronously: a fast double click can outrun `isPending`.
  const isSending = useRef(false)
  // Read after the request: a dialog closed meanwhile does not navigate.
  const isOpenNow = useRef(false)
  // The plan changed meanwhile: the options reload once the dialog closes,
  // so the card, and with it this dialog and its message, stays until then.
  const isStale = useRef(false)
  const start = useStartPurchase(organizationId)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const handleOpenChange = (isNowOpen: boolean) => {
    if (isNowOpen) setSubmissionKey(crypto.randomUUID())
    if (!isNowOpen && isStale.current) {
      isStale.current = false
      void queryClient.invalidateQueries({ queryKey: planKeys.all() })
    }
    isOpenNow.current = isNowOpen
    setIsOpen(isNowOpen)
    setFailure(null)
  }

  const handleSubmit = async () => {
    if (isSending.current) return
    isSending.current = true
    setFailure(null)
    try {
      const purchase = await start.mutateAsync({ plan: option.plan, submissionKey })
      if (!isOpenNow.current) return
      await navigate({
        to: ROUTES.planPurchase,
        params: { organizationId, purchaseId: purchase.id },
        search: returnSearch(from),
      })
    } catch (error) {
      const { code, message } = readApiError(error)
      if (code === "plan_change_scheduled") isStale.current = true
      setFailure(code && message ? message : FAILED)
    } finally {
      isSending.current = false
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          {TRIGGER_LABELS[option.kind](PLAN_ADJECTIVES[option.plan])}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TITLES[option.kind]}</DialogTitle>
          <DialogDescription>Testovací provoz: peníze se nestrhávají.</DialogDescription>
        </DialogHeader>
        <PurchaseDetails
          organizationName={organizationName}
          plan={option.plan}
          amountMinor={option.amountMinor}
          period={option}
        />
        {failure ? <FormError message={failure} /> : null}
        <DialogActions
          submitLabel="Pokračovat k platbě"
          isPending={start.isPending}
          onSubmit={handleSubmit}
        />
      </DialogContent>
    </Dialog>
  )
}
