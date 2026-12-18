import { useQuery } from "@tanstack/react-query"

import { Badge } from "@/components/ui/badge"

import { eventToDoQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { toDoCountOf, type EventParams } from "@/features/registrations/lib/eventToDo"

/** The tab counts actionable rows rather than people. */
export function EventToDoTabLabel(params: EventParams) {
  const query = useQuery(eventToDoQueryOptions(params.organizationId, params.eventId))
  const count = query.data ? toDoCountOf(query.data) : undefined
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
