import { type ReactNode } from "react"
import {
  IconArrowRight,
  IconBed,
  IconCalendarCog,
  IconMailCheck,
  IconSearch,
  IconWallet,
  type TablerIcon,
} from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { BrandMark } from "@/components/BrandMark"
import {
  EventThingsIllustration,
  ParticipantPhoneIllustration,
  RoomsIllustration,
} from "@/components/Illustrations"
import { OrganizerInvite } from "@/components/OrganizerInvite"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { ProductTour } from "./ProductTour"

// Landing page in brand direction G (S5-T03): what akc.io is, how an event runs in it, its two
// audiences, the catalog, and a way in for each. Colours come only from tokens; the illustrations
// fit every kind of event (PO: not only camps). Every catalog entry leads to the public catalog
// (F54-2a); the page shows a preview of it.

const WRAP = "mx-auto w-full max-w-6xl px-4 md:px-8"

const EVENT_KINDS = ["Tábory", "Kurzy", "Soustředění", "Víkendovky", "Workshopy"]

const ORGANIZER_POINTS = [
  {
    icon: IconCalendarCog,
    title: "Termíny a kapacita",
    text: "Založíte akci s více termíny. Kapacitu spočítáme z pokojů a lůžek.",
  },
  {
    icon: IconWallet,
    title: "Přihlášky a platby",
    text: "Vidíte, kdo je potvrzený, kdo čeká a kdo už zaplatil.",
  },
  {
    icon: IconBed,
    title: "Do katalogu jedním klikem",
    text: "Hotovou akci zveřejníte tam, kde ji lidé hledají.",
  },
]

const PARTICIPANT_POINTS = [
  {
    icon: IconSearch,
    title: "Katalog akcí",
    text: "Projděte nabídku a vyberte akci i termín.",
  },
  {
    icon: IconMailCheck,
    title: "Návrat k přihláškám bez hesla",
    text: "Zadejte e-mail, se kterým jste se přihlásili. Odkaz pro vstup vám pošleme.",
  },
  {
    icon: IconWallet,
    title: "Stav přihlášky a platby",
    text: "Potvrzení i platební údaje máte na jednom místě.",
  },
]

// Placeholders until PO delivers contact details and legal texts.
const FOOTER_PLACEHOLDERS = ["Kontakt", "Ochrana osobních údajů", "Podmínky použití"]

/**
 * `catalogPreview` fills the catalog section with published events; the route
 * supplies it, because features do not import each other.
 */
