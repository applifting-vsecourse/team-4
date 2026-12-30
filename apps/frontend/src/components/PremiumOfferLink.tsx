import { IconExternalLink } from "@tabler/icons-react"
import { Link, useParams } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

// The way on from a Free limit, as the action of its FormError: the
// organization's Tarif a platby, in a new tab so the refused form or dialog
// keeps what was entered. Inside an event, the tab leads back to it.
// `secondary` keeps it neutral; an outline button would take the error's red.
export function PremiumOfferLink() {
  const { organizationId, eventId } = useParams({ strict: false })
  if (!organizationId) return null
  return (
    <Button
      asChild
      variant="secondary"
      size="sm"
    >
      <Link
        to={ROUTES.organizationSettings}
        params={{ organizationId }}
        search={eventId ? { eventId } : {}}
        target="_blank"
      >
        <IconExternalLink aria-hidden />
        Přejít na Premium
        <span className="sr-only"> (otevře se v novém okně)</span>
      </Link>
    </Button>
  )
}
