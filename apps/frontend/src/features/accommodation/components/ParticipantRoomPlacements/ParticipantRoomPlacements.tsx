import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Skeleton } from "@/components/ui/skeleton"

import { participantPlacementsQueryOptions } from "@/features/accommodation/api/participantPlacementQueryOptions"
import { TermPlacement } from "@/features/accommodation/components/ParticipantRoomPlacements/TermPlacement"

type ParticipantRoomPlacementsProps = {
  registrationId: string
  /** The confirmed terms of the registration as the detail shows them. */
  confirmedTermIds: readonly string[]
  /** Render only this term inside the compact registration term list. */
  termId?: string
  compact?: boolean
}

// The own room and the state of the own roommate wishes of each confirmed term.
// A term whose rooms the organizer has not published shows neither; a failed
// load is an error, never "not published" or "no room".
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
