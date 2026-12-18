import { useState } from "react"
import { IconCalendar, IconCheck, IconList, IconPlus, IconSelector } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { eventQueryOptions, eventsQueryOptions } from "@/features/events/api/eventQueryOptions"

type EventSwitcherProps = { organizationId: string; eventId: string }

// The event on the organizer bar, after the organization: its name, and a menu of the
// organization's other events. The list loads only when the menu opens; the name comes from the
// event the page has already loaded. Non-modal, like the organization switcher.
export function EventSwitcher({ organizationId, eventId }: EventSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()
  const event = useQuery(eventQueryOptions(organizationId, eventId))
  const events = useQuery({ ...eventsQueryOptions(organizationId), enabled: isOpen })

  return (
    <DropdownMenu
      modal={false}
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          // The visible name stays part of the accessible one (WCAG 2.5.3).
          aria-label={`Přepnout akci: ${event.data?.name ?? "Akce"}`}
          className="min-w-0 shrink"
        >
          <span className="truncate font-semibold">{event.data?.name ?? "Akce"}</span>
          <IconSelector aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-80"
      >
        <DropdownMenuLabel>Akce organizace</DropdownMenuLabel>
        {events.isPending ? (
          <DropdownMenuItem disabled>Načítám akce…</DropdownMenuItem>
        ) : events.isError ? (
          <DropdownMenuItem disabled>Akce se nepodařilo načíst.</DropdownMenuItem>
        ) : (
          events.data.map((item) => (
            <DropdownMenuItem
              key={item.id}
              onSelect={() =>
                void navigate({ to: ROUTES.event, params: { organizationId, eventId: item.id } })
              }
            >
              <IconCalendar aria-hidden />
              <span className="truncate">{item.name}</span>
              {item.id === eventId ? (
                <IconCheck
                  aria-label="Aktivní akce"
                  className="ml-auto size-4"
                />
              ) : null}
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            to={ROUTES.organization}
            params={{ organizationId }}
          >
            <IconList aria-hidden />
            Všechny akce
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link
            to={ROUTES.newEvent}
            params={{ organizationId }}
          >
            <IconPlus aria-hidden />
            Nová akce
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
