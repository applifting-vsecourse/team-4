import { normalizeSearch } from "@/lib/search"

import type {
  CatalogFilter,
  CatalogItem,
  CatalogPage,
} from "@/features/public-events/api/publicEventSchemas"

// What the catalog endpoint does with its query, for the MSW handlers: the
// filters apply to the whole list before it is cut into pages.

const DEFAULT_PAGE_SIZE = 12

const contains = (text: string, query: string) => normalizeSearch(text).includes(query)

/**
 * The events matching the search and every active filter, in list order. A
 * period matches an event when at least one of its terms shares a day with it,
 * both end days included.
 */
export function filterCatalog(items: CatalogItem[], filter: CatalogFilter): CatalogItem[] {
  const query = normalizeSearch(filter.q)
  const place = normalizeSearch(filter.place)
  const { from, to } = filter

  return items.filter(
    (item) =>
      (!query || contains(item.name, query) || contains(item.organizationName, query)) &&
      (!place || contains(item.location, place)) &&
      (!filter.open || item.registrationStatus === "open") &&
      ((from === undefined && to === undefined) ||
        item.terms.some(
          (term) => (!to || term.startDate <= to) && (!from || term.endDate >= from),
        )),
  )
}

/** One page of the filtered list; the cursor is the offset of the next page. */
export function pageOfCatalog(items: CatalogItem[], params: URLSearchParams): CatalogPage {
  const matching = filterCatalog(items, {
    q: params.get("q") ?? undefined,
    place: params.get("place") ?? undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
    open: params.get("open") === "true" ? true : undefined,
  })
  const offset = Number(params.get("cursor") ?? 0)
  const size = Number(params.get("limit") ?? DEFAULT_PAGE_SIZE)
  const next = offset + size
  return {
    items: matching.slice(offset, next),
    nextCursor: next < matching.length ? String(next) : null,
  }
}
