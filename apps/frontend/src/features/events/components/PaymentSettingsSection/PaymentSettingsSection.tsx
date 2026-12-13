import { useState } from "react"
import { toast } from "sonner"

import { Notice } from "@/components/Notice"
import { Card, CardContent } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { readApiError } from "@/lib/apiError"

import { type EventDetail } from "@/features/events/api/eventSchemas"
import { type PaymentSettings } from "@/features/events/api/paymentSettingsSchemas"
import { useUpdatePaymentSettings } from "@/features/events/components/PaymentSettingsSection/hooks/useUpdatePaymentSettings"
import {
  PaymentSettingsForm,
  toFormValues,
  type PaymentFieldError,
} from "@/features/events/components/PaymentSettingsSection/PaymentSettingsForm"
import { useRefreshEvent } from "@/features/events/hooks/useEventMutations"

const FIELDS: PaymentFieldError["field"][] = [
  "bankAccountPrefix",
  "bankAccountNumber",
  "bankCode",
  "paymentReminderDays",
]

type PaymentSettingsSectionProps = {
  organizationId: string
  event: EventDetail
}

// Payment card of the event settings. Unlike the terms it stays editable after
// registration has been opened.
export function PaymentSettingsSection({ organizationId, event }: PaymentSettingsSectionProps) {
  const update = useUpdatePaymentSettings(organizationId, event.id)
  const refreshEvent = useRefreshEvent(organizationId, event.id)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const isFree = event.terms.length > 0 && event.terms.every((term) => term.priceMinor === 0)
  const [fieldError, setFieldError] = useState<PaymentFieldError | null>(null)

  const handleSubmit = async (settings: PaymentSettings) => {
    setErrorMessage(null)
    setFieldError(null)
    try {
      await update.mutateAsync(settings)
      toast.success("Platební nastavení bylo uloženo.")
    } catch (error) {
      const apiError = readApiError(error)
      const field = FIELDS.find((name) => name === apiError.field)
      if (apiError.status === 400 && field && apiError.message) {
        setFieldError({ field, message: apiError.message })
      } else if (apiError.status === 404) {
        await refreshEvent()
        setErrorMessage("Záznam není dostupný.")
      } else {
        setErrorMessage("Platební nastavení se nepodařilo uložit. Zkuste to prosím znovu.")
      }
    }
  }

  return (
    <CollapsibleSection
      headingId="payments-heading"
      title="Platební údaje"
      alwaysOpen
    >
      <Card>
        <CardContent className="space-y-4">
          {event.paymentSettings === null ? (
            isFree ? (
              <Notice
                tone="info"
                title="Bezplatná akce nepotřebuje platební nastavení"
              >
                Všechny termíny stojí 0 Kč, přihlašování lze otevřít bez bankovního účtu. Jakmile
                bude některý termín zpoplatněn, bude nastavení potřeba.
              </Notice>
            ) : (
              <Notice
                tone="warning"
                title="Bez platebního nastavení nelze otevřít přihlašování"
              />
            )
          ) : null}
          <PaymentSettingsForm
            initialValues={toFormValues(event.paymentSettings)}
            isLoading={update.isPending}
            errorMessage={errorMessage}
            fieldError={fieldError}
            onSubmit={handleSubmit}
          />
          <Notice
            tone="info"
            title="Změna platí jen pro nové přihlášky"
          >
            Přihlášky, které už akce přijala, si ponechávají původní účet, počet dní i datum
            připomenutí platby.
          </Notice>
        </CardContent>
      </Card>
    </CollapsibleSection>
  )
}
