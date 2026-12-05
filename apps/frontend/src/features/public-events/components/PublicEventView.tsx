import type { ReactNode } from "react"
import { IconCalendar, IconMapPin } from "@tabler/icons-react"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { EventThingsIllustration } from "@/components/Illustrations"

import { type PublicEvent } from "@/features/public-events/api/publicEventSchemas"
import { eventDates } from "@/features/public-events/lib/publicEventDetail"

// Content of an open event: a sage panel with the name, dates, place and description, then the
// registration form (S2-07) the route puts in. Availability is deliberately not shown: the server
// decides each term when saving (S2-08). A published event links back to its catalog detail (F55)
// above the panel; the typed values survive the visit.
export function PublicEventView({
  publicId,
  event,
  registration,
}: {
  publicId: string
  event: PublicEvent
  registration: ReactNode
}) {
  const dates = eventDates(event.terms)
  const facts = [
    ...(dates ? [{ icon: IconCalendar, text: dates }] : []),
    { icon: IconMapPin, text: event.location },
  ]

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      {event.isPublished ? (
        <BackLink
          to={ROUTES.publicEvent}
          params={{ publicId }}
        >
          Zpět na detail akce
        </BackLink>
      ) : null}
      <header className="space-y-4 rounded-3xl bg-secondary p-6 text-secondary-foreground sm:p-8">
        <div className="relative">
          <div className="space-y-4 md:pr-36">
            <h1 className="text-h1 text-balance wrap-break-word text-foreground">{event.name}</h1>
            <ul className="flex flex-wrap gap-2 text-sm">
              {facts.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="flex min-w-0 items-center gap-1.5 rounded-full bg-card px-3 py-1 text-card-foreground"
                >
                  <Icon
                    aria-hidden
                    className="size-4 shrink-0"
                  />
                  <span className="min-w-0 wrap-break-word">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-28 items-center md:flex"
          >
            <div className="aspect-4/3 w-full">
              <EventThingsIllustration />
            </div>
          </div>
        </div>
        {event.description.trim() ? (
          <p className="max-w-prose text-sm whitespace-pre-line text-foreground">
            {event.description}
          </p>
        ) : null}
      </header>

      <section aria-label="Přihláška">{registration}</section>
    </article>
  )
}
