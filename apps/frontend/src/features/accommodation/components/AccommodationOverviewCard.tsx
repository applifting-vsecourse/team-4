import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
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

  return (
    <OverviewCard
      title="Ubytování"
      headline={isLoading ? <Skeleton className="h-8 w-16" /> : hasFailed ? "–" : unplaced}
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
      <p className="text-muted-foreground">
        {hasFailed
          ? "Počet účastníků bez pokoje se nepodařilo načíst."
          : "Potvrzených účastníků bez pokoje."}
      </p>
    </OverviewCard>
  )
}
