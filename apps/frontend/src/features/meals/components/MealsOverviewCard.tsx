import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCalendarRange, todayInPrague } from "@/lib/date"

import { mealOverviewQueryOptions } from "@/features/meals/api/mealQueryOptions"

type MealTerm = { id: string; label: string; startDate: string; endDate: string }

type MealsOverviewCardProps = { organizationId: string; eventId: string; terms: MealTerm[] }

// The term that is running or starts next; none once every term is over.
const nearestTerm = (terms: MealTerm[]) => {
  const today = todayInPrague()
  return terms
    .filter((term) => term.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]
}

// Přehled → Stravování: how many people the kitchen cooks for in the nearest term.
export function MealsOverviewCard({ organizationId, eventId, terms }: MealsOverviewCardProps) {
  const term = nearestTerm(terms)
  const query = useQuery({
    ...mealOverviewQueryOptions(organizationId, eventId, term?.id ?? ""),
    enabled: Boolean(term),
  })

  const headline = !term ? (
    "–"
  ) : query.data ? (
    query.data.participants
  ) : query.isError ? (
    "–"
  ) : (
    <Skeleton className="h-8 w-16" />
  )

  return (
    <OverviewCard
      title="Stravování"
      headline={headline}
      action={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventMeals}
            params={{ organizationId, eventId }}
          >
            Zobrazit stravování
          </Link>
        </Button>
      }
    >
      <p className="text-muted-foreground">
        {!term
          ? "Žádný nadcházející termín."
          : query.isError
            ? "Počty strávníků se nepodařilo načíst."
            : `Strávníků v termínu ${term.label} (${formatCalendarRange(term.startDate, term.endDate)}).`}
      </p>
    </OverviewCard>
  )
}
