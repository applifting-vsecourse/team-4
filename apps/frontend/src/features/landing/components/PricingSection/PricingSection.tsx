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
      title="Ceník pro organizátory"
    >
      <div className="space-y-12">
        <div className="space-y-4">
          <PricingPlans />
          <p className="text-sm text-muted-foreground">
            Uvedené ceny jsou konečné. Platí organizátor, účastník nic nepřidává.
          </p>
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
          <div className="mx-auto w-full space-y-4 md:w-9/10">
            <PlanComparison />
            <p className="text-sm text-muted-foreground">
              Měsíční i roční předplatné mají stejné funkce Premium.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-h3">Časté otázky</h3>
          <PricingFaq />
        </div>
      </div>
    </LandingSection>
  )
}
