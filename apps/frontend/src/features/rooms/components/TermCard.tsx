import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatCalendarRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import { type TermOccupancy } from "@/features/rooms/api/roomSchemas"

type TermState = "free" | "full" | "noBeds" | "short"

/** More confirmed than places comes first: it needs the organizer's action. */
const stateOf = (term: TermOccupancy): TermState => {
  if (term.confirmed > term.capacity) return "short"
  if (term.capacity === 0) return "noBeds"
  return term.free > 0 ? "free" : "full"
}

export function TermCard({
  term,
  organizationId,
  eventId,
}: {
  term: TermOccupancy
  organizationId: string
  eventId: string
}) {
  const state = stateOf(term)
  const shortage = term.confirmed - term.capacity
  const filled = term.capacity > 0 ? Math.min(100, (term.confirmed / term.capacity) * 100) : 0
  const params = { organizationId, eventId }

  return (
    <li className="min-w-0">
      <Card
        padding="none"
        className="h-full"
      >
        <section
          aria-label={`Termín ${term.label}`}
          className="flex h-full flex-col gap-3 p-3"
        >
          <div className="min-w-0">
            <h3 className="font-medium wrap-break-word">{term.label}</h3>
            <p className="text-sm text-muted-foreground">
              {formatCalendarRange(term.startDate, term.endDate)}
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <div className="shrink-0">
              <p className="text-sm text-muted-foreground">Volná místa</p>
              <p
                className={cn(
                  "font-mono text-2xl font-semibold tabular-nums",
                  state === "free" && "text-success",
                  state === "short" && "text-destructive",
                )}
              >
                {term.free}
              </p>
            </div>
            {state === "short" ? (
              <p className="ml-auto max-w-full text-right text-sm text-destructive">
                Chybí {shortage} {countLabel(shortage, "místo", "místa", "míst")}
              </p>
            ) : state === "full" ? (
              <p className="ml-auto max-w-full text-right text-sm text-muted-foreground">
                Termín je plně obsazený
              </p>
            ) : state === "noBeds" ? (
              <p className="ml-auto max-w-full text-right text-sm text-muted-foreground">
                Termín nemá dostupná lůžka
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <p className="text-sm">
              <span className="font-mono tabular-nums">{term.confirmed}</span>{" "}
              {countLabel(term.confirmed, "potvrzený", "potvrzení", "potvrzených")} z kapacity{" "}
              <span className="font-mono tabular-nums">{term.capacity}</span>
            </p>
            {/* The sentence above says the same; the bar only shows it at a glance. */}
            <Progress
              value={filled}
              aria-hidden
            />
          </div>

          <p className="text-sm text-muted-foreground">
            Náhradníci mimo kapacitu:{" "}
            <span className="font-mono text-foreground tabular-nums">{term.waitlisted}</span>
          </p>

          <div className="mt-auto flex flex-wrap justify-end gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
            >
              <Link
                to={ROUTES.eventRooms}
                params={params}
                search={{ tab: "split", term: term.id, view: "assignment" }}
                aria-label={`Rozdělení – ${term.label}`}
              >
                Rozdělení
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
            >
              <Link
                to={ROUTES.eventRooms}
                params={params}
                search={{ tab: "rooms", term: term.id }}
                aria-label={`Pokoje a kapacity – ${term.label}`}
              >
                Pokoje a kapacity
              </Link>
            </Button>
          </div>
        </section>
      </Card>
    </li>
  )
}

function countLabel(count: number, one: string, few: string, many: string) {
  const tens = count % 100
  const units = count % 10
  if (count === 1) return one
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return few
  return many
}
