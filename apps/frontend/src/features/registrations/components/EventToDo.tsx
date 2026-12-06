import { IconChevronRight, IconCircleCheck } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { eventToDoQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import type { TermToDo } from "@/features/registrations/api/eventRegistrationSchemas"

type EventParams = { organizationId: string; eventId: string }

type ToDoItem =
  | { kind: "requests"; count: number }
  | { kind: "pending" | "unplaced"; count: number; term: TermToDo }

/** The tab counts actionable rows rather than people. */
export function EventToDoTabLabel(params: EventParams) {
  const query = useQuery(eventToDoQueryOptions(params.organizationId, params.eventId))
  const count = query.data
    ? itemsOf(query.data.pendingRequestCount, query.data.terms).length
    : undefined
  return (
    <>
      K vyřízení
      {count !== undefined ? (
        <Badge variant={count > 0 ? "warning" : "muted"}>
          <span className="sr-only">Počet úkolů: </span>
          {count}
        </Badge>
      ) : null}
    </>
  )
}

// Tasks stay expanded inside their own tab; failed loads never mean all done.
export function EventToDo(params: EventParams) {
  const query = useQuery(eventToDoQueryOptions(params.organizationId, params.eventId))
  const items = query.data ? itemsOf(query.data.pendingRequestCount, query.data.terms) : []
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
        />
      ) : query.isPending ? (
        <LoadingBlock label="Načítání úkolů k vyřízení">
          <Skeleton className="h-16 w-full" />
        </LoadingBlock>
      ) : null}
    </PageSection>
  )
}

const itemsOf = (pendingRequestCount: number, terms: TermToDo[]): ToDoItem[] => [
  ...(pendingRequestCount > 0 ? [{ kind: "requests" as const, count: pendingRequestCount }] : []),
  ...terms
    .filter((term) => term.pending > 0)
    .map((term) => ({ kind: "pending" as const, count: term.pending, term })),
  ...terms
    .filter((term) => term.unplaced > 0)
    .map((term) => ({ kind: "unplaced" as const, count: term.unplaced, term })),
]

function ToDoList({ params, items }: { params: EventParams; items: ToDoItem[] }) {
  if (items.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <IconCircleCheck
          aria-hidden="true"
          className="size-4 shrink-0 text-success"
        />
        <span className="font-medium">Vše vyřízeno</span>
        <span className="text-muted-foreground">Žádné žádosti nečekají na vaše rozhodnutí.</span>
      </p>
    )
  }
  return (
    <Card
      padding="none"
      className="overflow-hidden"
    >
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.kind === "requests" ? item.kind : `${item.kind}-${item.term.termId}`}>
            <ToDoLink
              params={params}
              item={item}
            />
          </li>
        ))}
      </ul>
    </Card>
  )
}

const TODO_LINK =
  "flex items-center gap-3 px-6 py-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"

// Each line opens the screen where it is handled; clicking changes nothing.
function ToDoLink({ params, item }: { params: EventParams; item: ToDoItem }) {
  const content = (label: string) => (
    <>
      <span className="min-w-0 flex-1">{label}</span>
      <Badge variant="warning">{item.count}</Badge>
      <IconChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
    </>
  )
  if (item.kind === "requests") {
    return (
      <Link
        to={ROUTES.eventRegistrations}
        params={params}
        search={{ view: "approvals" }}
        className={TODO_LINK}
      >
        {content("Žádosti o změnu")}
      </Link>
    )
  }
  if (item.kind === "pending") {
    return (
      <Link
        to={ROUTES.eventRegistrations}
        params={params}
        search={{ view: "evaluation", evaluationTerm: item.term.termId }}
        className={TODO_LINK}
      >
        {content(`Čeká na vyhodnocení · ${item.term.label}`)}
      </Link>
    )
  }
  return (
    <Link
      to={ROUTES.eventRooms}
      params={params}
      search={{ tab: "split", term: item.term.termId }}
      className={TODO_LINK}
    >
      {content(`Bez pokoje · ${item.term.label}`)}
    </Link>
  )
}
