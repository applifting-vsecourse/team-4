import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { Skeleton } from "@/components/ui/skeleton"

import { eventToDoQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { ToDoList } from "@/features/registrations/components/EventToDo/ToDoList"
import { toDoItemsOf, type EventParams } from "@/features/registrations/lib/eventToDo"

// Tasks stay expanded inside their own tab; failed loads never mean all done.
export function EventToDo(params: EventParams) {
  const query = useQuery(eventToDoQueryOptions(params.organizationId, params.eventId))
  const items = query.data ? toDoItemsOf(query.data) : []
  const hiddenEmails = query.data
    ? query.data.failedEmails.total - query.data.failedEmails.registrations.length
    : 0
  const loadError = query.isError ? (
    <LoadError
      title="Úkoly k vyřízení se nepodařilo načíst"
      shownFrom={query.data ? query.dataUpdatedAt : undefined}
      isRetrying={query.isFetching}
      onRetry={() => query.refetch()}
    />
  ) : null

  return (
    <PageSection
      title="K vyřízení"
      isBusy={query.isFetching}
      className="w-full"
    >
      {loadError}
      {query.data ? (
        <ToDoList
          params={params}
          items={items}
          hiddenEmails={hiddenEmails}
        />
      ) : query.isPending ? (
        <LoadingBlock label="Načítání úkolů k vyřízení">
          <Skeleton className="h-16 w-full" />
        </LoadingBlock>
      ) : null}
    </PageSection>
  )
}
