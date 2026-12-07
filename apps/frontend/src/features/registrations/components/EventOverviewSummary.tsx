import { type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { InfoTooltip } from "@/components/InfoTooltip"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { czechCountForm, OverviewCard, OverviewMetric } from "@/components/OverviewCard"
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
export const OVERVIEW_TABS = ["summary", "todo", "statistics"] as const
export type OverviewTab = (typeof OVERVIEW_TABS)[number]

type EventOverviewSummaryProps = {
  organizationId: string
  eventId: string
  terms: OverviewTerm[]
  /** Registrations with a room, from the placements of the terms. */
  placed: { placed?: number; isLoading: boolean; hasFailed: boolean }
  tab: OverviewTab
  onTabChange: (tab: OverviewTab) => void
  /** Tasks appear in their own tab; tips remain above the navigation. */
  toDo?: ReactNode
  toDoLabel?: ReactNode
  tips: ReactNode
  /** The cards of the sections of other features, shown after the cards of Přihlášky and Platby. */
  accommodationCard: ReactNode
  programmeCard: ReactNode
  mealsCard: ReactNode
}

// One card per section of the event in Souhrn, the charts in Statistiky (S5-06, S5-T07-6).
// The tabs stay while data load; unknown figures are never shown as zeros.
export function EventOverviewSummary({
  organizationId,
  eventId,
  terms,
  placed,
  tab,
  onTabChange,
  toDo,
  toDoLabel,
  tips,
  accommodationCard,
  programmeCard,
  mealsCard,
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
            className="min-h-80 w-full"
          />
        ))}
      </LoadingBlock>
    )
  } else {
    const registrations = query.data.registrations
    const summary = summarizeEvent(registrations, terms)
    const params = { organizationId, eventId }
    const link = (
      label: string,
      to: string,
      search?: { payment: "owing" },
      variant: "secondary" | "link" = "secondary",
    ) => (
      <Button
        asChild
        variant={variant}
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
          headline={
            <OverviewMetric
              value={summary.registrationCount}
              label={czechCountForm(summary.registrationCount, {
                one: "přihlášená osoba",
                few: "přihlášené osoby",
                other: "přihlášených osob",
              })}
            />
          }
          action={link("Zobrazit přihlášky", ROUTES.eventRegistrations)}
        >
          {summary.waitlistedTotal > 0 ? (
            <p className="text-muted-foreground">
              Náhradnické účasti na termínech: {summary.waitlistedTotal}.
            </p>
          ) : null}
        </OverviewCard>

        <OverviewCard
          title="Platby"
          headline={
            <OverviewMetric
              value={formatCzk(summary.debtMinor)}
              label="zbývá doplatit"
            />
          }
          action={
            summary.debtMinor > 0 ? (
              <div className="flex flex-wrap gap-2">
                {link("Zobrazit k doplacení", ROUTES.eventRegistrations, { payment: "owing" })}
                {link("Platby a salda", ROUTES.eventPayments, undefined, "link")}
              </div>
            ) : (
              link("Zobrazit platby", ROUTES.eventPayments)
            )
          }
        >
          <div className="text-muted-foreground">
            <p>K úhradě {formatCzk(summary.amountDueMinor)}</p>
            <div className="flex flex-wrap items-center gap-1">
              <p>Přijato celkem {formatCzk(summary.paidMinor)}</p>
              <InfoTooltip
                label="Co zahrnuje přijatá částka"
                text="Přijatá částka zahrnuje i platby ke zrušeným přihláškám."
              />
            </div>
          </div>
        </OverviewCard>

        {accommodationCard}
        {mealsCard}
        {programmeCard}
      </div>
    )

    // Row-major order: trend and registration state above payments and term occupancy.
    charts = (
      <div className={CHARTS_GRID}>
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
    )
  }

  // Souhrn contains the section cards; Statistiky contains the charts.
  return (
    <div className="space-y-6">
      <Tabs
        value={tab}
        onValueChange={selectTab}
        variant="attached"
      >
        <TabsList aria-label="Přehled akce">
          <TabsTrigger value="summary">Souhrn</TabsTrigger>
          <TabsTrigger value="todo">{toDoLabel ?? "K vyřízení"}</TabsTrigger>
          <TabsTrigger value="statistics">Statistiky</TabsTrigger>
        </TabsList>
        <TabsContent value="summary">{sectionCards}</TabsContent>
        <TabsContent value="todo">
          <EventOverviewActions
            toDo={toDo}
            tips={null}
          />
        </TabsContent>
        <TabsContent
          value="statistics"
          className="@container/statistics"
        >
          {charts}
        </TabsContent>
      </Tabs>
      {tips}
    </div>
  )
}

/** Without summary data, tasks still precede optional recommendations. */
export function EventOverviewActions({ toDo, tips }: { toDo?: ReactNode; tips: ReactNode }) {
  const shouldShowToDo = Boolean(toDo)
  const shouldShowTips = Boolean(tips)

  return (
    <div className="flex w-full flex-col items-start gap-4">
      {shouldShowToDo ? (
        <div className="w-full min-w-0">{toDo}</div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Úkoly k vyřízení se zobrazí po otevření přihlašování.
        </p>
      )}
      {shouldShowTips ? <div className="w-full min-w-0">{tips}</div> : null}
    </div>
  )
}

// Two in a row on supported narrower widths, three on a wide desktop.
const CARDS_GRID = "grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3"
const CHARTS_GRID = "grid grid-cols-1 auto-rows-fr items-stretch gap-4 @5xl/statistics:grid-cols-2"
const SECTION_CARD_SLOTS = ["registrations", "payments", "accommodation", "meals", "programme"]
const CHART_SLOTS = ["capacity", "funnel", "money", "interest"]
