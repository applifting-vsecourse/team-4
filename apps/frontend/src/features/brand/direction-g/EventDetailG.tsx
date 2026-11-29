// Brand → Směr G → Detail akce (S5-T03-1, POC). Design only: every value comes from the shared data
// or the props. The public page before the registration, so it carries the akc.io identity with
// illustrations that fit any kind of event: the event's things in the header, the organizer's
// photos pinned to a board, people by the contact and in the footer. The organizer supplies only
// the photos and the text.
import {
  IconArrowLeft,
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconMail,
  IconMapPin,
  IconPhone,
  IconUsers,
} from "@tabler/icons-react"

import { BrandMark } from "@/components/BrandMark"
import { Notice } from "@/components/Notice"
import { PageSection } from "@/components/PageSection"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { EVENT, TERMS } from "@/features/brand/data"
import {
  EventThingsIllustration,
  OrganizerIllustration,
  PeopleIllustration,
  PhotoBoard,
  type BoardPhoto,
} from "@/features/brand/direction-g/illustrations"

export type EventDetailGRegistration = "open" | "not-open" | "closed"

const CLOSED_MESSAGES: Record<Exclude<EventDetailGRegistration, "open">, string> = {
  "not-open": "Registrace zatím není otevřená",
  closed: "Registrace je uzavřená",
}

const FACTS = [
  { icon: IconCalendar, text: EVENT.dates },
  { icon: IconMapPin, text: "Hlinsko" },
  { icon: IconUsers, text: EVENT.age },
]

function Hero({ registration }: { registration: EventDetailGRegistration }) {
  return (
    <div className="grid overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm md:grid-cols-2">
      <div className="h-40 sm:h-56 md:order-last md:h-auto md:min-h-96">
        <EventThingsIllustration />
      </div>
      <div className="space-y-5 p-5 sm:p-8 md:self-center">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{EVENT.organization}</p>
          <h1 className="text-3xl text-balance sm:text-4xl">{EVENT.name}</h1>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm">
          {FACTS.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-secondary-foreground"
            >
              <Icon
                aria-hidden
                className="size-4 shrink-0"
              />
              {text}
            </li>
          ))}
        </ul>
        {registration === "open" ? (
          // On a phone the sticky bar at the bottom carries the action instead.
          <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 md:flex">
            <Button size="lg">
              Vyplnit přihlášku
              <IconArrowRight aria-hidden />
            </Button>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <IconClock
                aria-hidden
                className="size-4 shrink-0"
              />
              {EVENT.deadline}
            </p>
          </div>
        ) : (
          <Notice
            tone="info"
            title={CLOSED_MESSAGES[registration]}
          />
        )}
      </div>
    </div>
  )
}

function Terms() {
  return (
    <ul className="divide-y">
      {TERMS.map((term) => (
        <li
          key={term.id}
          className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold break-words">{term.label}</p>
            <p className="text-sm text-muted-foreground">{term.dates}</p>
            <Badge variant={term.isFull ? "warning" : "secondary"}>
              {term.isFull ? "Jen náhradníci" : term.availability}
            </Badge>
          </div>
          <p className="text-lg font-semibold tabular-nums">{term.price}</p>
        </li>
      ))}
    </ul>
  )
}

function Contact() {
  const { contact } = EVENT
  return (
    <Card>
      <CardContent>
        <PageSection title="Kontakt na organizátora">
          <div className="flex items-start gap-4">
            <OrganizerIllustration />
            <ul className="min-w-0 space-y-2 text-sm">
              <li className="font-semibold">{contact.name}</li>
              <li className="flex items-center gap-2">
                <IconMail
                  aria-hidden
                  className="size-4 shrink-0"
                />
                <a
                  href={`mailto:${contact.email}`}
                  className="wrap-anywhere underline underline-offset-4"
                >
                  {contact.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <IconPhone
                  aria-hidden
                  className="size-4 shrink-0"
                />
                <a
                  href={`tel:${contact.phone.replaceAll(" ", "")}`}
                  className="underline underline-offset-4"
                >
                  {contact.phone}
                </a>
              </li>
            </ul>
          </div>
        </PageSection>
      </CardContent>
    </Card>
  )
}

function Footer() {
  return (
    <footer className="grid items-end gap-6 overflow-hidden rounded-3xl bg-secondary px-5 pt-6 text-secondary-foreground sm:px-8 md:grid-cols-2">
      <div className="space-y-4 pb-6 md:pb-8">
        <BrandMark
          mark="monogram"
          isLarge
        />
        <p className="text-xl font-semibold text-balance text-foreground">
          Pořádáte tábor, kurz nebo soustředění?
        </p>
        <Button variant="outline">akc.io pro organizátory</Button>
      </div>
      <PeopleIllustration className="max-w-md justify-self-center md:justify-self-end" />
    </footer>
  )
}

export type EventDetailGProps = {
  /** The organizer's photos; without any, the board is left out. */
  photos: BoardPhoto[]
  registration?: EventDetailGRegistration
}

export function EventDetailG({ photos, registration = "open" }: EventDetailGProps) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <BrandMark mark="monogram" />
        <Button
          variant="ghost"
          size="sm"
        >
          Přihlásit se
        </Button>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pb-4 md:space-y-10">
        <div className="space-y-3">
          <Button
            variant="ghost"
            size="sm"
          >
            <IconArrowLeft aria-hidden />
            Zpět do katalogu akcí
          </Button>
          <Hero registration={registration} />
        </div>

        {photos.length > 0 ? (
          <PageSection title="Fotky">
            <PhotoBoard photos={photos} />
          </PageSection>
        ) : null}

        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-6 md:col-span-2">
            <Card>
              <CardContent>
                <PageSection title="O akci">
                  <div className="max-w-prose space-y-3 leading-relaxed">
                    {EVENT.description.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </PageSection>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <PageSection title="Termíny a ceny">
                  <Terms />
                </PageSection>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <PageSection title="Podmínky účasti">
                  <ul className="max-w-prose list-disc space-y-1 pl-5 text-sm">
                    {EVENT.conditions.map((condition) => (
                      <li key={condition}>{condition}</li>
                    ))}
                  </ul>
                </PageSection>
              </CardContent>
            </Card>
          </div>
          <aside
            aria-label="Organizátor"
            className="md:sticky md:top-4 md:self-start"
          >
            <Contact />
          </aside>
        </div>

        <Footer />

        {registration === "open" ? (
          // Sticky on a phone: the action stays on screen while the page scrolls.
          <div className="sticky bottom-3 flex items-center justify-between gap-3 rounded-full bg-foreground py-2 pr-2 pl-5 text-background shadow-lg md:hidden dark:bg-card dark:text-card-foreground">
            <p className="min-w-0 text-sm">
              <span className="block text-xs">Cena</span>
              <span className="block text-base font-semibold tabular-nums">{EVENT.priceFrom}</span>
            </p>
            <Button>Vyplnit přihlášku</Button>
          </div>
        ) : null}
      </main>
    </div>
  )
}
