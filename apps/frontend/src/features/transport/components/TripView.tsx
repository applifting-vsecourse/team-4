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
import { boardedOf, formatBoarded } from "@/features/transport/lib/boarding"

type TripViewProps = {
  trip: Trip
  termId: string
  direction: TripDirection
  organizationId: string
  eventId: string
}

// As in Platby: the counts in one compact row above the people, who get the
// full width. The counts only inform; nothing filters the list. Who boarded
// counts only the people on the list, so an empty journey shows 0/0.
export function TripView({ trip, termId, direction, organizationId, eventId }: TripViewProps) {
  const isEmpty = trip.own + trip.shared + trip.unanswered === 0
  return (
    <div className="space-y-4">
      <section
        aria-label="Souhrn dopravy"
        className="min-w-0"
      >
        <StatGrid maxColumns={4}>
          <StatCard
            label="Společná doprava"
            value={trip.shared}
            isZero={trip.shared === 0}
          />
          <StatCard
            label="Nastoupilo"
            value={formatBoarded(trip)}
            isZero={boardedOf(trip).boarded === 0}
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
      {isEmpty ? (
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
      ) : trip.shared > 0 ? (
        <TravellersTable
          // Another journey starts without the saves and failures of this one.
          key={`${termId}-${direction}`}
          travellers={trip.travellers}
          journey={{ termId, direction, date: trip.date }}
          containerLabel="Cestující společnou dopravou"
          registrationOf={{ organizationId, eventId }}
        />
      ) : (
        <Notice
          tone="info"
          title="Společnou dopravou zatím nikdo nezvolil."
        />
      )}
    </div>
  )
}
