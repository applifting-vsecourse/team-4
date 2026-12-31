import { readApiError } from "@/lib/apiError"

import type { EventTransport, Trip, TripDirection } from "@/features/transport/api/transportSchemas"

/**
 * The server's reason where trying again would not help: someone left the list
 * since it loaded, or Premium ended.
 */
export function boardingFailure(error: unknown): string {
  const { code, message } = readApiError(error)
  return (code === "transport_traveller_not_on_trip" || code === "premium_required") && message
    ? message
    : "Nástup se nepodařilo uložit. Zkuste to znovu."
}

/** One traveller on one journey: the term, its direction and the date the list showed. */
export type Boarding = {
  termId: string
  direction: TripDirection
  date: string
  registrationId: string
}

/** Who boarded, out of the people on the journey's list now: "12/20". */
export function boardedOf(trip: Trip): { boarded: number; travellers: number } {
  return {
    boarded: trip.travellers.filter((traveller) => traveller.isBoarded).length,
    travellers: trip.travellers.length,
  }
}

export function formatBoarded(trip: Trip): string {
  const { boarded, travellers } = boardedOf(trip)
  return `${boarded}/${travellers}`
}

/** The loaded journeys with one saved mark applied; a journey whose date moved is left alone. */
export function withBoarding(
  transport: EventTransport,
  boarding: Boarding,
  isBoarded: boolean,
): EventTransport {
  return {
    terms: transport.terms.map((term) => {
      const trip = term[boarding.direction]
      if (term.id !== boarding.termId || trip.date !== boarding.date) return term
      return {
        ...term,
        [boarding.direction]: {
          ...trip,
          travellers: trip.travellers.map((traveller) =>
            traveller.registrationId === boarding.registrationId
              ? { ...traveller, isBoarded }
              : traveller,
          ),
        },
      }
    }),
  }
}
