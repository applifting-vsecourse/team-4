import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"

import { byUrgency, type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

type TermInterestCardProps = {
  organizationId: string
  eventId: string
  terms: TermOccupancy[]
}

// More terms would make the card longer than the charts beside it.
const MAX_TERMS = 4

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))

// Zájem o termíny: the confirmed places of each term's capacity, most urgent
// first. A row opens the evaluation of that term while someone waits for a
// decision, otherwise the term's registrations.
export function TermInterestCard({ organizationId, eventId, terms }: TermInterestCardProps) {
  const params = { organizationId, eventId }
  const shown = byUrgency(terms).slice(0, MAX_TERMS)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Zájem o termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1 text-sm">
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
                className="-mx-2 block space-y-1 rounded-md px-2 py-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {term.label}{" "}
                    <span className="text-muted-foreground">
                      ({formatCalendarRange(term.startDate, term.endDate)})
                    </span>
                  </span>
                  <span className="shrink-0 font-medium">
                    {confirmed} z {formatBeds(term.capacity)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Progress
                    value={percent(confirmed, term.capacity)}
                    aria-label={`Obsazenost termínu ${term.label}`}
                  />
                  {pending > 0 ? <Badge variant="warning">{pending} čeká</Badge> : null}
                  {waitlisted > 0 ? <Badge variant="secondary">{waitlisted} náhr.</Badge> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {terms.length > shown.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            a dalších {terms.length - shown.length}{" "}
            {terms.length - shown.length < 5 ? "termíny" : "termínů"}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
