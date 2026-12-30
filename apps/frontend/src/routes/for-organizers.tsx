import {
  IconArrowRight,
  IconBed,
  IconCalendarCog,
  IconClipboardList,
  IconListCheck,
  IconUserPlus,
  IconWallet,
} from "@tabler/icons-react"
import { createFileRoute, Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { OrganizerToolkitIllustration } from "@/components/Illustrations"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { AudienceLayout, type AudienceBenefit } from "@/features/landing/components/AudienceLayout"
import { OrganizerDemo } from "@/features/landing/components/OrganizerDemo"
import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"

// Public presentation page for organizers; static, no loader.
export const Route = createFileRoute("/for-organizers")({ component: ForOrganizersPage })

const BENEFITS: AudienceBenefit[] = [
  {
    icon: IconClipboardList,
    title: "Přihlášky",
    text: "Všechny přihlášky na jednom místě, s údaji, které jste od účastníků chtěli.",
  },
  {
    icon: IconCalendarCog,
    title: "Termíny a kapacita",
    text: "Akce může mít více termínů. U každého vidíte, kolik míst zbývá.",
  },
  {
    icon: IconBed,
    title: "Ubytování",
    text: "Nastavíte pokoje a lůžka a sledujete jejich obsazenost.",
  },
  {
    icon: IconListCheck,
    title: "Vyhodnocení",
    text: "Aplikace navrhne, koho přijmout. Účast potvrdíte až po vlastní kontrole.",
  },
  {
    icon: IconUserPlus,
    title: "Náhradníci",
    text: "Kdo se nevešel, čeká jako náhradník a uvolněné místo může dostat on.",
  },
  {
    icon: IconWallet,
    title: "Přijaté platby",
    text: "Přehled, kdo už zaplatil a kolik zbývá vybrat.",
  },
]

function ForOrganizersPage() {
  return (
    <>
      <Seo title="Pro organizátory" />
      <AudienceLayout
        header={<ParticipantAwareHeader />}
        title="Pro organizátory"
        lead="Přihlášky, termíny, ubytování i platby vaší akce v jedné aplikaci místo tabulek a e-mailů."
        illustration={<OrganizerToolkitIllustration />}
        actions={
          <>
            <Button
              asChild
              size="lg"
            >
              <Link to={ROUTES.signup}>
                Založit účet
                <IconArrowRight aria-hidden />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
            >
              <Link to={ROUTES.login}>Přihlásit se</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
            >
              <Link
                to={ROUTES.home}
                hash={SECTIONS.pricing}
              >
                Ceník
              </Link>
            </Button>
          </>
        }
        benefits={BENEFITS}
        demo={<OrganizerDemo />}
        otherAudience={{ to: ROUTES.forParticipants, label: "Pro účastníky" }}
      />
    </>
  )
}
