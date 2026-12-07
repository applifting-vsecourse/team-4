import { useQuery } from "@tanstack/react-query"

import { BrandMark } from "@/components/BrandMark"
import { formatCalendarDate, formatCalendarRange, formatPragueDate } from "@/lib/date"

import { eventTransportQueryOptions } from "@/features/transport/api/transportQueryOptions"
import type { TripDirection } from "@/features/transport/api/transportSchemas"
import { TravellersTable } from "@/features/transport/components/TravellersTable"
import { DIRECTION_TITLES } from "@/features/transport/lib/directions"

import "./transport-print-list.css"

type TransportPrintListProps = {
  organizationId: string
  eventId: string
  termId: string
  direction: TripDirection
  eventName: string
}

// The list for the bus on paper: the event, the term, the day and direction of
// the journey, and the shared travellers with their phones and notes. No
// payments or health data, and no app navigation; it is on the page only while
// printing.
export function TransportPrintList({
  organizationId,
  eventId,
  termId,
  direction,
  eventName,
}: TransportPrintListProps) {
  const { data } = useQuery(eventTransportQueryOptions(organizationId, eventId))
  const term = data?.terms.find((item) => item.id === termId)
  const trip = term?.[direction]
  if (!term || !trip || trip.shared === 0) return null

  return (
    <article
      aria-label="Seznam společné dopravy"
      data-print-light
      data-transport-print-list
      className="hidden space-y-4 bg-background text-foreground print:block"
    >
      <BrandMark isLarge />
      <header className="space-y-1">
        <h1 className="text-h2">{eventName}</h1>
        <p>
          {term.label} · {formatCalendarRange(term.startDate, term.endDate)}
        </p>
        <p className="font-medium">
          {DIRECTION_TITLES[direction]} · {formatCalendarDate(trip.date)} · společná doprava:{" "}
          {trip.shared}
        </p>
        <p className="text-sm">Vytvořeno {formatPragueDate(new Date().toISOString())}</p>
      </header>
      <TravellersTable
        travellers={trip.travellers}
        isPrint
      />
    </article>
  )
}
