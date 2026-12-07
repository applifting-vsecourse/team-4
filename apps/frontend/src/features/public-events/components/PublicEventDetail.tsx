import { useRef, type Ref } from "react"
import {
  IconArrowRight,
  IconCalendar,
  IconMail,
  IconMapPin,
  IconPhone,
  type TablerIcon,
} from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import {
  EventThingsIllustration,
  OrganizerIllustration,
  PhotoBoard,
} from "@/components/Illustrations"
import { Notice } from "@/components/Notice"
import { OrganizerInvite } from "@/components/OrganizerInvite"
import { PageSection } from "@/components/PageSection"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { usePublicEventRegistrationBar } from "@/features/public-events/hooks/usePublicEventRegistrationBar"

import "./public-event-registration-bar.css"

// The page before the registration carries the akc.io identity with illustrations that fit any
// kind of event; the organizer supplies only the text and the photos. Every value is passed in
// already formatted; see `toPublicEventDetail` for the API mapping.

export type PublicEventPhoto = { src: string; alt: string }

export type PublicEventDetailTerm = {
  id: string
  label: string
  dates: string
  // Already formatted, e.g. "2 400 Kč".
  price: string
  // Shown only when the organizer allows public free spots, e.g. "Volná místa: 12".
  // No such setting exists yet, so the detail never sets it.
  freeSpots?: string
  // Capacity is full or zero: a registration still lands among the substitutes.
  isWaitlist?: boolean
}

export type PublicEventContact = { name: string | null; email: string | null; phone?: string }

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

const STATUS_MESSAGES: Record<Exclude<PublicEventRegistrationStatus, "open">, string> = {
  "not-open": "Registrace zatím není otevřená",
  closed: "Registrace je uzavřená",
  "no-terms": "Zatím se nelze přihlásit",
}

function RegisterLink({
  publicId,
  anchorRef,
  isCompact = false,
}: {
  publicId: string
  anchorRef?: Ref<HTMLAnchorElement>
  isCompact?: boolean
}) {
  return (
    <Button
      asChild
      size={isCompact ? "sm" : "lg"}
    >
      <Link
        ref={anchorRef}
        to={ROUTES.publicRegistration}
        params={{ publicId }}
      >
        Vyplnit přihlášku
        <IconArrowRight aria-hidden />
      </Link>
    </Button>
  )
}

const priceLabel = ({ amount, isRange }: { amount: string; isRange: boolean }) =>
  isRange ? `od ${amount}` : amount

function Hero({
  publicId,
  name,
  organizationName,
  facts,
  priceFrom,
  registrationStatus,
  originalActionRef,
}: Pick<PublicEventDetailProps, "publicId" | "name" | "organizationName" | "priceFrom"> & {
  facts: { icon: TablerIcon; text: string }[]
  registrationStatus: PublicEventRegistrationStatus
  originalActionRef: Ref<HTMLAnchorElement>
}) {
  return (
    <div className="grid overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm md:grid-cols-2">
      <div className="h-40 sm:h-56 md:order-last md:h-auto md:min-h-96">
        <EventThingsIllustration />
      </div>
      <div className="min-w-0 space-y-5 p-5 sm:p-8 md:self-center">
        <div className="space-y-2">
          <p className="text-sm font-medium wrap-break-word text-muted-foreground">
            {organizationName}
          </p>
          <h1 className="text-h1 text-balance wrap-break-word">{name}</h1>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm">
          {facts.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex min-w-0 items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-secondary-foreground"
            >
              <Icon
                aria-hidden
                className="size-4 shrink-0"
              />
              <span className="min-w-0 wrap-break-word">{text}</span>
            </li>
          ))}
        </ul>
        {registrationStatus === "open" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <RegisterLink
              publicId={publicId}
              anchorRef={originalActionRef}
            />
            {priceFrom ? (
              <p className="font-mono text-lg font-semibold">{priceLabel(priceFrom)}</p>
            ) : null}
          </div>
        ) : (
          <Notice
            tone="info"
            title={STATUS_MESSAGES[registrationStatus]}
          />
        )}
      </div>
    </div>
  )
}

function TermList({ terms }: { terms: PublicEventDetailTerm[] }) {
  return (
    <ul className="divide-y">
      {terms.map((term) => (
        <li
          key={term.id}
          className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold wrap-break-word">{term.label}</p>
            <p className="text-sm text-muted-foreground">{term.dates}</p>
            <div className="flex flex-wrap gap-1.5 empty:hidden">
              {term.isWaitlist ? <Badge variant="warning">Jen náhradníci</Badge> : null}
              {term.freeSpots ? <Badge variant="secondary">{term.freeSpots}</Badge> : null}
            </div>
          </div>
          <p className="font-mono text-lg font-semibold">{term.price}</p>
        </li>
      ))}
    </ul>
  )
}

function ContactCard({ contact }: { contact: PublicEventContact }) {
  return (
    <Card>
      <CardContent>
        <PageSection title="Kontakt na organizátora">
          <div className="flex items-start gap-4">
            <OrganizerIllustration />
            <ul className="min-w-0 space-y-2 text-sm">
              {contact.name ? (
                <li className="font-semibold wrap-break-word">{contact.name}</li>
              ) : null}
              {contact.email ? (
                <li className="flex items-start gap-2">
                  <IconMail
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <a
                    href={`mailto:${contact.email}`}
                    className="wrap-anywhere underline underline-offset-4"
                  >
                    {contact.email}
                  </a>
                </li>
              ) : null}
              {contact.phone ? (
                <li className="flex items-start gap-2">
                  <IconPhone
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <a
                    href={`tel:${contact.phone.replaceAll(" ", "")}`}
                    className="underline underline-offset-4"
                  >
                    {contact.phone}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </PageSection>
      </CardContent>
    </Card>
  )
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
