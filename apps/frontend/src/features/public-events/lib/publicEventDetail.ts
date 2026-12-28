import { splitConditions } from "@/lib/conditions"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { formatPhone } from "@/lib/phone"

import { catalogPhotoUrl } from "@/features/public-events/api/publicEventQueryOptions"
import { type CatalogEvent } from "@/features/public-events/api/publicEventSchemas"

export type PublicEventPhoto = { src: string; alt: string }

export type PublicEventRegistrationStatus = "open" | "not-open" | "closed" | "no-terms"

export type PublicEventDetailTerm = {
  id: string
  label: string
  dates: string
  // Already formatted, e.g. "2 400 Kč".
  price: string
  // Shown only when the organizer allows public free spots, e.g. "Volná místa: 12".
  // No such setting exists yet, so the detail never sets it.
  freeSpots?: string
  // Capacity is full or zero: a registration still lands among the substitutes.
  isWaitlist?: boolean
}

export type PublicEventContact = { name: string | null; email: string | null; phone?: string }

/** The public detail of an event, every value already formatted. */
export type PublicEventDetailData = {
  publicId: string
  name: string
  organizationName: string
  description: string
  location: string
  /** From the first term's start to the last term's end; none without terms. */
  dates: string | null
  /** The cheapest term; `isRange` when the terms differ in price. */
  priceFrom: { amount: string; isRange: boolean } | null
  photos: PublicEventPhoto[]
  terms: PublicEventDetailTerm[]
  conditions: string[]
  // The organizer left the public contact empty.
  contact: PublicEventContact | null
  registrationStatus: PublicEventRegistrationStatus
}

/**
 * A closed registration says so even without terms; otherwise an event without
 * terms cannot be registered for yet, whatever its status.
 */
/** Shared public rule for registration availability on detail and catalog cards. */
export const getPublicEventRegistrationStatus = (
  status: CatalogEvent["registrationStatus"],
  hasTerms: boolean,
): PublicEventRegistrationStatus => {
  if (status === "closed") return "closed"
  if (!hasTerms) return "no-terms"
  return status
}

/**
 * The dates of a single term, or how many terms there are: a range from the first to the last of
 * several terms would read as one continuous stay. Nothing without terms.
 */
export function eventDates(terms: { startDate: string; endDate: string }[]) {
  if (terms.length === 0) return null
  if (terms.length === 1) return formatCalendarRange(terms[0]!.startDate, terms[0]!.endDate)
  return terms.length <= 4 ? `${terms.length} termíny` : `${terms.length} termínů`
}

/** The lowest price, and whether the terms differ in price („od 1 200 Kč“). */
function priceFrom(terms: CatalogEvent["terms"]) {
  if (terms.length === 0) return null
  const prices = terms.map((term) => term.priceMinor)
  return { amount: formatCzk(Math.min(...prices)), isRange: new Set(prices).size > 1 }
}

/** The catalog detail as the page shows it: formatted, nothing invented. */
export function toPublicEventDetail(publicId: string, event: CatalogEvent): PublicEventDetailData {
  return {
    publicId,
    name: event.name,
    organizationName: event.organizationName,
    description: event.description,
    location: event.location,
    dates: eventDates(event.terms),
    priceFrom: priceFrom(event.terms),
    photos: event.photos.map((photo, index) => ({
      src: catalogPhotoUrl(publicId, photo.id),
      alt: `Fotka ${index + 1} akce ${event.name}`,
    })),
    terms: event.terms.map((term) => ({
      id: term.id,
      label: term.label,
      dates: formatCalendarRange(term.startDate, term.endDate),
      price: formatCzk(term.priceMinor),
    })),
    conditions: splitConditions(event.conditions),
    contact: event.contact
      ? {
          name: event.contact.name ?? null,
          email: event.contact.email ?? null,
          phone: event.contact.phone ? formatPhone(event.contact.phone) : undefined,
        }
      : null,
    registrationStatus: getPublicEventRegistrationStatus(
      event.registrationStatus,
      event.terms.length > 0,
    ),
  }
}
