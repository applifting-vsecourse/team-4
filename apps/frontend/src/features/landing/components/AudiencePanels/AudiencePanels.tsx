import {
  IconArrowRight,
  IconBed,
  IconCalendarCog,
  IconMailCheck,
  IconSearch,
  IconWallet,
} from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { ParticipantPhoneIllustration, RoomsIllustration } from "@/components/Illustrations"
import { Button } from "@/components/ui/button"

import { AudienceLink } from "@/features/landing/components/AudiencePanels/AudienceLink"
import {
  AudiencePoints,
  type AudiencePoint,
} from "@/features/landing/components/AudiencePanels/AudiencePoints"

const ORGANIZER_POINTS: AudiencePoint[] = [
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

const PARTICIPANT_POINTS: AudiencePoint[] = [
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

/** The two audiences of akc.io side by side, each with its way in. */
export function AudiencePanels() {
  return (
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
  )
}
