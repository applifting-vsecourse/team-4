import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { formatPragueDateTime } from "@/lib/date"

import { type TermOccupancy } from "@/features/rooms/api/roomSchemas"
import { TermCard } from "@/features/rooms/components/TermCard"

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

// One card per term: free places first, the confirmed participants against the
// capacity, the waiting ones apart (they hold no place) and links to the term's
// Rozdělení and Pokoje a kapacity. The counts are read on demand only:
// "Aktualizovat" reloads them, and a failed reload keeps the last good ones,
// labelled as such.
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
