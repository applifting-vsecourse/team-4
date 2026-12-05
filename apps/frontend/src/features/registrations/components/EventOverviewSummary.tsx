import { type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { OverviewCard } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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

/** The tabs of the event overview, in the URL as `?tab=` (S5-T07-6). */
export const OVERVIEW_TABS = ["summary", "statistics"] as const
export type OverviewTab = (typeof OVERVIEW_TABS)[number]

type EventOverviewSummaryProps = {
  organizationId: string
  eventId: string
  terms: OverviewTerm[]
  /** Registrations with a room, from the placements of the terms. */
  placed: { placed?: number; isLoading: boolean; hasFailed: boolean }
  tab: OverviewTab
  onTabChange: (tab: OverviewTab) => void
  /** Tipy pro akci, under the section cards in Souhrn; shown whatever the state of the summary. */
  tips: ReactNode
  /** The cards of the sections of other features, shown after the cards of Přihlášky and Platby. */
  accommodationCard: ReactNode
  programmeCard: ReactNode
  mealsCard: ReactNode
  settingsCard: ReactNode
}

// One card per section of the event in Souhrn, the charts in Statistiky (S5-06, S5-T07-6).
// The tabs stay while the data load; neither tab ever shows the missing values as zeros.
export function EventOverviewSummary({
  organizationId,
  eventId,
  terms,
  placed,
  tab,
  onTabChange,
  tips,
  accommodationCard,
  programmeCard,
  mealsCard,
  settingsCard,
}: EventOverviewSummaryProps) {
  const query = useQuery(eventRegistrationsQueryOptions(organizationId, eventId, {}))
  const selectTab = (value: string) => {
    const next = OVERVIEW_TABS.find((overviewTab) => overviewTab === value)
    if (next) onTabChange(next)
  }

  const loadError =
    query.isError && !query.data ? (
      <LoadError
        title="Souhrn se nepodařilo načíst"
        description="Počty přihlášek, obsazenost a platby teď nejsou k dispozici."
        isRetrying={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : null

  let sectionCards: ReactNode
  let charts: ReactNode
  if (loadError) {
    sectionCards = loadError
    charts = loadError
  } else if (!query.data) {
    sectionCards = (
      <LoadingBlock
        label="Načítání souhrnu"
        className={CARDS_GRID}
      >
        {SECTION_CARD_SLOTS.map((slot) => (
          <Skeleton
            key={slot}
            className="h-44 w-full"
          />
        ))}
      </LoadingBlock>
    )
    charts = (
      <LoadingBlock
        label="Načítání statistik"
        className={CHARTS_GRID}
      >
        {CHART_SLOTS.map((slot) => (
          <Skeleton
            key={slot}
            className="h-72 w-full"
          />
        ))}
      </LoadingBlock>
    )
  } else {
    const registrations = query.data.registrations
    const summary = summarizeEvent(registrations, terms)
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

    sectionCards = (
      <div className={CARDS_GRID}>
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
          action={
            <div className="flex flex-wrap gap-2">
              {link("Zobrazit k doplacení", ROUTES.eventRegistrations, { payment: "owing" })}
              {link("Platby a salda", ROUTES.eventPayments)}
            </div>
          }
        >
          <p className="text-muted-foreground">
            Zbývá doplatit. K úhradě {formatCzk(summary.amountDueMinor)}, přijato celkem{" "}
            {formatCzk(summary.paidMinor)} včetně zrušených přihlášek.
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
      </div>
    )

    /*
     * Four in a row on a wide desktop. Narrower, two fixed columns (registrations, then
     * money and terms), so a short chart leaves no hole beside a tall one and no chart
     * moves when another changes height. Each chart keeps its own height (S5-T07).
     */
    charts = (
      <div className={CHARTS_GRID}>
        <div className={CHART_COLUMN}>
          <CapacityTrendChart
            organizationId={organizationId}
            eventId={eventId}
            series={cumulativePlaces(registrations)}
            capacity={summary.capacityTotal}
          />
          <RegistrationFunnelCard
            organizationId={organizationId}
            eventId={eventId}
            stages={funnelStages(registrations, placed.placed)}
            isPlacedLoading={placed.isLoading}
            hasPlacedFailed={placed.hasFailed}
          />
        </div>
        <div className={CHART_COLUMN}>
          <MoneyByTermChart
            organizationId={organizationId}
            eventId={eventId}
            terms={moneyByTerm(registrations, terms)}
          />
          <TermInterestCard
            organizationId={organizationId}
            eventId={eventId}
            terms={summary.terms}
          />
        </div>
      </div>
    )
  }

  // K vyřízení stays above the tabs on the page. Souhrn: the section cards, each the state
  // of one part of the event and the way into it, then Tipy pro akci. Statistiky: the charts.
  return (
    <Tabs
      value={tab}
      onValueChange={selectTab}
      variant="attached"
    >
      <TabsList aria-label="Přehled akce">
        <TabsTrigger value="summary">Souhrn</TabsTrigger>
        <TabsTrigger value="statistics">Statistiky</TabsTrigger>
      </TabsList>
      <TabsContent value="summary">
        <div className="space-y-8">
          {sectionCards}
          {tips}
        </div>
      </TabsContent>
      <TabsContent value="statistics">{charts}</TabsContent>
    </Tabs>
  )
}

// Three in a row on a desktop, all six in one row on a wide one.
const CARDS_GRID = "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
const CHARTS_GRID = "grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-4"
// One column of charts; on a wide desktop its charts join the row of four.
const CHART_COLUMN = "grid grid-cols-1 items-start gap-4 2xl:contents"
const SECTION_CARD_SLOTS = [
  "registrations",
  "payments",
  "accommodation",
  "meals",
  "programme",
  "settings",
]
const CHART_SLOTS = ["capacity", "funnel", "money", "interest"]
