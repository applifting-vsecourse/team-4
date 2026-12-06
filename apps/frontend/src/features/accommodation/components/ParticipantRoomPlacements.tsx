import { useId } from "react"
import { useQuery } from "@tanstack/react-query"

import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCalendarRange } from "@/lib/date"

import { participantPlacementsQueryOptions } from "@/features/accommodation/api/participantPlacementQueryOptions"
import type { ParticipantTermPlacement } from "@/features/accommodation/api/participantPlacementSchemas"
import { wishStateBadge } from "@/features/accommodation/lib/roomProposalView"

type ParticipantRoomPlacementsProps = {
  registrationId: string
  /** The confirmed terms of the registration as the detail shows them. */
  confirmedTermIds: readonly string[]
  /** Render only this term inside the compact registration term list. */
  termId?: string
  compact?: boolean
}

// Moje přihlášky → Detail přihlášky → Ubytování (S4-02): the own room
// and the state of the own roommate wishes of each confirmed term. A term
// whose rooms the organizer has not published shows neither; a failed load
// is an error, never "not published" or "no room".
export function ParticipantRoomPlacements({
  registrationId,
  confirmedTermIds,
  termId,
  compact: isCompact = false,
}: ParticipantRoomPlacementsProps) {
  const query = useQuery(participantPlacementsQueryOptions(registrationId, confirmedTermIds))
  const terms = query.data?.terms.filter((term) => !termId || term.termId === termId) ?? []

  return (
    <section
      aria-labelledby={isCompact ? undefined : "room-placements-heading"}
      className={isCompact ? "min-w-0" : "space-y-3 border-t border-border pt-4"}
    >
      {!isCompact ? (
        <h3
          id="room-placements-heading"
          className="text-sm font-semibold"
        >
          Rozdělení pokojů
        </h3>
      ) : null}
      {query.isError ? (
        isCompact && confirmedTermIds[0] !== termId ? (
          <p className="text-sm text-muted-foreground">Údaje o ubytování nejsou dostupné.</p>
        ) : (
          <LoadError
            title="Rozdělení pokojů se nepodařilo načíst"
            onRetry={query.refetch}
            isRetrying={query.isFetching}
          />
        )
      ) : !query.data ? (
        isCompact ? (
          <Skeleton className="h-5 w-28" />
        ) : (
          <LoadingBlock label="Načítání rozdělení pokojů">
            <Skeleton className="h-20 w-full" />
          </LoadingBlock>
        )
      ) : (
        <div className={isCompact ? "space-y-2" : "space-y-6"}>
          {terms.map((term) => (
            <TermPlacement
              key={term.termId}
              term={term}
              compact={isCompact}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function TermPlacement({
  term,
  compact: isCompact = false,
}: {
  term: ParticipantTermPlacement
  compact?: boolean
}) {
  const headingId = useId()

  if (isCompact) {
    return (
      <div className="space-y-2 text-sm">
        {term.isPublished ? (
          <p className="wrap-break-word">
            {term.room ? (
              <>
                Ubytování: <span className="font-medium">{term.room.label}</span>
              </>
            ) : (
              "Pokoj zatím nepřiřazen"
            )}
          </p>
        ) : (
          <p className="text-muted-foreground">Rozdělení pokojů zatím není zveřejněné.</p>
        )}
        {term.isPublished && term.wishes.length > 0 ? (
          <div className="space-y-1">
            <h2
              id={`${headingId}-wishes`}
              className="text-sm font-semibold"
            >
              Stav přání pro tento termín
            </h2>
            <ul
              aria-labelledby={`${headingId}-wishes`}
              className="space-y-1"
            >
              {term.wishes.map((wish) => {
                const badge = wishStateBadge(wish.state)
                return (
                  <li
                    key={wish.registrationId}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                  >
                    <span className="min-w-0 wrap-break-word">{wish.name}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : term.isPublished ? (
          <p className="text-sm text-muted-foreground">
            Pro tento termín nemáte žádné přání na spolubydlící.
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 not-first:border-t not-first:border-border not-first:pt-6"
    >
      <div className="space-y-1">
        <h3
          id={headingId}
          className="text-sm font-semibold wrap-break-word"
        >
          {term.label}
        </h3>
        <p className="text-sm text-muted-foreground">
          {formatCalendarRange(term.startDate, term.endDate)}
        </p>
      </div>
      {!term.isPublished ? (
        <Notice
          tone="info"
          title="Rozdělení pokojů zatím není zveřejněné."
        />
      ) : (
        <>
          <DefinitionList>
            <DefinitionRow label="Pokoj">
              {term.room ? (
                <span className="font-medium wrap-break-word">{term.room.label}</span>
              ) : (
                "Pokoj zatím není přidělen"
              )}
            </DefinitionRow>
          </DefinitionList>
          <div className="space-y-2">
            <h4
              id={`${headingId}-wishes`}
              className="text-sm text-muted-foreground"
            >
              Přání na spolubydlící
            </h4>
            {term.wishes.length === 0 ? (
              <p className="text-sm">Pro tento termín nemáte žádné přání na spolubydlící.</p>
            ) : (
              <ul
                aria-labelledby={`${headingId}-wishes`}
                className="space-y-2"
              >
                {term.wishes.map((wish) => {
                  const badge = wishStateBadge(wish.state)
                  return (
                    <li
                      key={wish.registrationId}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"
                    >
                      <span className="min-w-0 wrap-break-word">{wish.name}</span>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
