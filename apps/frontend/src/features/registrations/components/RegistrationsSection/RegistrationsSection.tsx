import { useMemo } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { RefreshButton } from "@/components/RefreshButton"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPragueDateTime } from "@/lib/date"

import { eventRegistrationsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { type RegistrationFilter } from "@/features/registrations/api/eventRegistrationSchemas"
import { RegistrationFilters } from "@/features/registrations/components/RegistrationsSection/RegistrationFilters"
import { RegistrationsResult } from "@/features/registrations/components/RegistrationsSection/RegistrationsResult"
import type { ListTerm } from "@/features/registrations/lib/registrationList"
import {
  getRegistrationView,
  registrationCountLabel,
} from "@/features/registrations/lib/registrationList"

type RegistrationsSectionProps = {
  organizationId: string
  eventId: string
  /** Terms of the event in their order: the term filter and the groups of the table. */
  terms: ListTerm[]
  filter: RegistrationFilter
  onFilterChange: (filter: RegistrationFilter) => void
}

// The registrations of one event in brand G: the filters in a card beside the
// table, the rows grouped by term, oldest first. "Aktualizovat" reloads with
// the same filters; a failed reload keeps the last list and says so, and a
// failed first load is never shown as an empty one.
export function RegistrationsSection({
  organizationId,
  eventId,
  terms,
  filter,
  onFilterChange,
}: RegistrationsSectionProps) {
  // Another filter keeps the previous rows until its own arrive, so the page
  // does not shrink and move the organizer away from the filters.
  const query = useQuery({
    ...eventRegistrationsQueryOptions(organizationId, eventId, filter),
    placeholderData: keepPreviousData,
  })
  const { data } = query
  const view = useMemo(
    () => (data ? getRegistrationView(data.registrations, terms, filter) : undefined),
    [data, terms, filter],
  )

  return (
    <section
      aria-label="Seznam přihlášek"
      aria-busy={query.isFetching}
      className="@container/registrations space-y-4"
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-4">
        <p
          className="text-sm text-muted-foreground"
          aria-live="polite"
        >
          {data && view ? registrationCountLabel(view, data.total) : null}
        </p>
        <RefreshButton
          isRefreshing={query.isFetching}
          onRefresh={() => query.refetch()}
        />
      </div>
      {/* The panel, rather than the viewport, must have room for both filters and the table. */}
      <div className="flex flex-col items-start gap-6 @5xl/registrations:flex-row">
        <div className="registrations-filter-sticky w-full @5xl/registrations:w-60 @5xl/registrations:shrink-0">
          <div className="registrations-filter-scroll">
            <RegistrationFilters
              terms={terms}
              filter={filter}
              onChange={onFilterChange}
            />
          </div>
        </div>
        <div className="w-full min-w-0 flex-1 space-y-4">
          {query.isError ? (
            <LoadError
              shownFrom={data ? query.dataUpdatedAt : undefined}
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : null}
          {data && view ? (
            <RegistrationsResult
              organizationId={organizationId}
              eventId={eventId}
              total={data.total}
              view={view}
              onClearFilters={() => onFilterChange({})}
            />
          ) : query.isPending ? (
            <LoadingBlock
              label="Načítání přihlášek"
              className="space-y-2"
            >
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </LoadingBlock>
          ) : null}
          {data && !query.isError ? (
            <p className="text-sm text-muted-foreground">
              Aktualizováno {formatPragueDateTime(new Date(query.dataUpdatedAt).toISOString())}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
