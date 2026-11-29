import { useQueries } from "@tanstack/react-query"

import { placementsQueryOptions } from "@/features/accommodation/api/placementQueryOptions"

export type PlacedRegistrations = {
  /** Registrations with a room in at least one term; unknown while loading or after a failure. */
  placed?: number
  /** Confirmed places (registration × term) still without a room. */
  unplaced?: number
  isLoading: boolean
  hasFailed: boolean
}

// The room placements of every term, summed for the overview. The queries are
// the ones of the placement board, so the overview and the board share them.
export function usePlacedRegistrations(
  organizationId: string,
  eventId: string,
  terms: { id: string }[],
): PlacedRegistrations {
  const queries = useQueries({
    queries: terms.map((term) => placementsQueryOptions(organizationId, eventId, term.id)),
  })
  const isLoading = queries.some((query) => query.isPending)
  const hasFailed = queries.some((query) => query.isError)
  if (isLoading || hasFailed) return { isLoading, hasFailed }

  const people = queries.flatMap((query) => query.data?.people ?? [])
  return {
    placed: new Set(
      people.filter((person) => person.roomId !== null).map((person) => person.registrationId),
    ).size,
    unplaced: people.filter((person) => person.roomId === null).length,
    isLoading,
    hasFailed,
  }
}
