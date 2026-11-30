import type { ReactNode } from "react"
import { IconArrowRight } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { formatBeds } from "@/lib/beds"
import { formatCzk } from "@/lib/money"

import { eventRegistrationsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { PaymentStateBadge } from "@/features/registrations/components/PaymentStateBadge"
import { summarizeEvent, type OverviewTerm } from "@/features/registrations/lib/overviewSummary"

type EventOverviewSummaryProps = {
  organizationId: string
  eventId: string
  terms: OverviewTerm[]
}

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))

// Registrations, occupancy and payments of one event in brand G (S5-T03-2):
// the figure first, short labelled rows under it, and the way to the screen
// where it is handled. While loading or after a failure it never shows the
// missing values as zeros.
export function EventOverviewSummary({
  organizationId,
  eventId,
  terms,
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
        className="grid gap-4 md:grid-cols-3"
      >
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </LoadingBlock>
    )
  }

  const summary = summarizeEvent(query.data.registrations, terms)
  const params = { organizationId, eventId }

  return (
    <PageSection title="Souhrn akce">
      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          title="Přihlášky"
          figure={summary.registrationCount}
          action={
            <Link
              to={ROUTES.eventRegistrations}
              params={params}
            >
              Zobrazit přihlášky
              <IconArrowRight aria-hidden />
            </Link>
          }
        >
          <dl className="space-y-1">
            <StatRow label="Náhradníci">{summary.waitlistedTotal}</StatRow>
          </dl>
        </SummaryCard>

        <SummaryCard
          title="Obsazenost"
          figure={`${summary.confirmedTotal} / ${summary.capacityTotal}`}
          action={
            <Link
              to={ROUTES.eventRooms}
              params={params}
            >
              Zobrazit ubytování
              <IconArrowRight aria-hidden />
            </Link>
          }
        >
          <ul className="space-y-3">
            {summary.terms.map(({ term, confirmed }) => (
              <li
                key={term.id}
                className="space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">{term.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
                    {term.capacity > 0 && confirmed >= term.capacity ? (
                      <Badge variant="warning">Plno</Badge>
                    ) : null}
                    {confirmed} z {formatBeds(term.capacity)}
                  </span>
                </div>
                <Progress
                  value={percent(confirmed, term.capacity)}
                  aria-label={`Obsazenost termínu ${term.label}`}
                />
              </li>
            ))}
          </ul>
        </SummaryCard>

        <SummaryCard
          title="Platby"
          figure={formatCzk(summary.paidMinor)}
          caption={`z ${formatCzk(summary.amountDueMinor)}`}
          action={
            <Link
              to={ROUTES.eventRegistrations}
              params={params}
              search={{ payment: "unpaid" }}
            >
              Zobrazit nezaplacené
              <IconArrowRight aria-hidden />
            </Link>
          }
        >
          <dl className="space-y-2">
            <StatRow label={<PaymentStateBadge state="paid" />}>{summary.paidCount}</StatRow>
            <StatRow label={<PaymentStateBadge state="partial" />}>{summary.partialCount}</StatRow>
            <StatRow label={<PaymentStateBadge state="unpaid" />}>{summary.unpaidCount}</StatRow>
          </dl>
        </SummaryCard>
      </div>
    </PageSection>
  )
}

type SummaryCardProps = {
  title: string
  /** The figure the card is about. */
  figure: ReactNode
  /** A short unit or comparison under the figure, e.g. „z 9 000 Kč“. */
  caption?: string
  children: ReactNode
  /** A link to the screen where it is handled. */
  action: ReactNode
}

function SummaryCard({ title, figure, caption, children, action }: SummaryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 text-sm">
          <p>
            <span className="block font-mono text-h1">{figure}</span>
            {caption ? <span className="block text-muted-foreground">{caption}</span> : null}
          </p>
          {children}
        </div>
      </CardContent>
      <CardFooter className="mt-auto">
        <Button
          asChild
          variant="outline"
          size="sm"
        >
          {action}
        </Button>
      </CardFooter>
    </Card>
  )
}

function StatRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt>{label}</dt>
      <dd className="font-mono">{children}</dd>
    </div>
  )
}
