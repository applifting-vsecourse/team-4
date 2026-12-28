import { IconCircleCheck } from "@tabler/icons-react"

import { Card } from "@/components/ui/card"

import { ToDoLink } from "@/features/registrations/components/EventToDo/ToDoLink"
import { toDoKeyOf, type EventParams, type ToDoItem } from "@/features/registrations/lib/eventToDo"

export function ToDoList({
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
            <li key={toDoKeyOf(item)}>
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
