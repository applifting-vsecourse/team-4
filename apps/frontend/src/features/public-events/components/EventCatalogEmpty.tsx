import { IconCalendarX } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"

/** No event is published at all; different from a filter with no match. */
export function EventCatalogEmpty() {
  return (
    <EmptyState
      icon={IconCalendarX}
      title="Zatím žádné veřejné akce"
      action={
        <Button asChild>
          <Link to={ROUTES.home}>Zpět na úvodní stránku</Link>
        </Button>
      }
    />
  )
}
