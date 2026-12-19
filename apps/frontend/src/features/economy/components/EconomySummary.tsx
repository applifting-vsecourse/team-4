import { StatCard } from "@/components/StatCard"
import { StatGrid } from "@/components/StatGrid"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { type EconomySummary as Summary } from "@/features/economy/api/economySchemas"

type EconomySummaryProps = { summary: Summary }

// Expected and actual income side by side: the expected obligation already
// contains what was paid, so the two are never added. Both results subtract
// only the expenses recorded so far.
export function EconomySummary({ summary }: EconomySummaryProps) {
  return (
    <section aria-label="Souhrn ekonomiky akce">
      <StatGrid maxColumns={3}>
        <StatCard
          label="Očekávané příjmy"
          value={formatCzk(summary.expectedIncomeMinor)}
          isZero={summary.expectedIncomeMinor === 0}
        />
        <StatCard
          label="Skutečné příjmy"
          value={formatCzk(summary.actualIncomeMinor)}
          detail={`Přijato ${formatCzk(summary.receivedMinor)}, vráceno ${formatCzk(summary.refundedMinor)}`}
          isZero={summary.actualIncomeMinor === 0}
        />
        <StatCard
          label="Zaplacené výdaje"
          value={formatCzk(summary.expensesMinor)}
          isZero={summary.expensesMinor === 0}
        />
        <StatCard
          label="Očekávaný výsledek"
          value={
            <span className={cn(summary.expectedResultMinor < 0 && "text-destructive")}>
              {formatCzk(summary.expectedResultMinor)}
            </span>
          }
        />
        <StatCard
          label="Skutečná bilance"
          value={
            <span className={cn(summary.actualBalanceMinor < 0 && "text-destructive")}>
              {formatCzk(summary.actualBalanceMinor)}
            </span>
          }
        />
      </StatGrid>
    </section>
  )
}
