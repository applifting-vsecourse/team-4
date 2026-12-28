import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Money } from "@/components/Money"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { formatPragueDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"

// The remaining amount is the figure that decides what the organizer does
// next (G); the rest of the money and the received payments follow it.
export function RegistrationPayment({ registration }: { registration: RegistrationDetail }) {
  const hasObligation = registration.paymentState !== "none"
  const isOverpaid = registration.balanceMinor < 0

  return (
    <section
      aria-label="Platba"
      className="space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        {hasObligation ? (
          <dl>
            <dt className="text-sm text-muted-foreground">
              {isOverpaid ? "Přeplatek" : "Zbývá zaplatit"}
            </dt>
            <dd className="font-mono text-h2">{formatCzk(Math.abs(registration.balanceMinor))}</dd>
          </dl>
        ) : null}
        <PaymentStateBadge state={registration.paymentState} />
      </div>
      <DefinitionList>
        {hasObligation ? (
          <DefinitionRow label="Celkem k úhradě">
            <Money minor={registration.amountDueMinor} />
          </DefinitionRow>
        ) : null}
        <DefinitionRow label="Zaplaceno">
          <Money minor={registration.paidMinor} />
        </DefinitionRow>
        {registration.reminderAt ? (
          <DefinitionRow label="Datum připomenutí platby">
            {formatPragueDate(registration.reminderAt)}
          </DefinitionRow>
        ) : null}
        {registration.variableSymbol ? (
          <DefinitionRow label="Variabilní symbol">
            <span className="font-mono">{registration.variableSymbol}</span>
          </DefinitionRow>
        ) : null}
      </DefinitionList>
    </section>
  )
}
