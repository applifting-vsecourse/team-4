import { useState } from "react"
import { IconPlus } from "@tabler/icons-react"
import { toast } from "sonner"

import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCalendarDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"
import { type RecordedRefund } from "@/features/registrations/api/registrationSchemas"
import { RefundDialog } from "@/features/registrations/components/RegistrationRefunds/RefundDialog"
import { RefundsTable } from "@/features/registrations/components/RegistrationRefunds/RefundsTable"
import { useSaveRefund } from "@/features/registrations/hooks/useSaveRefund"
import { describeRefundError, refundableMinor } from "@/features/registrations/lib/refundErrors"

type RegistrationRefundsProps = {
  organizationId: string
  eventId: string
  registration: RegistrationDetail
}

// Vratky already made to the participant. Recording, correcting and removing
// change the evidence only, and stay available without Premium.
export function RegistrationRefunds({
  organizationId,
  eventId,
  registration,
}: RegistrationRefundsProps) {
  const [dialog, setDialog] = useState<{ refund?: RecordedRefund } | null>(null)
  const [removing, setRemoving] = useState<RecordedRefund | null>(null)
  const [removalError, setRemovalError] = useState<string | null>(null)
  const remove = useSaveRefund(organizationId, eventId, registration.id)
  const left = refundableMinor(registration)
  const refunds = [...registration.refunds].sort(
    (a, b) => b.refundedOn.localeCompare(a.refundedOn) || b.id.localeCompare(a.id),
  )
  const hasPayments = registration.payments.length > 0

  const confirmRemoval = async () => {
    if (!removing) return
    setRemovalError(null)
    try {
      await remove.mutateAsync({ kind: "delete", refundId: removing.id })
      setRemoving(null)
      toast.success(`Vratka ${formatCzk(removing.amountMinor)} odstraněna`)
    } catch (error) {
      setRemovalError(describeRefundError(error).message)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Vratky</CardTitle>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {left <= 0 ? (
              <p className="text-sm text-muted-foreground">
                {hasPayments
                  ? "Všechny přijaté platby jsou vrácené."
                  : "Bez přijaté platby nelze evidovat vratku."}
              </p>
            ) : null}
            <Button
              variant="outline"
              disabled={left <= 0}
              onClick={() => setDialog({})}
            >
              <IconPlus />
              Zaznamenat vratku
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {refunds.length === 0 ? (
          <p className="text-sm text-muted-foreground">Zatím nebyla zaznamenána žádná vratka.</p>
        ) : (
          <RefundsTable
            refunds={refunds}
            onEdit={(refund) => setDialog({ refund })}
            onDelete={(refund) => {
              setRemovalError(null)
              setRemoving(refund)
            }}
          />
        )}
      </CardContent>
      {dialog ? (
        <RefundDialog
          organizationId={organizationId}
          eventId={eventId}
          registrationId={registration.id}
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) setDialog(null)
          }}
          refund={dialog.refund}
          limitMinor={left + (dialog.refund?.amountMinor ?? 0)}
        />
      ) : null}
      <ConfirmDeleteDialog
        isOpen={removing !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setRemoving(null)
        }}
        title={
          removing
            ? `Odstranit vratku ${formatCzk(removing.amountMinor)} z ${formatCalendarDate(removing.refundedOn)}?`
            : "Odstranit vratku?"
        }
        consequence="Odstraní se jen záznam, ne skutečně provedený převod. Zůstatek přihlášky se vrátí o tuto částku."
        errorMessage={removalError}
        isDeleting={remove.isPending}
        onConfirm={confirmRemoval}
      />
    </Card>
  )
}
