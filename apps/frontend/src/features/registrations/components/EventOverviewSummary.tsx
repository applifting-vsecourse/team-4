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
      // The rows of the loaded summary: the section cards, then the charts.
      <LoadingBlock
        label="Načítání souhrnu"
        className="space-y-4"
      >
        <div className={CARDS_GRID}>
          {SECTION_CARD_SLOTS.map((slot) => (
            <Skeleton
              key={slot}
              className="h-44 w-full"
            />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </LoadingBlock>
    )
  }

  const summary = summarizeEvent(query.data.registrations, terms)
  const params = { organizationId, eventId }
  const link = (label: string, to: string, search?: { payment: "unpaid" }) => (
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

  const charts = [
    <CapacityTrendChart
      key="capacity"
      organizationId={organizationId}
      eventId={eventId}
      series={cumulativePlaces(query.data.registrations)}
      capacity={summary.capacityTotal}
    />,
    <RegistrationFunnelCard
      key="funnel"
      organizationId={organizationId}
      eventId={eventId}
      stages={funnelStages(query.data.registrations, placed.placed)}
      isPlacedLoading={placed.isLoading}
      hasPlacedFailed={placed.hasFailed}
    />,
    <MoneyByTermChart
      key="money"
      organizationId={organizationId}
      eventId={eventId}
      terms={moneyByTerm(query.data.registrations, terms)}
    />,
    <TermInterestCard
      key="interest"
      organizationId={organizationId}
      eventId={eventId}
      terms={summary.terms}
    />,
  ]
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
        action={link("Zobrazit nezaplacené", ROUTES.eventRegistrations, { payment: "unpaid" })}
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
            <dt>Částečně zaplaceno</dt>
            <dd>{summary.partialCount}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Nezaplaceno</dt>
            <dd>{summary.unpaidCount}</dd>
          </div>
        </dl>
      </OverviewCard>

      {accommodationCard}
      {mealsCard}
      {programmeCard}
      {settingsCard}
    </>
  )

  // The section cards first: each is the state of one part of the event and the way into
  // it, right after K vyřízení. The charts compare below them (S5-T07-6).
  return (
    <PageSection title="Souhrn akce">
      <div className={CARDS_GRID}>{cards}</div>
      <CollapsibleSection
        headingId="overview-charts"
        title="Grafy"
      >
        {/*
         * Four in a row on a wide desktop. Narrower, two balanced columns, so a short chart
         * leaves no hole beside a tall one. Each chart keeps its own height (S5-T07).
         */}
        <div className="gap-4 md:columns-2 2xl:grid 2xl:grid-cols-4 2xl:items-start">
          {charts.map((chart) => (
            <div
              key={chart.key}
              className="mb-4 break-inside-avoid 2xl:mb-0"
            >
              {chart}
            </div>
          ))}
        </div>
      </CollapsibleSection>
    </PageSection>
  )
}

// Three in a row on a desktop, all six in one row on a wide one.
const CARDS_GRID = "grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
const SECTION_CARD_SLOTS = [
  "registrations",
  "payments",
  "accommodation",
  "meals",
  "programme",
  "settings",
]
