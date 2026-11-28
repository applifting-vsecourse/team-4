import { type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { OverviewCard } from "@/components/OverviewCard"
import { PageSection } from "@/components/PageSection"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCzk } from "@/lib/money"

import { eventRegistrationsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { ApplicationsTrendChart } from "@/features/registrations/components/ApplicationsTrendChart"
import { TermInterestCard } from "@/features/registrations/components/TermInterestCard"
import {
  countApplicationsByDay,
  summarizeEvent,
  type OverviewTerm,
} from "@/features/registrations/lib/overviewSummary"

type EventOverviewSummaryProps = {
  organizationId: string
  eventId: string
  terms: OverviewTerm[]
  /** The cards of the other sections, shown after the cards of Přihlášky and Platby. */
  children?: ReactNode
}

// Charts and one card per section of the event (S5-06). While loading or after a
// failure it never shows the missing values as zeros.
export function EventOverviewSummary({
  organizationId,
  eventId,
  terms,
  children,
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
      <LoadingBlock
        label="Načítání souhrnu"
        className="grid gap-4 md:grid-cols-2"
      >
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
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

  return (
    <PageSection title="Souhrn akce">
      <div className="grid gap-4 md:grid-cols-2">
        <ApplicationsTrendChart
          organizationId={organizationId}
          eventId={eventId}
          days={countApplicationsByDay(query.data.registrations)}
        />
        <TermInterestCard
          organizationId={organizationId}
          eventId={eventId}
          terms={summary.terms}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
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

        {children}
      </div>
    </PageSection>
  )
}
