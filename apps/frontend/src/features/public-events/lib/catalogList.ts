import { formatCalendarRange } from "@/lib/date"

import { catalogPhotoUrl } from "@/features/public-events/api/publicEventQueryOptions"
import { type CatalogItem } from "@/features/public-events/api/publicEventSchemas"
import { type PublicEventRegistrationStatus } from "@/features/public-events/components/PublicEventDetail/PublicEventDetail"
import { getPublicEventRegistrationStatus } from "@/features/public-events/lib/publicEventDetail"

export type CatalogEventItem = {
  publicId: string
  name: string
  organizationName: string
  location: string
  registrationStatus: PublicEventRegistrationStatus
  /** Already formatted, one entry per term; the label only when there are several. */
  terms: { id: string; label: string | null; dates: string }[]
  /** Image uploaded by the organizer; `null` shows the default image. */
  imageUrl: string | null
}

/**
 * A catalog item as the card shows it. The term label is shown only when there
 * are several terms to tell apart; the API order (by start date) is kept.
 */
export function toCatalogEventItem(item: CatalogItem): CatalogEventItem {
  return {
    publicId: item.publicId,
    name: item.name,
    organizationName: item.organizationName,
    location: item.location,
    registrationStatus: getPublicEventRegistrationStatus(
      item.registrationStatus,
      item.terms.length > 0,
    ),
    terms: item.terms.map((term) => ({
      id: term.id,
      label: item.terms.length > 1 ? term.label : null,
      dates: formatCalendarRange(term.startDate, term.endDate),
    })),
    imageUrl: item.coverPhotoId ? catalogPhotoUrl(item.publicId, item.coverPhotoId) : null,
  }
}

/** How many catalog events the landing page previews. */
export const CATALOG_PREVIEW_SIZE = 3