export function LandingPage({
  catalogPreview,
  header,
}: {
  catalogPreview: ReactNode
  header: ReactNode
}) {
  return (
    <div
      lang="cs"
      className="min-h-svh bg-background text-foreground"
    >
      <Button
        asChild
        variant="outline"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        <a href="#obsah">Přeskočit na obsah</a>
      </Button>

      {header}

      <main
        id="obsah"
        tabIndex={-1}
        className="space-y-20 pb-16 outline-none md:space-y-28 md:pb-24"
      >
        <section
          aria-labelledby="uvod-nadpis"
          className={cn(WRAP, "pt-6 md:pt-10")}
        >
          <div className="grid overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm md:grid-cols-2">
            <div className="h-48 sm:h-64 md:order-last md:h-auto md:min-h-112">
              <EventThingsIllustration />
            </div>
            <div className="space-y-6 p-6 sm:p-10 md:self-center">
              <p className="text-sm font-medium text-muted-foreground">
                Přihlášky, ubytování a platby na jednom místě
              </p>
              <h1
                id="uvod-nadpis"
                className="text-5xl text-balance md:text-6xl"
              >
                Akce bez chaosu
              </h1>
              <p className="max-w-xl text-lg text-balance">
                Pořadatelé mají celou akci pod kontrolou. Účastníci najdou akci, přihlásí se a vědí,
                na čem jsou.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  asChild
                  size="lg"
                >
                  <Link to={ROUTES.login}>
                    Chci pořádat akci
                    <IconArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                >
                  <Link to={ROUTES.catalog}>Hledám akci</Link>
                </Button>
              </div>
              <ul
                aria-label="Pro jaké akce"
                className="flex flex-wrap gap-2 text-sm"
              >
                {EVENT_KINDS.map((kind) => (
                  <li
                    key={kind}
                    className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground"
                  >
                    {kind}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="jak-nadpis"
          className={WRAP}
        >
          <div className="mb-10 max-w-2xl space-y-3">
            <p className="text-sm font-medium text-muted-foreground">Jak to funguje</p>
            <h2
              id="jak-nadpis"
              className="text-4xl text-balance md:text-5xl"
            >
              Od první přihlášky po poslední platbu
            </h2>
          </div>
          <ProductTour />
        </section>

        <section
          aria-labelledby="dve-strany"
          className={WRAP}
        >
          <h2
            id="dve-strany"
            className="mb-10 max-w-2xl text-4xl text-balance md:text-5xl"
          >
            Jedna akce, dvě strany. Každá dostane, co potřebuje.
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <article
              aria-labelledby="pro-poradatele"
              className="flex flex-col gap-7 overflow-hidden rounded-3xl bg-sidebar p-6 text-sidebar-foreground md:p-8"
            >
              <RoomsIllustration className="max-w-64" />
              <div className="space-y-2">
                <p className="text-sm font-medium">Pro pořadatele</p>
                <h3
                  id="pro-poradatele"
                  className="text-h2 text-balance"
                >
                  Celá akce v jedné aplikaci, bez tabulek a e-mailových řetězců.
                </h3>
              </div>
              <AudiencePoints points={ORGANIZER_POINTS} />
              <div className="mt-auto flex flex-wrap gap-3">
                <Button
                  asChild
                  variant="secondary"
                >
                  <Link to={ROUTES.login}>
                    Přihlásit se
                    <IconArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                >
                  <Link to={ROUTES.signup}>Založit účet</Link>
                </Button>
              </div>
              <AudienceLink to={ROUTES.forOrganizers}>Více pro organizátory</AudienceLink>
            </article>

            <article
              aria-labelledby="pro-ucastniky"
              className="flex flex-col gap-7 overflow-hidden rounded-3xl bg-secondary p-6 text-secondary-foreground md:p-8"
            >
              <ParticipantPhoneIllustration className="max-w-64" />
              <div className="space-y-2">
                <p className="text-sm font-medium">Pro účastníky</p>
                <h3
                  id="pro-ucastniky"
                  className="text-h2 text-balance text-foreground"
                >
                  Najdete akci, přihlásíte se a víte, na čem jste.
                </h3>
              </div>
              <AudiencePoints points={PARTICIPANT_POINTS} />
              <div className="mt-auto flex flex-wrap gap-3">
                <Button asChild>
                  <Link to={ROUTES.catalog}>
                    Procházet katalog
                    <IconArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                >
                  <Link to={ROUTES.myRegistrations}>Moje přihlášky</Link>
                </Button>
              </div>
              <AudienceLink to={ROUTES.forParticipants}>Více pro účastníky</AudienceLink>
            </article>
          </div>
        </section>

        {/* Catalog preview: the soonest published events and the way into the whole catalog. */}
        <section
          aria-labelledby="katalog-nadpis"
          className={WRAP}
        >
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">Katalog akcí</p>
              <h2
                id="katalog-nadpis"
                className="max-w-xl text-4xl text-balance md:text-5xl"
              >
                Kam se letos vydat?
              </h2>
            </div>
            <div className="flex max-w-sm flex-col items-start gap-4">
              <p>Akce, které pořadatelé zveřejnili. Vyberte termín a přihlaste se.</p>
              <Button
                asChild
                variant="outline"
              >
                <Link to={ROUTES.catalog}>
                  Celý katalog
                  <IconArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
          {catalogPreview}
        </section>

        <div className={WRAP}>
          <OrganizerInvite
            headingId="cta-nadpis"
            title="Připraveni na akci bez chaosu?"
            actions={
              <>
                <Button asChild>
                  <Link to={ROUTES.login}>
                    Chci pořádat akci
                    <IconArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                >
                  <Link to={ROUTES.catalog}>Hledám akci</Link>
                </Button>
              </>
            }
          />
        </div>
      </main>

      <footer>
        <div
          className={cn(
            WRAP,
            "flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between",
          )}
        >
          <div className="flex flex-col gap-1.5">
            <BrandMark />
            <p className="text-xs text-muted-foreground">© 2026 akc.io</p>
          </div>
          <ul className="flex flex-col gap-2 text-sm md:flex-row md:gap-6">
            {FOOTER_PLACEHOLDERS.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  )
}

// A text link, set apart from the entry buttons; it takes the panel's text colour (F58/F59).
function AudienceLink({
  to,
  children,
}: {
  to: typeof ROUTES.forOrganizers | typeof ROUTES.forParticipants
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 self-start rounded-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      {children}
      <IconArrowRight
        aria-hidden
        className="size-4"
      />
    </Link>
  )
}

type AudiencePoint = { icon: TablerIcon; title: string; text: string }

function AudiencePoints({ points }: { points: AudiencePoint[] }) {
  return (
    <ul className="flex flex-col gap-5">
      {points.map(({ icon: Icon, title, text }) => (
        <li
          key={title}
          className="flex gap-4"
        >
          <Icon
            aria-hidden
            className="mt-0.5 size-6 shrink-0"
          />
          <div>
            <h4 className="font-semibold">{title}</h4>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
