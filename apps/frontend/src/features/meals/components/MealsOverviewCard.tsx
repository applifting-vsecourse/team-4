import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { czechCountForm, OverviewCard } from "@/components/OverviewCard"
import { OverviewMetric } from "@/components/OverviewMetric"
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

// How many people the kitchen cooks for in the nearest term.
export function MealsOverviewCard({ organizationId, eventId, terms }: MealsOverviewCardProps) {
  const term = nearestTerm(terms)
  const query = useQuery({
    ...mealOverviewQueryOptions(organizationId, eventId, term?.id ?? ""),
    enabled: Boolean(term),
  })

  const label = query.data
    ? czechCountForm(query.data.participants, {
        one: "strávník",
        few: "strávníci",
        other: "strávníků",
      })
    : "strávníků"
  const headline = !term ? (
    <span className="text-base leading-6 font-semibold">Bez nadcházejícího termínu</span>
  ) : (
    <OverviewMetric
      value={
        query.data ? (
          query.data.participants
        ) : query.isError ? (
          "–"
        ) : (
          <Skeleton className="h-8 w-16" />
        )
      }
      label={label}
    />
  )

  return (
    <OverviewCard
      title="Stravování"
      scope={
        term
          ? `Termín ${term.label} · ${formatCalendarRange(term.startDate, term.endDate)}`
          : undefined
      }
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
      {term ? (
        query.isError ? (
          <p className="text-muted-foreground">Počet strávníků se nepodařilo načíst.</p>
        ) : null
      ) : null}
    </OverviewCard>
  )
}
