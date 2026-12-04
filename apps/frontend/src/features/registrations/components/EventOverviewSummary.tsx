import { type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { OverviewCard } from "@/components/OverviewCard"
import { PageSection } from "@/components/PageSection"
import { Button } from "@/components/ui/button"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCzk } from "@/lib/money"

import { eventRegistrationsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { CapacityTrendChart } from "@/features/registrations/components/CapacityTrendChart"
import { MoneyByTermChart } from "@/features/registrations/components/MoneyByTermChart"
import { RegistrationFunnelCard } from "@/features/registrations/components/RegistrationFunnelCard"
import { TermInterestCard } from "@/features/registrations/components/TermInterestCard"
import {
  cumulativePlaces,
  funnelStages,
  moneyByTerm,
} from "@/features/registrations/lib/overviewCharts"
import { summarizeEvent, type OverviewTerm } from "@/features/registrations/lib/overviewSummary"

type EventOverviewSummaryProps = {
  organizationId: string
  eventId: string
  terms: OverviewTerm[]
  /** Registrations with a room, from the placements of the terms. */
  placed: { placed?: number; isLoading: boolean; hasFailed: boolean }
  /** The cards of the sections of other features, shown after the cards of Přihlášky and Platby. */
  accommodationCard: ReactNode
  programmeCard: ReactNode
  mealsCard: ReactNode
  settingsCard: ReactNode
}

// Charts and one card per section of the event (S5-06). While loading or after a
// failure it never shows the missing values as zeros.
export function EventOverviewSummary({
  organizationId,
  eventId,
  terms,
  placed,
  accommodationCard,
  programmeCard,
  mealsCard,
  settingsCard,
}: EventOverviewSummaryProps) {
  const query = useQuery(eventRegistrationsQueryOptions(organizationId, eventId, {}))

  if (query.isError && !query.data) {
    return (
      <LoadError
        title="Souhrn se nepodařilo načíst"
        description="Počty přihlášek, obsazenost a platby teď nejsou k dispozici."
        isRetrying={query.isFetching}
        onRetry={() => query.refetch()}
      />
    )
  }

  if (!query.data) {
    return (
      // The rows of the loaded summary: the charts, then the section cards.
      <LoadingBlock
        label="Načítání souhrnu"
        className="space-y-4"
      >
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </LoadingBlock>
    )
  }

  const summary = summarizeEvent(query.data.registrations, terms)
  const params = { organizationId, eventId }
  const link = (label: string, to: string, search?: { payment: "owing" }) => (
    <Button
      asChild
      variant="secondary"
      size="sm"
    >
      <Link
        to={to}
        params={params}
        search={search}
      >
        {label}
      </Link>
    </Button>
  )

  const charts = (
    <>
      <CapacityTrendChart
        organizationId={organizationId}
        eventId={eventId}
        series={cumulativePlaces(query.data.registrations)}
        capacity={summary.capacityTotal}
      />
      <RegistrationFunnelCard
        organizationId={organizationId}
        eventId={eventId}
        stages={funnelStages(query.data.registrations, placed.placed)}
        isPlacedLoading={placed.isLoading}
        hasPlacedFailed={placed.hasFailed}
      />
      <MoneyByTermChart
        organizationId={organizationId}
        eventId={eventId}
        terms={moneyByTerm(query.data.registrations, terms)}
      />
      <TermInterestCard
        organizationId={organizationId}
        eventId={eventId}
        terms={summary.terms}
      />
    </>
  )
  const cards = (
    <>
      <OverviewCard
        title="Přihlášky"
        headline={summary.registrationCount}
        action={link("Zobrazit přihlášky", ROUTES.eventRegistrations)}
      >
        <p className="text-muted-foreground">
          Počet přihlášených osob. Náhradníků na termínech: {summary.waitlistedTotal}.
        </p>
      </OverviewCard>

      <OverviewCard
        title="Platby"
        headline={formatCzk(summary.debtMinor)}
        action={link("Zobrazit k doplacení", ROUTES.eventRegistrations, { payment: "owing" })}
      >
        <p className="text-muted-foreground">
          Zbývá doplatit. Přijato {formatCzk(summary.paidMinor)} z{" "}
          {formatCzk(summary.amountDueMinor)} k úhradě.
        </p>
        <dl className="space-y-1">
          <div className="flex justify-between gap-2">
            <dt>Zaplaceno</dt>
            <dd>{summary.paidCount}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>K doplacení</dt>
            <dd>{summary.owingCount}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Přeplatek</dt>
            <dd>{summary.overpaidCount}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Nevyžadována</dt>
            <dd>{summary.noneCount}</dd>
          </div>
        </dl>
      </OverviewCard>

      {accommodationCard}
      {mealsCard}
      {programmeCard}
      {settingsCard}
    </>
  )

  return (
    <PageSection title="Souhrn akce">
      <CollapsibleSection
        headingId="overview-charts"
        title="Grafy"
      >
        {/* Four in a row on a wide desktop; each chart keeps its own height (S5-T07). */}
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {charts}
        </div>
      </CollapsibleSection>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{cards}</div>
    </PageSection>
  )
}
