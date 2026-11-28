import { ROUTES } from "@/app/routes"
import { CardLink } from "@/components/CardLink"
import { Progress } from "@/components/ui/progress"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"

import { nearestTerms, type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

type TermInterestCardProps = {
  organizationId: string
  eventId: string
  terms: TermOccupancy[]
}

// More terms would make the card longer than the chart beside it.
const MAX_TERMS = 4

const pluralTerms = (count: number) => (count < 5 ? "termíny" : "termínů")

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))

// Zájem o termíny: per term the confirmed places of the capacity, and under
// the bar who else waits for a decision or a free place.
export function TermInterestCard({ organizationId, eventId, terms }: TermInterestCardProps) {
  const shown = nearestTerms(terms, MAX_TERMS)

  return (
    <CardLink
      title="Zájem o termíny"
      to={ROUTES.eventRooms}
      params={{ organizationId, eventId }}
    >
      <ul className="space-y-4 text-sm">
        {shown.map(({ term, confirmed, pending, waitlisted }) => (
          <li
            key={term.id}
            className="space-y-1"
          >
            <div className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                {term.label}{" "}
                <span className="text-muted-foreground">
                  ({formatCalendarRange(term.startDate, term.endDate)})
                </span>
              </span>
              <span className="shrink-0 font-medium">
                {confirmed} z {formatBeds(term.capacity)}
              </span>
            </div>
            <Progress
              value={percent(confirmed, term.capacity)}
              aria-label={`Obsazenost termínu ${term.label}`}
            />
            {pending > 0 || waitlisted > 0 ? (
              <p className="text-muted-foreground">
                {[
                  pending > 0 ? `čeká na vyhodnocení ${pending}` : null,
                  waitlisted > 0 ? `náhradníků ${waitlisted}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      {terms.length > shown.length ? (
        <p className="mt-4 text-sm text-muted-foreground">
          a dalších {terms.length - shown.length} {pluralTerms(terms.length - shown.length)}
        </p>
      ) : null}
    </CardLink>
  )
}
