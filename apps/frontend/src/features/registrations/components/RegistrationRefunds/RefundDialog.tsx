import { useRef, useState } from "react"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useSubmissionKey } from "@/hooks/useSubmissionKey"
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
// the bank transfer. One opening records at most one refund, also when the
// values are corrected after a lost answer.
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
  const submissionKey = useSubmissionKey(isOpen)
  // Set synchronously: `isPending` only changes after a re-render, which a fast double click can outrun.
  const isSending = useRef(false)
  const save = useSaveRefund(organizationId, eventId, registrationId)

  const handleOpenChange = (isNowOpen: boolean) => {
    // A save in progress is answered before the dialog can close.
    if (save.isPending) return
    onOpenChange(isNowOpen)
    setFailure(null)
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
        await save.mutateAsync({
          kind: "create",
          input: { submissionKey, ...values },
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
