import { IconAlertCircle } from "@tabler/icons-react"

import { StatCard } from "@/components/StatCard"
import { StatGrid } from "@/components/StatGrid"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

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
  // Net of refunds, like the balances below.
  const sum = (entries: { amountMinor: number }[] = []) =>
    entries.reduce((total, entry) => total + entry.amountMinor, 0)
  const recorded = sum(overview?.payments) - sum(overview?.refunds)
  const unmatchedCount = unmatched?.length ?? 0
  const unmatchedAmount =
    unmatched?.reduce((total, transaction) => total + transaction.amountMinor, 0) ?? 0
  const isOverviewUnavailable = isOverviewError || (!overview && !isOverviewPending)
  const isUnmatchedUnavailable = isUnmatchedError || (!unmatched && !isUnmatchedPending)

  return (
    <section
      aria-label="Souhrn plateb celé akce"
      className="min-w-0 space-y-3"
    >
      <StatGrid maxColumns={3}>
        <StatCard
          label="Zbývá doplatit"
          value={
            isOverviewUnavailable ? (
              "—"
            ) : isOverviewPending ? (
              <Skeleton className="h-6 w-28" />
            ) : (
              formatCzk(amountOwing)
            )
          }
          detail={
            isOverviewPending
              ? "Načítání…"
              : isOverviewUnavailable
                ? "Údaje nejsou dostupné"
                : `${owing.length} ${countLabel(owing.length, "přihláška", "přihlášky", "přihlášek")}`
          }
          action={
            !isOverviewUnavailable && !isOverviewPending && owing.length > 0
              ? { label: "Zobrazit k doplacení", onClick: onShowDebtors }
              : undefined
          }
          isZero={!isOverviewUnavailable && !isOverviewPending && amountOwing === 0}
        />
        <StatCard
          label="Přeplatky"
          value={
            isOverviewUnavailable ? (
              "—"
            ) : isOverviewPending ? (
              <Skeleton className="h-6 w-28" />
            ) : (
              formatCzk(amountOverpaid)
            )
          }
          detail={
            isOverviewPending
              ? "Načítání…"
              : isOverviewUnavailable
                ? "Údaje nejsou dostupné"
                : `${overpaid.length} ${countLabel(overpaid.length, "přihláška", "přihlášky", "přihlášek")}`
          }
          action={
            !isOverviewUnavailable && !isOverviewPending && overpaid.length > 0
              ? { label: "Zobrazit", onClick: onShowOverpayments }
              : undefined
          }
          isZero={!isOverviewUnavailable && !isOverviewPending && amountOverpaid === 0}
        />
        <StatCard
          label="Nespárované transakce"
          value={
            isUnmatchedUnavailable ? (
              "—"
            ) : isUnmatchedPending ? (
              <Skeleton className="h-6 w-28" />
            ) : (
              formatCzk(unmatchedAmount)
            )
          }
          detail={
            isUnmatchedPending
              ? "Načítání…"
              : isUnmatchedUnavailable
                ? "Údaje nejsou dostupné"
                : `${unmatchedCount} ${countLabel(unmatchedCount, "transakce", "transakce", "transakcí")}`
          }
          action={
            !isUnmatchedUnavailable && !isUnmatchedPending && unmatchedCount > 0
              ? { label: "Zobrazit", onClick: onShowUnmatched }
              : undefined
          }
          isZero={!isUnmatchedUnavailable && !isUnmatchedPending && unmatchedAmount === 0}
        />
      </StatGrid>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <span>
          Celkem k úhradě:{" "}
          <strong
            className={cn(
              "font-mono font-medium tabular-nums",
              totalDue === 0 ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {isOverviewError ? "—" : isOverviewPending ? "Načítání…" : formatCzk(totalDue)}
          </strong>
        </span>
        <span>
          Zaplaceno:{" "}
          <strong
            className={cn(
              "font-mono font-medium tabular-nums",
              recorded === 0 ? "text-muted-foreground" : "text-foreground",
            )}
          >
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
    </section>
  )
}

function countLabel(count: number, one: string, few: string, many: string) {
  const tens = count % 100
  const units = count % 10
  if (count === 1) return one
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return few
  return many
}
