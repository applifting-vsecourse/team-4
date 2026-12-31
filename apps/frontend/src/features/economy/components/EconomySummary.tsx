import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { StatCard } from "@/components/StatCard"
import { StatGrid } from "@/components/StatGrid"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { type EconomySummary as Summary } from "@/features/economy/api/economySchemas"

type EconomySummaryProps = {
  organizationId: string
  eventId: string
  summary: Summary
}

// Only what the chart below does not draw: both results, which subtract the
// expenses recorded so far, and what is left to pay.
export function EconomySummary({ organizationId, eventId, summary }: EconomySummaryProps) {
  const navigate = useNavigate()
  const openOwing = () =>
    void navigate({
      to: ROUTES.eventPayments,
      params: { organizationId, eventId },
      search: { tab: "registrations", status: "owing" },
    })

  return (
    <section aria-label="Souhrn ekonomiky akce">
      <StatGrid maxColumns={3}>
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
        <StatCard
          label="Zbývá doplatit"
          value={formatCzk(summary.outstandingMinor)}
          isZero={summary.outstandingMinor === 0}
          action={{ label: "Přejít do Plateb", onClick: openOwing }}
        />
      </StatGrid>
    </section>
  )
}
