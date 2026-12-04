import { type ReactNode } from "react"
import { IconCalendar, IconMapPin } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

import { type PublicEventRegistrationStatus } from "@/features/public-events/components/PublicEventDetail"

export type CatalogEventItem = {
  publicId: string
  name: string
  organizationName: string
  location: string
  registrationStatus: PublicEventRegistrationStatus
  /** Already formatted, one entry per term; the label only when there are several. */
  terms: { id: string; label: string | null; dates: string }[]
  /** Image uploaded by the organizer; `null` shows the default image. */
  imageUrl: string | null
}

const REGISTRATION_STATUS_LABEL: Record<PublicEventRegistrationStatus, string> = {
  open: "Otevřeno",
  closed: "Uzavřeno",
  "not-open": "Připravujeme",
  "no-terms": "Připravujeme",
}

// Veřejný katalog akcí → mřížka karet akcí s odkazem na veřejný detail (F54-2).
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

/**
 * One catalog card, linking to the public detail. Also used by the catalog
 * preview on the landing page, where it sits under a section heading (`h3`).
 */
export function EventCatalogCard({
  event,
  headingLevel = "h2",
  isRegistrationStatusVisible = false,
}: {
  event: CatalogEventItem
  headingLevel?: "h2" | "h3"
  isRegistrationStatusVisible?: boolean
}) {
  const Heading = headingLevel

  return (
    <Card
      padding="none"
      className="relative flex-1"
    >
      {/* The status sits over the image, leaving the title and dates their full width (S5-T08). */}
      <EventImage
        imageUrl={event.imageUrl}
        overlay={
          isRegistrationStatusVisible ? (
            <Badge variant={event.registrationStatus === "open" ? "success" : "secondary"}>
              {REGISTRATION_STATUS_LABEL[event.registrationStatus]}
            </Badge>
          ) : null
        }
      />
      <div className="flex flex-1 flex-col gap-3 px-6 pb-6">
        <div className="flex flex-col gap-1">
          <Heading className="min-w-0 text-h4 break-words">
            {/* The link covers the whole card, so the image and its status are clickable too. */}
            <Link
              to={ROUTES.publicEvent}
              params={{ publicId: event.publicId }}
              className="underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:underline"
            >
              {event.name}
            </Link>
          </Heading>
          <p className="text-sm text-muted-foreground">{event.organizationName}</p>
        </div>
        <p className="flex items-center gap-1.5 text-sm">
          <IconMapPin
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 break-words">{event.location}</span>
        </p>
        {event.terms.length > 0 ? (
          <div className="flex items-start gap-1.5 text-sm">
            <IconCalendar
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            {/* One term per line, so several terms stay easy to tell apart; a date range never breaks. */}
            <ul className="min-w-0 flex-1">
              {event.terms.map((term) => (
                <li
                  key={term.id}
                  className="break-words"
                >
                  {term.label ? `${term.label}: ` : null}
                  <span className="whitespace-nowrap">{term.dates}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Card>
  )
}

// Decorative: the event name in the heading is the card's accessible name.
// The overlay sits in the top-right corner, under the card link that takes its clicks.
function EventImage({ imageUrl, overlay }: { imageUrl: string | null; overlay?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-t-xl">
      <AspectRatio ratio={16 / 9}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-muted">
            <IconCalendar
              aria-hidden
              className="size-12 text-muted-foreground"
            />
          </div>
        )}
      </AspectRatio>
      {overlay ? <div className="pointer-events-none absolute top-3 right-3">{overlay}</div> : null}
    </div>
  )
}
