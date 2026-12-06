import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatCalendarRange, formatPragueDateTime } from "@/lib/date"
import { cn } from "@/lib/utils"

import { type TermOccupancy } from "@/features/rooms/api/roomSchemas"

type OccupancySectionProps = {
  organizationId: string
  eventId: string
  terms: TermOccupancy[]
  /** When the shown counts were read from the server (ms since epoch). */
  updatedAt: number
  isRefreshing: boolean
  /** The last refresh failed; `terms` are still from the one before. */
  hasRefreshFailed: boolean
  onRefresh: () => unknown
}

// One card per term (S2-10, #536): free places first, the confirmed
// participants against the capacity, the waiting ones apart (they hold no
// place) and links to the term's Rozdělení and Pokoje a kapacity. The counts
// are read on demand only: "Aktualizovat" reloads them, and a failed reload
// keeps the last good ones, labelled as such.
export function OccupancySection({
  organizationId,
  eventId,
  terms,
  updatedAt,
  isRefreshing,
  hasRefreshFailed,
  onRefresh,
}: OccupancySectionProps) {
  const updated = formatPragueDateTime(new Date(updatedAt).toISOString())

  return (
    <PageSection
      title="Obsazenost po termínech"
      isBusy={isRefreshing}
      actions={
        terms.length > 0 ? (
          <RefreshButton
            isRefreshing={isRefreshing}
            onRefresh={onRefresh}
          />
        ) : null
      }
    >
      {terms.length === 0 ? (
        <Notice
          tone="info"
          title="Akce zatím nemá žádné termíny, pokoje tedy nemají kde být dostupné."
        >
          <Link
            to={ROUTES.eventSettings}
            hash="terms-heading"
            params={{ organizationId, eventId }}
            className="text-foreground underline"
          >
            Přidat termín
          </Link>
        </Notice>
      ) : (
        <div className="space-y-3">
          {hasRefreshFailed ? (
            <LoadError
              title="Aktualizace se nezdařila"
              shownFrom={updatedAt}
              isRetrying={isRefreshing}
              onRetry={onRefresh}
            />
          ) : null}

          {/* The cards fill the width and wrap by the space they get. */}
          <div className="@container">
            <ul
              aria-label="Obsazenost termínů"
              className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3 @7xl:grid-cols-4"
            >
              {terms.map((term) => (
                <TermCard
                  key={term.id}
                  term={term}
                  organizationId={organizationId}
                  eventId={eventId}
                />
              ))}
            </ul>
          </div>

          {hasRefreshFailed ? null : (
            <p className="text-sm text-muted-foreground">Aktualizováno {updated}</p>
          )}
        </div>
      )}
    </PageSection>
  )
}

type TermState = "free" | "full" | "noBeds" | "short"

/** More confirmed than places comes first: it needs the organizer's action. */
const stateOf = (term: TermOccupancy): TermState => {
  if (term.confirmed > term.capacity) return "short"
  if (term.capacity === 0) return "noBeds"
  return term.free > 0 ? "free" : "full"
}

function TermCard({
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
