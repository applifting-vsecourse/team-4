import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PageSection } from "@/components/PageSection"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import {
  OpeningConditions,
  type OpeningConditionsProps,
} from "@/features/events/components/PublicEventAccessSection/OpeningConditions"

export function OpeningReadiness({
  organizationId,
  event,
  onTermAdded,
}: Omit<OpeningConditionsProps, "shouldShowOnlyMissing">) {
  return (
    <PageSection title="Před otevřením přihlašování">
      <Card>
        <CardContent>
          {event.openingBlockers.length > 0 ? (
            <OpeningConditions
              organizationId={organizationId}
              event={event}
              shouldShowOnlyMissing
              onTermAdded={onTermAdded}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p>Všechny podmínky jsou splněné.</p>
              <Button
                asChild
                variant="link"
                size="sm"
              >
                <Link
                  to={ROUTES.eventSettings}
                  params={{ organizationId, eventId: event.id }}
                  hash="registration-heading"
                >
                  Přejít k otevření přihlašování
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </PageSection>
  )
}
