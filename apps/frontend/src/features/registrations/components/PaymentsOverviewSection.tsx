import { useId } from "react"
import { IconCash, IconWallet } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCzk } from "@/lib/money"

import { eventPaymentsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import type { EventPayments } from "@/features/registrations/api/eventRegistrationSchemas"
import { EventPaymentsTable } from "@/features/registrations/components/EventPaymentsTable"
import { RegistrationBalancesTable } from "@/features/registrations/components/RegistrationBalancesTable"

type PaymentsOverviewSectionProps = {
  organizationId: string
  eventId: string
  unmatchedSummary: { amountMinor: number; count: number } | null
  isUnmatchedLoading: boolean
  hasUnmatchedError: boolean
}

// Správa akce → Platby (S4-09): who has paid and who still owes, and the
// payments received so far. A failed first load is never shown as empty; a
// failed refresh keeps the last overview and says so. The unmatched summary
// is prepared by the route, which composes data from both payment features.
export function PaymentsOverviewSection({
  organizationId,
  eventId,
  unmatchedSummary,
  isUnmatchedLoading,
  hasUnmatchedError,
}: PaymentsOverviewSectionProps) {
  const query = useQuery(eventPaymentsQueryOptions(organizationId, eventId))
  const { data } = query

  return (
    <PageSection
      title="Přijaté platby a salda"
      isBusy={query.isFetching && !query.isPending}
      actions={
        <RefreshButton
          isRefreshing={query.isFetching}
          onRefresh={() => query.refetch()}
        />
      }
    >
      {query.isError ? (
        <LoadError
          title={data ? "Aktualizace se nezdařila" : "Platby se nepodařilo načíst"}
          shownFrom={data ? query.dataUpdatedAt : undefined}
          isRetrying={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : null}

      {data ? (
        <Overview
          organizationId={organizationId}
          eventId={eventId}
          overview={data}
          unmatchedSummary={unmatchedSummary}
          isUnmatchedLoading={isUnmatchedLoading}
          hasUnmatchedError={hasUnmatchedError}
        />
      ) : query.isPending ? (
        <LoadingBlock
          label="Načítání plateb"
          className="space-y-2"
        >
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </LoadingBlock>
      ) : null}
    </PageSection>
  )
}

type OverviewProps = PaymentsOverviewSectionProps & { overview: EventPayments }

function Overview({
  organizationId,
  eventId,
  overview,
  unmatchedSummary,
  isUnmatchedLoading,
  hasUnmatchedError,
}: OverviewProps) {
  const balancesHeadingId = useId()
  const paymentsHeadingId = useId()
  const totalDueMinor = overview.balances.reduce((sum, balance) => sum + balance.amountDueMinor, 0)
  const assignedMinor = overview.payments.reduce((sum, payment) => sum + payment.amountMinor, 0)
  const outstanding = overview.balances.filter((balance) => balance.balanceMinor > 0)
  const outstandingMinor = outstanding.reduce((sum, balance) => sum + balance.balanceMinor, 0)
  const overpaidMinor = overview.balances.reduce(
    (sum, balance) => sum + Math.max(0, -balance.balanceMinor),
    0,
  )
  return (
    <div className="space-y-6">
      <section
        aria-label="Souhrn plateb"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <PaymentMetric
          label="Předpis celkem"
          value={formatCzk(totalDueMinor)}
          detail="Platební povinnosti přihlášek"
        />
        <PaymentMetric
          label="Přiřazeno k přihláškám"
          value={formatCzk(assignedMinor)}
          detail="Platby evidované u přihlášek"
        />
        <PaymentMetric
          label="Zbývá doplatit"
          value={formatCzk(outstandingMinor)}
          detail={`Přeplatky nezapočítané do dluhu: ${formatCzk(overpaidMinor)}`}
        />
        <PaymentMetric
          label="Nespárováno"
          value={
            hasUnmatchedError
              ? "—"
              : isUnmatchedLoading
                ? null
                : formatCzk(unmatchedSummary?.amountMinor ?? 0)
          }
          detail={
            hasUnmatchedError
              ? "Transakce nejsou dostupné"
              : isUnmatchedLoading
                ? "Načítání transakcí"
                : `Čekající transakce: ${unmatchedSummary?.count ?? 0}`
          }
        />
      </section>
      <section
        aria-labelledby={balancesHeadingId}
        className="space-y-3"
      >
        <h3
          id={balancesHeadingId}
          className="text-sm font-semibold"
        >
          Salda přihlášek
        </h3>
        {overview.balances.length === 0 ? (
          <EmptyState
            icon={IconWallet}
            title="Žádná přihláška zatím nemá platební povinnost"
          />
        ) : (
          <RegistrationBalancesTable
            organizationId={organizationId}
            eventId={eventId}
            balances={overview.balances}
          />
        )}
      </section>

      <section
        aria-labelledby={paymentsHeadingId}
        className="space-y-3"
      >
        <h3
          id={paymentsHeadingId}
          className="text-sm font-semibold"
        >
          Přijaté platby
        </h3>
        {overview.payments.length === 0 ? (
          <EmptyState
            icon={IconCash}
            title="Zatím žádné přijaté platby"
          />
        ) : (
          <EventPaymentsTable
            organizationId={organizationId}
            eventId={eventId}
            payments={overview.payments}
          />
        )}
      </section>
    </div>
  )
}

function PaymentMetric({
  label,
  value,
  detail,
}: {
  label: string
  value: string | null
  detail: string
}) {
  return (
    <dl className="min-w-0 space-y-2 rounded-lg border bg-card p-4">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">
        {value ?? <Skeleton className="h-7 w-28" />}
      </dd>
      <dd className="text-xs text-muted-foreground">{detail}</dd>
    </dl>
  )
}
