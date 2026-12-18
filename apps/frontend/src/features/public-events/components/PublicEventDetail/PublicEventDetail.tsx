import { useRef } from "react"
import { IconCalendar, IconMapPin } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PhotoBoard } from "@/components/Illustrations"
import { OrganizerInvite } from "@/components/OrganizerInvite"
import { PageSection } from "@/components/PageSection"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import {
  ContactCard,
  type PublicEventContact,
} from "@/features/public-events/components/PublicEventDetail/ContactCard"
import { Hero } from "@/features/public-events/components/PublicEventDetail/Hero"
import { RegisterLink } from "@/features/public-events/components/PublicEventDetail/RegisterLink"
import {
  TermList,
  type PublicEventDetailTerm,
} from "@/features/public-events/components/PublicEventDetail/TermList"
import { usePublicEventRegistrationBar } from "@/features/public-events/hooks/usePublicEventRegistrationBar"
import { priceLabel } from "@/features/public-events/lib/priceLabel"

import "@/features/public-events/components/public-event-registration-bar.css"

// The page before the registration carries the akc.io identity with illustrations that fit any
// kind of event; the organizer supplies only the text and the photos. Every value is passed in
// already formatted; see `toPublicEventDetail` for the API mapping.

export type PublicEventPhoto = { src: string; alt: string }

export type PublicEventRegistrationStatus = "open" | "not-open" | "closed" | "no-terms"

export type PublicEventDetailProps = {
  publicId: string
  name: string
  organizationName: string
  description: string
  location: string
  /** From the first term's start to the last term's end; none without terms. */
  dates: string | null
  /** The cheapest term; `isRange` when the terms differ in price. */
  priceFrom: { amount: string; isRange: boolean } | null
  photos: PublicEventPhoto[]
  terms: PublicEventDetailTerm[]
  conditions: string[]
  // The organizer left the public contact empty.
  contact: PublicEventContact | null
  registrationStatus: PublicEventRegistrationStatus
}

export function PublicEventDetail({
  publicId,
  name,
  organizationName,
  description,
  location,
  dates,
  priceFrom,
  photos,
  terms,
  conditions,
  contact,
  registrationStatus,
}: PublicEventDetailProps) {
  const hasContact = contact && [contact.name, contact.email, contact.phone].some(Boolean)
  const facts = [
    ...(dates ? [{ icon: IconCalendar, text: dates }] : []),
    { icon: IconMapPin, text: location },
  ]
  const isOpen = registrationStatus === "open"
  const originalActionRef = useRef<HTMLAnchorElement>(null)
  const floatingActionRef = useRef<HTMLDivElement>(null)
  const isFloatingActionVisible = usePublicEventRegistrationBar({
    isAvailable: isOpen,
    originalActionRef,
    floatingActionRef,
  })

  return (
    <article className={isOpen ? "space-y-8 pb-24 md:space-y-10" : "space-y-8 md:space-y-10"}>
      <Hero
        publicId={publicId}
        name={name}
        organizationName={organizationName}
        facts={facts}
        priceFrom={priceFrom}
        registrationStatus={registrationStatus}
        originalActionRef={originalActionRef}
      />

      {/* The terms and prices decide first, then the description; the photos follow. */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="min-w-0 space-y-6 md:col-span-2">
          {terms.length > 0 ? (
            <Card>
              <CardContent>
                <PageSection title={terms.length === 1 ? "Termín a cena" : "Termíny a ceny"}>
                  <TermList terms={terms} />
                </PageSection>
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <CardContent>
              <PageSection title="O akci">
                <p className="max-w-prose leading-relaxed wrap-break-word whitespace-pre-line">
                  {description}
                </p>
              </PageSection>
            </CardContent>
          </Card>
          {conditions.length > 0 ? (
            <Card>
              <CardContent>
                <PageSection title="Podmínky účasti">
                  <ul className="max-w-prose list-disc space-y-1 pl-5 text-sm">
                    {conditions.map((condition, index) => (
                      <li
                        key={index}
                        className="wrap-break-word"
                      >
                        {condition}
                      </li>
                    ))}
                  </ul>
                </PageSection>
              </CardContent>
            </Card>
          ) : null}
        </div>
        {hasContact ? (
          <aside
            aria-label="Organizátor"
            className="md:sticky md:top-24 md:self-start"
          >
            <ContactCard contact={contact} />
          </aside>
        ) : null}
      </div>

      {photos.length > 0 ? (
        <PageSection title="Fotky">
          <PhotoBoard photos={photos} />
        </PageSection>
      ) : null}

      <OrganizerInvite
        headingId="poradatele-nadpis"
        title="Pořádáte tábor, kurz nebo soustředění?"
        actions={
          <Button
            asChild
            variant="outline"
          >
            <Link to={ROUTES.forOrganizers}>akc.io pro organizátory</Link>
          </Button>
        }
      />

      {isOpen && isFloatingActionVisible ? (
        <div className="public-event-registration-bar-safe-area pointer-events-none fixed inset-x-0 bottom-0 z-50">
          <div className="mx-auto w-full max-w-5xl px-4">
            <div
              ref={floatingActionRef}
              data-testid="floating-registration-bar"
              data-registration-bar="true"
              className="pointer-events-auto flex min-w-0 items-center justify-between gap-2 rounded-full bg-sidebar py-2 pr-2 pl-4 text-sidebar-foreground shadow-lg sm:gap-3 sm:pl-5"
            >
              {priceFrom ? (
                <p className="min-w-0 flex-1 font-mono text-xs font-semibold whitespace-nowrap sm:text-sm">
                  {priceLabel(priceFrom)}
                </p>
              ) : null}
              <RegisterLink
                publicId={publicId}
                isCompact
              />
            </div>
          </div>
        </div>
      ) : null}
    </article>
  )
}
