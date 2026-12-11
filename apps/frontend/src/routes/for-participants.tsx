import {
  IconArrowRight,
  IconCalendar,
  IconFilePencil,
  IconRosetteDiscountCheck,
  IconSend,
  IconWallet,
} from "@tabler/icons-react"
import { createFileRoute, Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EventKindsIllustration } from "@/components/Illustrations"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { AudienceLayout, type AudienceBenefit } from "@/features/landing/components/AudienceLayout"
import { ParticipantDemo } from "@/features/landing/components/ParticipantDemo"
import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"

// Public presentation page for participants; static, no loader.
export const Route = createFileRoute("/for-participants")({ component: ForParticipantsPage })

const BENEFITS: AudienceBenefit[] = [
  {
    icon: IconSend,
    title: "Podání přihlášky",
    text: "Akci najdete v katalogu, vyberete termín a vyplníte přihlášku. Účet nepotřebujete.",
  },
  {
    icon: IconRosetteDiscountCheck,
    title: "Stav účasti",
    text: "Vidíte, jestli je vaše účast potvrzená, nebo čekáte jako náhradník.",
  },
  {
    icon: IconFilePencil,
    title: "Změny vlastních údajů",
    text: "Své údaje v přihlášce upravíte sami, bez psaní organizátorovi.",
  },
  {
    icon: IconWallet,
    title: "Přehled úhrad",
    text: "Kolik máte zaplatit, kolik už je uhrazeno a co zbývá.",
  },
  {
    icon: IconCalendar,
    title: "Program termínu",
    text: "Po potvrzení účasti uvidíte program svého termínu.",
  },
]

function ForParticipantsPage() {
  return (
    <>
      <Seo title="Pro účastníky" />
      <AudienceLayout
        header={<ParticipantAwareHeader />}
        title="Pro účastníky"
        lead="Najdete akci, přihlásíte se a pak na jednom místě vidíte, na čem jste."
        illustration={<EventKindsIllustration />}
        actions={
          <>
            <Button
              asChild
              size="lg"
            >
              <Link to={ROUTES.catalog}>
                Hledat v katalogu
                <IconArrowRight aria-hidden />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
            >
              <Link to={ROUTES.myRegistrations}>Moje přihlášky</Link>
            </Button>
          </>
        }
        benefits={BENEFITS}
        demo={<ParticipantDemo />}
        otherAudience={{ to: ROUTES.forOrganizers, label: "Pro organizátory" }}
      />
    </>
  )
}
