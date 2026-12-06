import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { czechCountForm, OverviewCard, OverviewMetric } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { usePlacedRegistrations } from "@/features/accommodation/hooks/usePlacedRegistrations"

type AccommodationOverviewCardProps = {
  organizationId: string
  eventId: string
  terms: { id: string }[]
}

// Přehled → Ubytování: how many confirmed participants still have no room.
export function AccommodationOverviewCard({
  organizationId,
  eventId,
  terms,
}: AccommodationOverviewCardProps) {
  const { unplaced, isLoading, hasFailed } = usePlacedRegistrations(organizationId, eventId, terms)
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
