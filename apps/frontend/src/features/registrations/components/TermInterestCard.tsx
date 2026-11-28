import { ROUTES } from "@/app/routes"
import { CardLink } from "@/components/CardLink"
import { Progress } from "@/components/ui/progress"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"

import { type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

type TermInterestCardProps = {
  organizationId: string
  eventId: string
  terms: TermOccupancy[]
}

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))

// Zájem o termíny: per term the confirmed places of the capacity, and under
// the bar who else waits for a decision or a free place.
export function TermInterestCard({ organizationId, eventId, terms }: TermInterestCardProps) {
  const hasDetails = terms.some(({ pending, waitlisted }) => pending > 0 || waitlisted > 0)

  return (
    <CardLink
      title="Zájem o termíny"
      to={ROUTES.eventRooms}
      params={{ organizationId, eventId }}
    >
      <ul className="space-y-3 text-sm">
        {terms.map(({ term, confirmed, pending, waitlisted }) => (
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
            {hasDetails ? (
              // Every term keeps the line, so they all take the same room.
              <p className="min-h-5 text-muted-foreground">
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
    </CardLink>
  )
}
