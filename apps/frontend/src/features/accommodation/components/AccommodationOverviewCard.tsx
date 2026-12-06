import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { usePlacedRegistrations } from "@/features/accommodation/hooks/usePlacedRegistrations"

type AccommodationOverviewCardProps = {
  organizationId: string
  eventId: string
  terms: { id: string; label: string }[]
}

// How many confirmed participants still have no room, then each term's beds and
// saved rooms, so the figures match Ubytování after a refresh.
export function AccommodationOverviewCard({
  organizationId,
  eventId,
  terms,
}: AccommodationOverviewCardProps) {
  const placements = usePlacedRegistrations(organizationId, eventId, terms)
  const { unplaced, isLoading, hasFailed } = placements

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
      {placements.terms && placements.terms.length > 0 ? (
        <ul
          aria-label="Ubytování po termínech"
          className="space-y-2"
        >
          {placements.terms.map((use) => (
            <li key={use.termId}>
              <p className="font-medium">{terms.find((term) => term.id === use.termId)?.label}</p>
              <dl className="text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <dt>Lůžka vč. přistýlek</dt>
                  <dd>{use.beds}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Potvrzení</dt>
                  <dd>{use.confirmed}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>S pokojem</dt>
                  <dd>{use.placed}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Bez pokoje</dt>
                  <dd>{use.unplaced}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : null}
    </OverviewCard>
  )
}
