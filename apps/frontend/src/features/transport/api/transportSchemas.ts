import { z } from "zod"

// The journeys of an event per term and direction, as the server works them out
// from the confirmed terms.

/** The two journeys of a stay. */
export const tripDirectionSchema = z.enum(["there", "back"])
export type TripDirection = z.infer<typeof tripDirectionSchema>

export const travellerSchema = z.object({
  registrationId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  /** The note for this direction; "" is none. */
  note: z.string(),
  /** Marked as boarded on exactly this journey. */
  isBoarded: z.boolean(),
})

export const boardingSchema = z.object({ isBoarded: z.boolean() })

export const tripSchema = z.object({
  /** The term's start there, its end back. */
  date: z.string(),
  own: z.number().int().nonnegative(),
  shared: z.number().int().nonnegative(),
  /** Registered before transport was asked. */
  unanswered: z.number().int().nonnegative(),
  /** By the shared transport, by surname. */
  travellers: z.array(travellerSchema),
})

export const termTripsSchema = z.object({
  id: z.string().uuid(),
  label: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  there: tripSchema,
  back: tripSchema,
})

export const eventTransportSchema = z.object({ terms: z.array(termTripsSchema) })

export type Traveller = z.infer<typeof travellerSchema>
export type Trip = z.infer<typeof tripSchema>
export type TermTrips = z.infer<typeof termTripsSchema>
export type EventTransport = z.infer<typeof eventTransportSchema>
