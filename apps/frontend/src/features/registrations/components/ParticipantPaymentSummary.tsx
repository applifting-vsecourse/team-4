import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Money } from "@/components/Money"
import { paymentDisplayState, PaymentStateBadge } from "@/components/PaymentStateBadge"
import { formatPragueDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { type ParticipantTerm } from "@/features/registrations/api/participantRegistrationSchemas"
import { type PaymentInstructions } from "@/features/registrations/api/registrationSchemas"
import { BalanceAmount } from "@/features/registrations/components/BalanceAmount"
import { BalanceRow } from "@/features/registrations/components/BalanceRow"
import { formatBankAccount } from "@/features/registrations/lib/bankAccount"
import { paymentOverview } from "@/features/registrations/lib/paymentOverview"

type ParticipantPaymentSummaryProps = {
  terms: Pick<ParticipantTerm, "status">[]
  selectedPriceMinor: number
  amountDueMinor: number
  paidMinor: number
  /** Present only while a debt remains. */
  instructions: PaymentInstructions | null
  /** Whether to show account details alongside the reminder in the full summary. */
  shouldShowAccount?: boolean
  /** Compact payment overview for the participant's registration card. */
  presentation?: "default" | "registration-card" | "detail-card"
}

// Before any confirmation the selected price is only preliminary; afterwards
// the summary counts the confirmed terms alone. Waiting and waitlisted terms
// create no payment obligation until they are confirmed.
export function ParticipantPaymentSummary({
  terms,
  selectedPriceMinor,
  amountDueMinor,
  paidMinor,
  instructions,
  shouldShowAccount = true,
  presentation = "default",
}: ParticipantPaymentSummaryProps) {
  const overview = paymentOverview({ terms, selectedPriceMinor, amountDueMinor, paidMinor })

  if (presentation === "registration-card") {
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

  if (presentation === "detail-card") {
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

  return (
    <div className="space-y-3">
      {overview.kind === "cancelled" ? <p className="text-sm font-medium">Účast zrušena</p> : null}

      {overview.kind === "preliminary" ? (
        <>
          <DefinitionList>
            <DefinitionRow label="Předběžná cena vybraných termínů">
              <Money minor={overview.priceMinor} />
            </DefinitionRow>
          </DefinitionList>
          <p className="text-sm font-medium">
            {overview.priceMinor === 0
              ? "Účast je zdarma, po potvrzení nic neplatíte."
              : "Zatím nic neplaťte. Platit budete až za termíny, které organizátor potvrdí."}
          </p>
        </>
      ) : null}

      {overview.kind === "confirmed" && overview.dueMinor === 0 && overview.paidMinor === 0 ? (
        <p className="text-sm font-medium">Potvrzená účast je zdarma, nic neplatíte.</p>
      ) : null}

      {overview.kind === "confirmed" && (overview.dueMinor > 0 || overview.paidMinor > 0) ? (
        <DefinitionList>
          <DefinitionRow label="Stav platby">
            <PaymentStateBadge state={paymentDisplayState(overview.dueMinor, overview.paidMinor)} />
          </DefinitionRow>
          <DefinitionRow label="Cena potvrzených termínů">
            <Money minor={overview.dueMinor} />
          </DefinitionRow>
          <DefinitionRow label="Zaplaceno">
            <Money minor={overview.paidMinor} />
          </DefinitionRow>
          {overview.overpaidMinor > 0 ? (
            <DefinitionRow
              label="Přeplatek"
              isEmphasised
            >
              <Money
                minor={overview.overpaidMinor}
                isEmphasised
              />
            </DefinitionRow>
          ) : (
            <BalanceRow
              amount={formatCzk(overview.remainingMinor)}
              isSettled={overview.remainingMinor === 0}
            />
          )}
        </DefinitionList>
      ) : null}

      {overview.kind === "confirmed" && overview.dueMinor === 0 && overview.paidMinor === 0 ? (
        <DefinitionList>
          <DefinitionRow label="Stav platby">
            <PaymentStateBadge state="none" />
          </DefinitionRow>
        </DefinitionList>
      ) : null}

      {overview.kind === "cancelled" && overview.overpaidMinor > 0 ? (
        <DefinitionList>
          <DefinitionRow label="Stav platby">
            <PaymentStateBadge state="overpaid" />
          </DefinitionRow>
          <DefinitionRow label="Přeplatek">
            <Money
              minor={overview.overpaidMinor}
              isEmphasised
            />
          </DefinitionRow>
        </DefinitionList>
      ) : null}

      {overview.kind === "cancelled" && overview.overpaidMinor === 0 ? (
        <DefinitionList>
          <DefinitionRow label="Stav platby">
            <PaymentStateBadge state="none" />
          </DefinitionRow>
        </DefinitionList>
      ) : null}

      {overview.kind !== "preliminary" && overview.overpaidMinor > 0 ? (
        <p className="text-sm text-muted-foreground">
          O naložení s přeplatkem se domluvte s organizátorem. Další platba není potřeba.
        </p>
      ) : null}

      {instructions ? (
        <DefinitionList className="border-t border-border pt-3">
          <DefinitionRow label="Datum připomenutí platby">
            {formatPragueDate(instructions.reminderAt)}
          </DefinitionRow>
          {shouldShowAccount ? (
            <>
              <DefinitionRow label="Číslo účtu">
                <span className="font-mono">{formatBankAccount(instructions.account)}</span>
              </DefinitionRow>
              <DefinitionRow label="Variabilní symbol">
                <span className="font-mono">{instructions.variableSymbol}</span>
              </DefinitionRow>
            </>
          ) : null}
        </DefinitionList>
      ) : null}
    </div>
  )
}
