import { SECTIONS } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { formatCalendarDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { ParticipantPaymentSummary } from "@/features/registrations/components/ParticipantPaymentSummary/ParticipantPaymentSummary"
import { DetailCard } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/DetailCard"
import { PaymentInstructionsList } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/PaymentsTab/PaymentInstructionsList"
import { SimulatedPaymentHistory } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/PaymentsTab/SimulatedPaymentHistory"
import { PaymentQrCard } from "@/features/registrations/components/PaymentQrCard"
import { paymentLinkUrl } from "@/features/registrations/lib/paymentLink"
import { paymentOverview } from "@/features/registrations/lib/paymentOverview"

type PaymentsTabProps = {
  registration: ParticipantRegistration
  hasConfirmedTerm: boolean
}

/** What to pay and how, with the payments received so far. */
export function PaymentsTab({ registration, hasConfirmedTerm }: PaymentsTabProps) {
  const payment = paymentOverview({
    terms: registration.terms,
    selectedPriceMinor: registration.selectedPriceMinor,
    amountDueMinor: registration.amountDueMinor,
    paidMinor: registration.paidMinor,
  })
  const isPaymentNeeded = payment.kind === "confirmed" && payment.remainingMinor > 0
  const paymentLink =
    !registration.isCancelled && registration.paymentLinkToken
      ? paymentLinkUrl(registration.paymentLinkToken)
      : null

  return (
    <section
      aria-label="Platba"
      className="min-w-0 space-y-4"
    >
      <DetailCard
        id={SECTIONS.payment}
        title="Platba"
        isSpaced
      >
        <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <ParticipantPaymentSummary
              terms={registration.terms}
              selectedPriceMinor={registration.selectedPriceMinor}
              amountDueMinor={registration.amountDueMinor}
              paidMinor={registration.paidMinor}
              instructions={registration.paymentInstructions}
              presentation="detail-card"
            />
          </div>
          {isPaymentNeeded && paymentLink ? (
            <Button
              className="w-full md:w-auto"
              asChild
            >
              <a href={paymentLink}>Otevřít platbu</a>
            </Button>
          ) : null}
        </div>

        {registration.paymentInstructions ? (
          <div className="grid min-w-0 gap-4 lg:grid-cols-3 lg:items-start">
            <PaymentInstructionsList instructions={registration.paymentInstructions} />
            {hasConfirmedTerm && paymentLink ? (
              <div className="min-w-0 pt-3 lg:pt-0">
                <PaymentQrCard
                  link={paymentLink}
                  presentation="payment-card"
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </DetailCard>

      <DetailCard
        id={SECTIONS.receivedPayments}
        title="Přijaté platby"
      >
        <SimulatedPaymentHistory
          payments={registration.payments.map((received) => ({
            id: received.id,
            date: formatCalendarDate(received.receivedOn),
            amount: formatCzk(received.amountMinor),
            isSimulated: received.source === "qr_link",
          }))}
        />
      </DetailCard>

      {registration.refunds.length > 0 ? (
        <DetailCard
          id="vratky"
          title="Vráceno"
        >
          <ul className="space-y-2 text-sm">
            {registration.refunds.map((refund) => (
              <li
                key={refund.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
              >
                <span className="text-muted-foreground">
                  {formatCalendarDate(refund.refundedOn)}
                </span>
                <span className="font-mono tabular-nums">{formatCzk(refund.amountMinor)}</span>
              </li>
            ))}
          </ul>
        </DetailCard>
      ) : null}
    </section>
  )
}
