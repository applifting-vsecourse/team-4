import { IconChevronRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"

import { type EventParams, type ToDoItem } from "@/features/registrations/lib/eventToDo"

const TODO_LINK =
  "flex items-center gap-3 px-6 py-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"

// Each line opens the screen where it is handled; clicking changes nothing.
export function ToDoLink({ params, item }: { params: EventParams; item: ToDoItem }) {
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
