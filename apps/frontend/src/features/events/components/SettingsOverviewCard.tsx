import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"

import { type EventDetail } from "@/features/events/api/eventSchemas"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"

// Přehled → Nastavení: the state of the event and whether the catalog shows it.
export function SettingsOverviewCard({
  organizationId,
  event,
}: {
  organizationId: string
  event: EventDetail
}) {
  return (
    <OverviewCard
      title="Nastavení"
      headline={<EventStatusBadge status={event.status} />}
      action={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventSettings}
            params={{ organizationId, eventId: event.id }}
          >
            Zobrazit nastavení
          </Link>
        </Button>
      }
    >
      <p className="text-muted-foreground">
        {event.isPublished ? "Akce je zveřejněná v katalogu." : "Akce není v katalogu."}
      </p>
    </OverviewCard>
  )
}
