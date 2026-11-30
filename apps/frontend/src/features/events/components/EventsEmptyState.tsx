import { IconCalendarCog, IconPlus } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"

// An organization without events.
export function EventsEmptyState({ organizationId }: { organizationId: string }) {
  return (
    <EmptyState
      icon={IconCalendarCog}
      title="Zatím žádné akce"
      action={
        <Button asChild>
          <Link
            to={ROUTES.newEvent}
            params={{ organizationId }}
          >
            <IconPlus />
            Nová akce
          </Link>
        </Button>
      }
    />
  )
}
