import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Money } from "@/components/Money"
import { formatCzk } from "@/lib/money"

import { BalanceAmount } from "@/features/registrations/components/BalanceAmount"
import { type PaymentOverview } from "@/features/registrations/lib/paymentOverview"

// The payment card of the participant's registration detail: the amount left
// to pay leads, the rest explains it.
export function DetailCardPayment({ overview }: { overview: PaymentOverview }) {
  if (overview.kind === "cancelled") {
    return (
      <div className="space-y-1">
        <p className="font-medium">Účast zrušena</p>
        {overview.overpaidMinor > 0 ? (
          <>
            <p className="text-sm text-warning">
              Přeplatek{" "}
              <Money
                minor={overview.overpaidMinor}
                isEmphasised
              />
            </p>
            <p className="text-sm text-muted-foreground">
              O naložení s přeplatkem se domluvte s organizátorem. Další platba není potřeba.
            </p>
          </>
        ) : null}
      </div>
    )
  }

  if (overview.kind === "preliminary") {
    return (
      <div className="space-y-2">
        <DefinitionList>
          <DefinitionRow label="Předběžná cena vybraných termínů">
            <Money minor={overview.priceMinor} />
          </DefinitionRow>
        </DefinitionList>
        {overview.overpaidMinor > 0 ? (
          <p className="font-semibold text-warning">
            Přeplatek{" "}
            <Money
              minor={overview.overpaidMinor}
              isEmphasised
            />
          </p>
        ) : null}
        <p className="text-sm font-medium">
          {overview.overpaidMinor > 0
            ? "Zatím nic neplaťte. Přijatou částku organizátor zohlední po potvrzení termínů."
            : "Zatím nic neplaťte. Částka se určí po potvrzení účasti."}
        </p>
      </div>
    )
  }

  if (overview.dueMinor === 0 && overview.paidMinor === 0) {
    return <p className="font-medium">Potvrzená účast je zdarma, nic neplatíte.</p>
  }

  if (overview.overpaidMinor > 0) {
    return (
      <div className="space-y-1">
        <p className="font-semibold text-warning">
          Přeplatek{" "}
          <Money
            minor={overview.overpaidMinor}
            isEmphasised
          />
        </p>
        <p className="text-sm text-muted-foreground">
          O naložení s přeplatkem se domluvte s organizátorem. Další platba není potřeba.
        </p>
      </div>
    )
  }

  if (overview.remainingMinor > 0) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Zbývá zaplatit</p>
        <p className="text-2xl leading-tight font-semibold">
          <BalanceAmount
            amount={formatCzk(overview.remainingMinor)}
            isSettled={false}
          />
        </p>
        <p className="text-sm text-muted-foreground">
          Zaplaceno <Money minor={overview.paidMinor} /> z <Money minor={overview.dueMinor} /> za
          potvrzené termíny.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <p className="font-semibold text-success">Vše zaplaceno</p>
      <p className="text-sm text-muted-foreground">
        Zaplaceno <Money minor={overview.paidMinor} /> z <Money minor={overview.dueMinor} /> za
        potvrzené termíny.
      </p>
    </div>
  )
}
