import { useEffect, useRef, useState } from "react"
import { useQueryErrorResetBoundary, useSuspenseInfiniteQuery } from "@tanstack/react-query"
import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router"

import { LoadError } from "@/components/LoadError"
import { PageHeader } from "@/components/PageHeader"
import { PublicShell } from "@/components/PublicShell"
import { Seo } from "@/components/Seo"

import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"
import { catalogListQueryOptions } from "@/features/public-events/api/publicEventQueryOptions"
import {
  catalogFilterSchema,
  type CatalogFilter,
} from "@/features/public-events/api/publicEventSchemas"
import { EventCatalogEmpty } from "@/features/public-events/components/EventCatalogEmpty"
import { EventCatalogFilters } from "@/features/public-events/components/EventCatalogFilters"
import { EventCatalogList } from "@/features/public-events/components/EventCatalogList"
import { EventCatalogMore } from "@/features/public-events/components/EventCatalogMore"
import { EventCatalogNoResults } from "@/features/public-events/components/EventCatalogNoResults"
import { isCatalogFiltered } from "@/features/public-events/lib/catalogFilter"
import { toCatalogEventItem } from "@/features/public-events/lib/catalogList"

// Veřejný katalog akcí: published events of all organizations, no sign-in. Each
// card leads to the event detail. Search and filters are in the URL, so a
// refresh, a retry and the way back keep them.
export const Route = createFileRoute("/events/")({
  validateSearch: catalogFilterSchema,
  loaderDeps: ({ search }) => ({ filter: search }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureInfiniteQueryData(catalogListQueryOptions(deps.filter)),
  component: CatalogPage,
  errorComponent: CatalogErrorPage,
})

function CatalogPage() {
  const filter = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useSuspenseInfiniteQuery(catalogListQueryOptions(filter))
  const isReloading = useRouterState({ select: (state) => state.isLoading })
  const results = data.pages.flatMap((page) => page.items)

  // Typing replaces the history entry; a picked date or the switch adds one,
  // so Back returns to the previous selection. The page keeps its scroll.
  // The URL follows a change only once the server has answered, so changes
  // are merged into the latest request, not into the URL they are waiting for.
  const requested = useRef(filter)
  useEffect(() => {
    requested.current = filter
  }, [filter])
  const request = (next: CatalogFilter) => {
    const isTyping = next.q !== requested.current.q || next.place !== requested.current.place
    requested.current = next
    void navigate({ search: next, replace: isTyping, resetScroll: false })
  }
  const setFilter = (patch: Partial<CatalogFilter>) => request({ ...requested.current, ...patch })
  // Both reset buttons end here, so text typed but not yet sent is dropped too.
  const [resetCount, setResetCount] = useState(0)
  const clearFilter = () => {
    setResetCount((count) => count + 1)
    request({})
  }

  return (
    <PublicShell header={<ParticipantAwareHeader />}>
      <Seo title="Katalog akcí" />
      <PageHeader title="Katalog akcí" />
      {results.length === 0 && !isCatalogFiltered(filter) ? (
        <EventCatalogEmpty />
      ) : (
        <div className="space-y-4">
          <EventCatalogFilters
            filter={filter}
            onChange={setFilter}
            onClear={clearFilter}
            resetToken={resetCount}
          />
          {results.length > 0 ? (
            <div
              aria-busy={isReloading}
              className="space-y-6"
            >
              <EventCatalogList events={results.map(toCatalogEventItem)} />
              {hasNextPage ? (
                <EventCatalogMore
                  onLoadMore={() => void fetchNextPage()}
                  isLoading={isFetchingNextPage}
                  isFailed={isFetchNextPageError}
                />
              ) : null}
            </div>
          ) : (
            <EventCatalogNoResults onClear={clearFilter} />
          )}
        </div>
      )}
    </PublicShell>
  )
}

// Loading failed (network, server): never shown as an empty catalog. A retry
// reloads the same URL, so the search and filters stay.
function CatalogErrorPage() {
  const router = useRouter()
  const { reset } = useQueryErrorResetBoundary()

  return (
    <PublicShell header={<ParticipantAwareHeader />}>
      <Seo title="Katalog akcí se nepodařilo načíst" />
      <PageHeader title="Katalog akcí" />
      <LoadError
        variant="page"
        title="Katalog se nepodařilo načíst"
        onRetry={() => {
          reset()
          void router.invalidate()
        }}
      />
    </PublicShell>
  )
}
