import { IconAlertCircle } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCzk } from "@/lib/money"

import type { EventPayments } from "@/features/registrations/api/eventRegistrationSchemas"

type Props = {
  overview?: EventPayments
  unmatched?: { amountMinor: number }[]
  isOverviewPending: boolean
  isUnmatchedPending: boolean
  isOverviewError: boolean
  isUnmatchedError: boolean
  onShowDebtors: () => void
  onShowOverpayments: () => void
  onShowUnmatched: () => void
}

export function PaymentsSummary({
  overview,
  unmatched,
  isOverviewPending,
  isUnmatchedPending,
  isOverviewError,
  isUnmatchedError,
  onShowDebtors,
  onShowOverpayments,
  onShowUnmatched,
}: Props) {
  const balances = overview?.balances ?? []
  const owing = balances.filter((balance) => balance.balanceMinor > 0)
  const overpaid = balances.filter((balance) => balance.balanceMinor < 0)
  const amountOwing = owing.reduce((total, balance) => total + balance.balanceMinor, 0)
  const amountOverpaid = overpaid.reduce((total, balance) => total - balance.balanceMinor, 0)
  const totalDue = balances.reduce((total, balance) => total + balance.amountDueMinor, 0)
  const recorded =
    overview?.payments.reduce((total, payment) => total + payment.amountMinor, 0) ?? 0
  const unmatchedCount = unmatched?.length ?? 0
  const isOverviewUnavailable = isOverviewError || (!overview && !isOverviewPending)
  const isUnmatchedUnavailable = isUnmatchedError || (!unmatched && !isUnmatchedPending)

  return (
    <section
      aria-label="Souhrn plateb celé akce"
      className="min-w-0"
    >
      <Card padding="none">
        <div className="space-y-2 p-3">
          <div className="grid gap-2 md:grid-cols-3">
            <SummaryItem
              title="Zbývá doplatit"
              value={
                isOverviewUnavailable
                  ? null
                  : isOverviewPending
                    ? undefined
                    : formatCzk(amountOwing)
              }
              detail={
                isOverviewPending
                  ? "Načítání…"
                  : isOverviewUnavailable
                    ? "Údaje nejsou dostupné"
                    : `${owing.length} ${countLabel(owing.length, "přihláška", "přihlášky", "přihlášek")}`
              }
              onClick={onShowDebtors}
              hasAction={!isOverviewUnavailable && !isOverviewPending && owing.length > 0}
            />
            <SummaryItem
              title="Přeplatky"
              value={
                isOverviewUnavailable
                  ? null
                  : isOverviewPending
                    ? undefined
                    : formatCzk(amountOverpaid)
              }
              detail={
                isOverviewPending
                  ? "Načítání…"
                  : isOverviewUnavailable
                    ? "Údaje nejsou dostupné"
                    : `${overpaid.length} ${countLabel(overpaid.length, "přihláška", "přihlášky", "přihlášek")}`
              }
              onClick={onShowOverpayments}
              hasAction={!isOverviewUnavailable && !isOverviewPending && overpaid.length > 0}
            />
            <SummaryItem
              title="Nespárované transakce"
              value={
                isUnmatchedUnavailable
                  ? null
                  : isUnmatchedPending
                    ? undefined
                    : formatCzk(
                        unmatched?.reduce(
                          (total, transaction) => total + transaction.amountMinor,
                          0,
                        ) ?? 0,
                      )
              }
              detail={
                isUnmatchedPending
                  ? "Načítání…"
                  : isUnmatchedUnavailable
                    ? "Údaje nejsou dostupné"
                    : `${unmatchedCount} ${countLabel(unmatchedCount, "transakce", "transakce", "transakcí")}`
              }
              onClick={onShowUnmatched}
              hasAction={!isUnmatchedUnavailable && !isUnmatchedPending && unmatchedCount > 0}
            />
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm text-muted-foreground">
            <span>
              Celkem k úhradě:{" "}
              <strong className="font-mono font-medium text-foreground tabular-nums">
                {isOverviewError ? "—" : isOverviewPending ? "Načítání…" : formatCzk(totalDue)}
              </strong>
            </span>
            <span>
              Zaplaceno:{" "}
              <strong className="font-mono font-medium text-foreground tabular-nums">
                {isOverviewError ? "—" : isOverviewPending ? "Načítání…" : formatCzk(recorded)}
              </strong>
            </span>
          </div>
          {isOverviewError || isUnmatchedError ? (
            <p
              role="status"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <IconAlertCircle
                aria-hidden
                className="size-4 shrink-0"
              />
              Některé souhrnné údaje se nepodařilo načíst. Zkuste aktualizovat stránku.
            </p>
          ) : null}
        </div>
      </Card>
    </section>
  )
}

function SummaryItem({
  title,
  value,
  detail,
  onClick,
  hasAction,
}: {
  title: string
  value: string | null | undefined
  detail: string
  onClick: () => void
  hasAction: boolean
}) {
  return (
    <div className="min-w-0 rounded-md border p-2.5">
      <p className="text-sm text-muted-foreground">{title}</p>
      <div className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-mono text-lg font-semibold tabular-nums">
          {value === undefined ? <Skeleton className="h-6 w-28" /> : (value ?? "—")}
        </span>
        <span className="text-xs text-muted-foreground">{detail}</span>
        {hasAction ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={onClick}
          >
            Zobrazit
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function countLabel(count: number, one: string, few: string, many: string) {
  const tens = count % 100
  const units = count % 10
  if (count === 1) return one
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return few
  return many
}
