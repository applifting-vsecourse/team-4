import { normalizeSearch } from "@/lib/search"

import type { CatalogFilter } from "@/features/public-events/api/publicEventSchemas"

const hasText = (value: string | undefined) => normalizeSearch(value) !== ""

/** Whether any search or filter is on, so "Zrušit filtry" has something to clear. */
export function isCatalogFiltered(filter: CatalogFilter): boolean {
  return (
    hasText(filter.q) ||
    hasText(filter.place) ||
    filter.from !== undefined ||
    filter.to !== undefined ||
    filter.open === true
  )
}
