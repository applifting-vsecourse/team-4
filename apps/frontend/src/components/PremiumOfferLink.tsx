import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { Button } from "@/components/ui/button"

// The way on from a Free limit: the price list, in a new tab so the refused
// form or dialog keeps what was entered. Until the organization's plan
// settings exist, the public price list is where Premium is described.
export function PremiumOfferLink() {
  return (
    <Button
      asChild
      variant="link"
      size="sm"
    >
      <Link
        to={ROUTES.home}
        hash={SECTIONS.pricing}
        target="_blank"
      >
        Přejít na Premium
        <span className="sr-only"> (otevře se v novém okně)</span>
      </Link>
    </Button>
  )
}
