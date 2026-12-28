import { useRef, useState } from "react"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatCzk } from "@/lib/money"

import { type RecordedRefund } from "@/features/registrations/api/registrationSchemas"
import { RefundForm } from "@/features/registrations/components/RegistrationRefunds/RefundForm"
import { useSaveRefund } from "@/features/registrations/hooks/useSaveRefund"
import {
  describeRefundError,
  type RefundSaveError,
} from "@/features/registrations/lib/refundErrors"

type RefundDialogProps = {
  organizationId: string
  eventId: string
  registrationId: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The recorded refund being corrected; absent records a new one. */
  refund?: RecordedRefund
  /** What the payments still hold, this refund's own amount included. */
  limitMinor: number
}

// Records a refund already made, or corrects one. It changes the evidence, not
// the bank transfer. The submission key belongs to the content: a retry of the
// same values reuses it, so a double click or a repeat after a lost answer
// records one refund; changed values get a new key.
export function RefundDialog({
  organizationId,
  eventId,
  registrationId,
  isOpen,
  onOpenChange,
  refund,
  limitMinor,
}: RefundDialogProps) {
  const [failure, setFailure] = useState<RefundSaveError | null>(null)
  const attempt = useRef<{ content: string; key: string } | null>(null)
  // Set synchronously: `isPending` only changes after a re-render, which a fast double click can outrun.
  const isSending = useRef(false)
  const save = useSaveRefund(organizationId, eventId, registrationId)

  const handleOpenChange = (isNowOpen: boolean) => {
    onOpenChange(isNowOpen)
    setFailure(null)
    attempt.current = null
  }

  const handleSubmit = async (values: {
    amountMinor: number
    refundedOn: string
    note: string | null
  }) => {
    if (isSending.current) return
    isSending.current = true
    setFailure(null)
    try {
      if (refund) {
        await save.mutateAsync({ kind: "update", refundId: refund.id, input: values })
      } else {
        const content = `${values.amountMinor}|${values.refundedOn}|${values.note ?? ""}`
        if (attempt.current?.content !== content) {
          attempt.current = { content, key: crypto.randomUUID() }
        }
        await save.mutateAsync({
          kind: "create",
          input: { submissionKey: attempt.current.key, ...values },
        })
      }
      onOpenChange(false)
      toast.success(
        refund
          ? `Vratka ${formatCzk(values.amountMinor)} upravena`
          : `Vratka ${formatCzk(values.amountMinor)} zaznamenána`,
      )
    } catch (error) {
      setFailure(describeRefundError(error))
    } finally {
      isSending.current = false
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{refund ? "Upravit vratku" : "Zaznamenat vratku"}</DialogTitle>
          <DialogDescription>
            Zapisuje se vratka, která už byla provedena. Peníze se přes aplikaci neposílají.
          </DialogDescription>
        </DialogHeader>
        <RefundForm
          initial={refund}
          limitMinor={limitMinor}
          isLoading={save.isPending}
          failure={failure}
          onSubmit={(values) => void handleSubmit(values)}
        />
      </DialogContent>
    </Dialog>
  )
}
