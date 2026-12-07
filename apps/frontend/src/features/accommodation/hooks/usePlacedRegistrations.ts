import { useQueries } from "@tanstack/react-query"

import { placementsQueryOptions } from "@/features/accommodation/api/placementQueryOptions"
import type { TermPlacements } from "@/features/accommodation/api/placementSchemas"

/** The rooms of one term as Ubytování saves them. */
export type TermRoomUse = {
  termId: string
  /** Beds and extra beds of the rooms available in the term. */
  beds: number
  /** Confirmed participations of the term. */
  confirmed: number
  /** Confirmed with a saved room in this term. */
  placed: number
  unplaced: number
}

export type PlacedRegistrations = {
  /** Registrations with a room in at least one term; unknown while loading or after a failure. */
  placed?: number
  /** Confirmed places (registration × term) still without a room. */
  unplaced?: number
  /** Per term, in the order of the terms passed in. */
  terms?: TermRoomUse[]
  isLoading: boolean
  hasFailed: boolean
}

/** A person counts in each term on their own: a room in one term leaves another without one. */
export function termRoomUse(termId: string, data: TermPlacements): TermRoomUse {
  const placed = data.people.filter((person) => person.roomId !== null).length
  return {
    termId,
    beds: data.rooms
      .filter((room) => room.isAvailable)
      .reduce((sum, room) => sum + room.baseBeds + room.extraBeds, 0),
    confirmed: data.people.length,
    placed,
    unplaced: data.people.length - placed,
  }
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

  const perTerm = terms.flatMap((term, index) => {
    const data = queries[index]?.data
    return data ? [termRoomUse(term.id, data)] : []
  })
  const people = queries.flatMap((query) => query.data?.people ?? [])
  return {
    placed: new Set(
      people.filter((person) => person.roomId !== null).map((person) => person.registrationId),
    ).size,
    unplaced: perTerm.reduce((sum, term) => sum + term.unplaced, 0),
    terms: perTerm,
    isLoading,
    hasFailed,
  }
}
