import { Money } from "@/components/Money"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { BalanceAmount } from "@/features/registrations/components/BalanceAmount"
import { type PaymentOverview } from "@/features/registrations/lib/paymentOverview"

// The payment line of the participant's registration card: the one thing to do
// or know about the payment, in a sentence or an amount.
export function RegistrationCardPayment({ overview }: { overview: PaymentOverview }) {
  if (overview.kind === "cancelled") {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium">Účast zrušena</p>
        {overview.overpaidMinor > 0 ? (
          <p className="text-sm text-warning">
            Přeplatek{" "}
            <Money
              minor={overview.overpaidMinor}
              isEmphasised
            />
          </p>
        ) : null}
      </div>
    )
  }

  if (overview.kind === "preliminary") {
    if (overview.overpaidMinor > 0) {
      return (
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-warning">
            <p className="text-sm font-medium">Přeplatek</p>
            <Money
              minor={overview.overpaidMinor}
              isEmphasised
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Zatím nic neplaťte. Přijatou částku organizátor zohlední po potvrzení termínů.
          </p>
        </div>
      )
    }

    return (
      <p className="text-sm font-medium">
        Zatím nic neplaťte. Platit budete až za termíny, které organizátor potvrdí.
      </p>
    )
  }

  if (overview.dueMinor === 0 && overview.paidMinor === 0) {
    return <p className="text-sm font-medium">Účast je zdarma.</p>
  }

  const isSettled = overview.remainingMinor === 0 && overview.overpaidMinor === 0

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p
          className={cn(
            "text-sm font-medium",
            overview.overpaidMinor > 0 && "text-warning",
            isSettled && "text-success",
          )}
        >
          {overview.overpaidMinor > 0
            ? "Přeplatek"
            : isSettled
              ? "Vše zaplaceno"
              : "Zbývá zaplatit"}
        </p>
        {overview.overpaidMinor > 0 ? (
          <p className="font-mono text-lg font-semibold text-warning tabular-nums">
            {formatCzk(overview.overpaidMinor)}
          </p>
        ) : overview.remainingMinor > 0 ? (
          <BalanceAmount
            amount={formatCzk(overview.remainingMinor)}
            isSettled={false}
          />
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        Zaplaceno <Money minor={overview.paidMinor} /> z <Money minor={overview.dueMinor} /> za
        potvrzené termíny.
      </p>
    </div>
  )
}
