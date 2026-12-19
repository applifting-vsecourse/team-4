import { IconArrowRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { LandingSection } from "@/features/landing/components/LandingSection"
import { PlanComparison } from "@/features/landing/components/PricingSection/PlanComparison"
import { PricingFaq } from "@/features/landing/components/PricingSection/PricingFaq"
import { PricingPlans } from "@/features/landing/components/PricingSection/PricingPlans"

/** Public price list for organizers: plans, what each includes and the questions that decide between them. */
export function PricingSection() {
  return (
    <LandingSection
      id={SECTIONS.pricing}
      headingId="cenik-nadpis"
      eyebrow="Ceník pro organizátory"
      title="Čtyři varianty, konečné ceny"
    >
      <div className="space-y-12">
        <div className="space-y-4">
          <PricingPlans />
          <div className="text-sm text-muted-foreground">
            <p>Uvedené ceny jsou konečné.</p>
            <p>Platí organizátor. Účastníkovi akc.io nepřidává samostatný poplatek.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to={ROUTES.signup}>
              Založit účet
              <IconArrowRight aria-hidden />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
          >
            <Link to={ROUTES.login}>Přihlásit se</Link>
          </Button>
        </div>

        <div className="space-y-4">
          <h3 className="text-h3">Co je v tarifu</h3>
          <PlanComparison />
          <p className="text-sm text-muted-foreground">
            Všechny tři placené varianty mají stejné funkce Premium pro akce, které pokrývají.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="text-h3">Časté otázky</h3>
          <PricingFaq />
        </div>
      </div>
    </LandingSection>
  )
}
