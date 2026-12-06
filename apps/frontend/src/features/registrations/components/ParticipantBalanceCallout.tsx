import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { paymentOverview } from "@/features/registrations/lib/paymentOverview"

// The money that needs the participant's attention, at the top of the own
// registration (S5-T03-2): a debt or an overpayment. Everything
// else is in the Platba card, so a settled, free or preliminary registration
// shows nothing here.
export function ParticipantBalanceCallout({
  registration,
}: {
  registration: Pick<
    ParticipantRegistration,
    "id" | "terms" | "selectedPriceMinor" | "amountDueMinor" | "paidMinor"
  >
}) {
  const overview = paymentOverview(registration)
  const balance =
    overview.kind === "confirmed" && overview.remainingMinor > 0
      ? {
          label: "Zbývá zaplatit",
          minor: overview.remainingMinor,
          isDebt: true,
          state: "unpaid" as const,
        }
      : overview.kind !== "preliminary" && overview.overpaidMinor > 0
        ? {
            label: "Přeplatek",
            minor: overview.overpaidMinor,
            isDebt: false,
            state: "overpaid" as const,
          }
        : null

  if (!balance) return null

  return (
    <section aria-label="Stav platby">
      <Card>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <PaymentStateBadge state={balance.state} />
              <p className="text-sm font-semibold text-muted-foreground">{balance.label}</p>
              <p
                className={`font-mono text-h2 ${balance.isDebt ? "text-destructive" : "text-warning"}`}
              >
                {formatCzk(balance.minor)}
              </p>
            </div>
            <Button
              variant={balance.isDebt ? "default" : "outline"}
              className="w-full sm:w-auto"
              asChild
            >
              <Link
                to={ROUTES.myRegistration}
                params={{ registrationId: registration.id }}
                search={{ tab: "stay" }}
                hash={SECTIONS.payment}
              >
                Platební údaje
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
