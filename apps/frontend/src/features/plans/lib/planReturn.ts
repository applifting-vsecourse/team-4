import { z } from "zod"

import { ROUTES } from "@/app/routes"
import type { PremiumSection } from "@/lib/premiumFeatures"

/**
 * The event section a locked Premium feature sent the organizer from. The
 * plan settings and its test payment carry it in the URL, so the way back
 * survives a refresh and the payment. Nastavení akce returns to its
 * Automatizace tab through the section's anchor.
 */
export const RETURN_SECTIONS = {
  rooms: { to: ROUTES.eventRooms, label: "Zpět na Ubytování" },
  meals: { to: ROUTES.eventMeals, label: "Zpět na Stravování" },
  transport: { to: ROUTES.eventTransport, label: "Zpět na Dopravu" },
  economy: { to: ROUTES.eventEconomy, label: "Zpět na Ekonomiku" },
  settings: {
    to: ROUTES.eventSettings,
    label: "Zpět na Nastavení akce",
    hash: "automation-heading",
  },
} as const satisfies Record<PremiumSection, { to: string; label: string; hash?: string }>

export type ReturnSection = keyof typeof RETURN_SECTIONS

const returnSectionSchema = z.enum(
  Object.keys(RETURN_SECTIONS) as [ReturnSection, ...ReturnSection[]],
)

/** Search params of the plan settings and the payment: the event and its section. */
export const planReturnSearchSchema = z.object({
  eventId: z.string().uuid().optional().catch(undefined),
  section: returnSectionSchema.optional().catch(undefined),
})

export type PlanReturn = z.infer<typeof planReturnSearchSchema>

export type ReturnTarget = {
  to: (typeof RETURN_SECTIONS)[ReturnSection]["to"] | typeof ROUTES.event
  params: { organizationId: string; eventId: string }
  label: string
  hash?: string
}

/** Where „Zpět“ leads: the section, the event without one, nowhere without an event. */
export function returnTarget(organizationId: string, from: PlanReturn): ReturnTarget | null {
  if (!from.eventId) return null
  const params = { organizationId, eventId: from.eventId }
  if (!from.section) return { to: ROUTES.event, params, label: "Zpět na přehled akce" }
  return { ...RETURN_SECTIONS[from.section], params }
}

/** The search params that keep the way back, without empty keys. */
export const returnSearch = (from: PlanReturn): PlanReturn =>
  from.eventId ? { eventId: from.eventId, section: from.section } : {}
