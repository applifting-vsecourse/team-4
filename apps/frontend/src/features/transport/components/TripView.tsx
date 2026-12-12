import { IconBus } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { Notice } from "@/components/Notice"
import { StatCard } from "@/components/StatCard"
import { StatGrid } from "@/components/StatGrid"
import { Button } from "@/components/ui/button"

import { type Trip, type TripDirection } from "@/features/transport/api/transportSchemas"
import { TravellersTable } from "@/features/transport/components/TravellersTable"

export function TripView({
  trip,
  direction,
  organizationId,
  eventId,
}: {
  trip: Trip
  direction: TripDirection
  organizationId: string
  eventId: string
}) {
  if (trip.own + trip.shared + trip.unanswered === 0) {
    return (
      <EmptyState
        icon={IconBus}
        title={
          direction === "there"
            ? "Na začátek termínu nikdo nepřijíždí"
            : "Na konci termínu nikdo neodjíždí"
        }
        description="Počítají se potvrzení účastníci. Kdo v termínu jen pokračuje z předchozího nebo do dalšího, necestuje."
        action={
          <Button
            asChild
            variant="outline"
          >
            <Link
              to={ROUTES.eventRegistrations}
              params={{ organizationId, eventId }}
            >
              Přejít na přihlášky
            </Link>
          </Button>
        }
      />
    )
  }
  // As in Platby: the counts in one compact row above the people, who get the
  // full width. The counts only inform; nothing filters the list.
  return (
    <div className="space-y-4">
      <section
        aria-label="Souhrn dopravy"
        className="min-w-0"
      >
        <StatGrid maxColumns={3}>
          <StatCard
            label="Společná doprava"
            value={trip.shared}
            isZero={trip.shared === 0}
          />
          <StatCard
            label="Vlastní doprava"
            value={trip.own}
            isZero={trip.own === 0}
          />
          <StatCard
            label="Doprava neuvedena"
            value={trip.unanswered}
            isZero={trip.unanswered === 0}
          />
        </StatGrid>
      </section>
      {trip.shared > 0 ? (
        <TravellersTable
          travellers={trip.travellers}
          containerLabel="Cestující společnou dopravou"
          registrationOf={{ organizationId, eventId }}
        />
      ) : (
        // People travel, only none by the shared transport: unlike an
        // empty journey, the counts above stay.
        <Notice
          tone="info"
          title="Společnou dopravou zatím nikdo nezvolil."
        />
      )}
    </div>
  )
}
