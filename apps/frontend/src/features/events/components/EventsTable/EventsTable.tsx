import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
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
import { EventCell } from "@/features/events/components/EventsTable/EventCell"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"

type EventsTableProps = {
  organizationId: string
  events: EventSummary[]
}

// The events of one organization.
export function EventsTable({ organizationId, events }: EventsTableProps) {
  return (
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
                {/* A long name wraps; only the description is cut to one line.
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
  )
}
