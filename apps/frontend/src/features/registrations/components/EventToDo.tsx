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
import type {
  EventToDo as EventToDoData,
  FailedEmailRegistration,
  TermToDo,
} from "@/features/registrations/api/eventRegistrationSchemas"

type EventParams = { organizationId: string; eventId: string }

type ToDoItem =
  | { kind: "requests"; count: number }
  | { kind: "pending" | "unplaced"; count: number; term: TermToDo }
  | { kind: "email"; count: number; registration: FailedEmailRegistration }

/** The tab counts actionable rows rather than people. */
export function EventToDoTabLabel(params: EventParams) {
  const query = useQuery(eventToDoQueryOptions(params.organizationId, params.eventId))
  const count = query.data ? countOf(query.data) : undefined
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
  const items = query.data ? itemsOf(query.data) : []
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

const itemsOf = ({ pendingRequestCount, terms, failedEmails }: EventToDoData): ToDoItem[] => [
  ...(pendingRequestCount > 0 ? [{ kind: "requests" as const, count: pendingRequestCount }] : []),
  ...terms
    .filter((term) => term.pending > 0)
    .map((term) => ({ kind: "pending" as const, count: term.pending, term })),
  ...terms
    .filter((term) => term.unplaced > 0)
    .map((term) => ({ kind: "unplaced" as const, count: term.unplaced, term })),
  ...failedEmails.registrations.map((registration) => ({
    kind: "email" as const,
    count: registration.failedCount,
    registration,
  })),
]

/** The list shows the latest failed registrations only; the tab counts them all. */
const countOf = (toDo: EventToDoData): number =>
  itemsOf(toDo).length + (toDo.failedEmails.total - toDo.failedEmails.registrations.length)

const keyOf = (item: ToDoItem): string =>
  item.kind === "requests"
    ? item.kind
    : item.kind === "email"
      ? `${item.kind}-${item.registration.registrationId}`
      : `${item.kind}-${item.term.termId}`

function ToDoList({
  params,
  items,
  hiddenEmails,
}: {
  params: EventParams
  items: ToDoItem[]
  hiddenEmails: number
}) {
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
    <div className="space-y-3">
      <Card
        padding="none"
        className="overflow-hidden"
      >
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={keyOf(item)}>
              <ToDoLink
                params={params}
                item={item}
              />
            </li>
          ))}
        </ul>
      </Card>
      {hiddenEmails > 0 ? (
        <p className="text-sm text-muted-foreground">
          Zobrazeno je {items.filter((item) => item.kind === "email").length} nejnovějších
          neodeslaných e-mailů, dalších přihlášek: {hiddenEmails}.
        </p>
      ) : null}
    </div>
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
  if (item.kind === "email") {
    return (
      <Link
        to={ROUTES.registration}
        params={{ ...params, registrationId: item.registration.registrationId }}
        search={{ tab: "history" }}
        className={TODO_LINK}
      >
        {content(
          `Neodeslaný e-mail · ${item.registration.firstName} ${item.registration.lastName}`,
        )}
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
