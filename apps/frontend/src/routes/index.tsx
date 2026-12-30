import { IconArrowRight } from "@tabler/icons-react"
import { createFileRoute, Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OrganizerInvite } from "@/components/OrganizerInvite"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { AudiencePanels } from "@/features/landing/components/AudiencePanels/AudiencePanels"
import { LandingEntryActions } from "@/features/landing/components/LandingEntryActions"
import { LandingHero } from "@/features/landing/components/LandingHero"
import { LandingLayout } from "@/features/landing/components/LandingLayout/LandingLayout"
import { LandingSection } from "@/features/landing/components/LandingSection"
import { PricingSection } from "@/features/landing/components/PricingSection/PricingSection"
import { ProductTour } from "@/features/landing/components/ProductTour/ProductTour"
import { LANDING_WRAP } from "@/features/landing/lib/landingLayout"
import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"
import { CatalogPreview } from "@/features/public-events/components/CatalogPreview"

// No loader: the catalog preview loads inside the page, so an empty or failing
// catalog never holds up the landing page.
export const Route = createFileRoute("/")({ component: HomePage })

// What akc.io is, how an event runs in it, its two audiences, the catalog,
// and a way in for each.
function HomePage() {
  return (
    <>
      <Seo />
      <LandingLayout header={<ParticipantAwareHeader />}>
        <LandingHero
          eyebrow="Přihlášky, ubytování a platby na jednom místě"
          title="Akce bez chaosu"
          lead="Pořadatelé mají celou akci pod kontrolou. Účastníci najdou akci, přihlásí se a vědí, na čem jsou."
          actions={<LandingEntryActions size="lg" />}
        />

        <LandingSection
          headingId="jak-nadpis"
          eyebrow="Jak to funguje"
          title="Od první přihlášky po poslední platbu"
        >
          <ProductTour />
        </LandingSection>

        <LandingSection
          headingId="dve-strany"
          title="Jedna akce, dvě strany. Každá dostane, co potřebuje."
        >
          <AudiencePanels />
        </LandingSection>

        <PricingSection />

        {/* The soonest published events and the way into the whole catalog. */}
        <LandingSection
          headingId="katalog-nadpis"
          eyebrow="Katalog akcí"
          title="Kam se letos vydat?"
          aside={
            <>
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
            </>
          }
        >
          <CatalogPreview />
        </LandingSection>

        <div className={LANDING_WRAP}>
          <OrganizerInvite
            headingId="cta-nadpis"
            title="Připraveni na akci bez chaosu?"
            actions={<LandingEntryActions />}
          />
        </div>
      </LandingLayout>
    </>
  )
}
