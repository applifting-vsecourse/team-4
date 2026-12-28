import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { czechCountForm, OverviewCard } from "@/components/OverviewCard"
import { OverviewMetric } from "@/components/OverviewMetric"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { usePlacedRegistrations } from "@/features/accommodation/hooks/usePlacedRegistrations"

type AccommodationOverviewCardProps = {
  organizationId: string
  eventId: string
  terms: { id: string; label: string }[]
}

// Confirmed participations without a room, summed across the event terms.
export function AccommodationOverviewCard({
  organizationId,
  eventId,
  terms,
}: AccommodationOverviewCardProps) {
  const placements = usePlacedRegistrations(organizationId, eventId, terms)
  const { unplaced, isLoading, hasFailed } = placements
  const label =
    isLoading || hasFailed
      ? "potvrzených účastí bez pokoje"
      : czechCountForm(unplaced ?? 0, {
          one: "potvrzená účast bez pokoje",
          few: "potvrzené účasti bez pokoje",
          other: "potvrzených účastí bez pokoje",
        })

  return (
    <OverviewCard
      title="Ubytování"
      headline={
        <OverviewMetric
          value={isLoading ? <Skeleton className="h-8 w-16" /> : hasFailed ? "–" : (unplaced ?? 0)}
          label={label}
        />
      }
      action={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventRooms}
            params={{ organizationId, eventId }}
          >
            Zobrazit ubytování
          </Link>
        </Button>
      }
    >
      {hasFailed ? (
        <p className="text-muted-foreground">
          Počet potvrzených účastí bez pokoje se nepodařilo načíst.
        </p>
      ) : (
        <p className="text-muted-foreground">Součet za všechny termíny akce.</p>
      )}
    </OverviewCard>
  )
}
