import { type ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarRange } from "@/lib/date"

import { type EventSummary } from "@/features/events/api/eventSchemas"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"

type EventsTableProps = {
  organizationId: string
  events: EventSummary[]
}

type EventLink = { organizationId: string; eventId: string }

// The whole row opens the event. Safari does not position content against a <tr>, so a
// single link stretched over the row would cover the whole table; every cell carries its
// own overlay instead. Only the event name is exposed to assistive technology.
function EventCell({ link, children }: { link: EventLink; children: ReactNode }) {
  return (
    <TableCell className="relative">
      {children}
      <Link
        to={ROUTES.event}
        params={link}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0"
      />
    </TableCell>
  )
}

// The events of one organization.
export function EventsTable({ organizationId, events }: EventsTableProps) {
  return (
    <Card className="p-0">
      <Table containerLabel="Akce a turnusy">
        <TableHeader>
          <TableRow>
            <TableHead>Akce</TableHead>
            <TableHead>Místo</TableHead>
            <TableHead>Období</TableHead>
            <TableHead>Termíny</TableHead>
            <TableHead>Stav</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map((event) => {
            const link = { organizationId, eventId: event.id }
            return (
              <TableRow key={event.id}>
                <TableCell className="relative py-3 whitespace-normal">
                  {/* A long name wraps; only the description is cut to one line (S5-T07).
                      A table cell ignores max-width, so the block inside carries it. */}
                  <div className="max-w-xs min-w-60 xl:max-w-md">
                    <Link
                      to={ROUTES.event}
                      params={link}
                      className="block font-medium wrap-break-word after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {event.name}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">
                      {event.description}
                    </span>
                  </div>
                </TableCell>
                <EventCell link={link}>
                  <span className="block min-w-40 whitespace-normal">{event.location}</span>
                </EventCell>
                <EventCell link={link}>
                  {event.period
                    ? formatCalendarRange(event.period.startDate, event.period.endDate)
                    : "—"}
                </EventCell>
                <EventCell link={link}>{event.termCount}</EventCell>
                <EventCell link={link}>
                  <EventStatusBadge status={event.status} />
                </EventCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}
