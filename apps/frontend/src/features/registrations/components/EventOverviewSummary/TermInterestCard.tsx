import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"

import { OverviewStatisticsCard } from "@/features/registrations/components/EventOverviewSummary/OverviewStatisticsCard"
import { byUrgency, type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

type TermInterestCardProps = {
  organizationId: string
  eventId: string
  terms: TermOccupancy[]
}

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))

// Confirmed participations versus that term's available beds, most urgent first.
export function TermInterestCard({ organizationId, eventId, terms }: TermInterestCardProps) {
  const params = { organizationId, eventId }
  const shown = byUrgency(terms)
  return (
    <OverviewStatisticsCard
      title="Obsazenost termínů"
      summary="Potvrzené účasti v poměru k dostupným lůžkům."
    >
      {shown.length === 0 ? (
        <p className="my-auto text-sm text-muted-foreground">Akce zatím nemá žádné termíny.</p>
      ) : (
        <ul className="flex flex-1 flex-col gap-2 text-sm">
          {shown.map(({ term, confirmed, pending, waitlisted }) => (
            <li key={term.id}>
              <Link
                to={ROUTES.eventRegistrations}
                params={params}
                search={
                  pending > 0
                    ? { view: "evaluation", evaluationTerm: term.id }
                    : { termId: term.id }
                }
                className="-mx-2 block space-y-1 rounded-md px-2 py-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex items-start justify-between gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words">{term.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatCalendarRange(term.startDate, term.endDate)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono font-medium tabular-nums">
                    {term.capacity > 0
                      ? `${confirmed} z ${formatBeds(term.capacity)}`
                      : `Potvrzené účasti: ${confirmed} · kapacita: ${formatBeds(term.capacity)}`}
                  </span>
                </span>
                {term.capacity > 0 ? (
                  <Progress
                    value={percent(confirmed, term.capacity)}
                    aria-label={`Potvrzené účasti termínu ${term.label}: ${confirmed} z ${formatBeds(term.capacity)}`}
                  />
                ) : null}
                {pending > 0 || waitlisted > 0 ? (
                  <span className="flex flex-wrap gap-2">
                    {pending > 0 ? (
                      <Badge variant="warning">Čeká na vyhodnocení: {pending}</Badge>
                    ) : null}
                    {waitlisted > 0 ? (
                      <Badge variant="secondary">Náhradníci: {waitlisted}</Badge>
                    ) : null}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </OverviewStatisticsCard>
  )
}
