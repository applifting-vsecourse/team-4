import { useQueries } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { placementsQueryOptions } from "@/features/accommodation/api/placementQueryOptions"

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
  const placements = useQueries({
    queries: terms.map((term) => placementsQueryOptions(organizationId, eventId, term.id)),
  })
  const isLoading = placements.some((query) => query.isPending)
  const hasFailed = placements.some((query) => query.isError)
  const unplaced = placements.reduce(
    (sum, query) =>
      sum + (query.data?.people.filter((person) => person.roomId === null).length ?? 0),
    0,
  )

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
