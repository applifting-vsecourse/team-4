import { EventCatalogCard } from "@/features/public-events/components/EventCatalogCard/EventCatalogCard"
import { type CatalogEventItem } from "@/features/public-events/lib/catalogList"

// Every value is passed in. Shows no capacity or private data.
export function EventCatalogList({ events }: { events: CatalogEventItem[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <li
          key={event.publicId}
          className="flex"
        >
          <EventCatalogCard
            event={event}
            isRegistrationStatusVisible
          />
        </li>
      ))}
    </ul>
  )
}
