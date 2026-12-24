import { IconExternalLink } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { Button } from "@/components/ui/button"

// The way on from a Free limit, as the action of its FormError: the price
// list, in a new tab so the refused form or dialog keeps what was entered.
// `secondary` keeps it neutral; an outline button would take the error's red.
// Until the organization's plan settings exist, the public price list is where
// Premium is described.
export function PremiumOfferLink() {
  return (
    <Button
      asChild
      variant="secondary"
      size="sm"
    >
      <Link
        to={ROUTES.home}
        hash={SECTIONS.pricing}
        target="_blank"
      >
        <IconExternalLink aria-hidden />
        Přejít na Premium
        <span className="sr-only"> (otevře se v novém okně)</span>
      </Link>
    </Button>
  )
}
