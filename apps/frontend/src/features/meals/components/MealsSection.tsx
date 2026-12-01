import { IconPrinter, IconToolsKitchen2 } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCalendarRange } from "@/lib/date"

import { mealOverviewQueryOptions } from "@/features/meals/api/mealQueryOptions"
import { MealCountsTable } from "@/features/meals/components/MealCountsTable"
import { MealDayList } from "@/features/meals/components/MealDayList"
import { MealLegend } from "@/features/meals/components/MealLegend"
import { MealNotes } from "@/features/meals/components/MealNotes"

type MealsSectionProps = { organizationId: string; eventId: string; termId: string }

// Správa akce → Stravování (S5-04): the meal counts of one term for each day,
// by diet category, and the printout for the kitchen. A failed first load is
// never shown as empty; a failed refresh keeps the last counts and says so.
export function MealsSection({ organizationId, eventId, termId }: MealsSectionProps) {
  const query = useQuery(mealOverviewQueryOptions(organizationId, eventId, termId))
  const { data } = query
  // While the other term loads, the previous counts stay but are not acted on.
  const isStale = Boolean(data) && data?.termId !== termId

  return (
    <div className="@container/meals">
      <div className="flex flex-col gap-8 @5xl/meals:flex-row @5xl/meals:items-start">
        <PageSection
          title="Denní počty strávníků"
          actions={
            <>
              <RefreshButton
                isRefreshing={query.isFetching}
                onRefresh={() => query.refetch()}
              />
              {data && data.participants > 0 ? (
                <Button
                  variant="outline"
                  disabled={isStale}
                  onClick={() => window.print()}
                >
                  <IconPrinter aria-hidden="true" />
                  Vytisknout
                </Button>
              ) : null}
            </>
          }
          className="min-w-0 flex-1"
          isBusy={query.isFetching}
        >
          {query.isError ? (
            <LoadError
              title={data ? "Aktualizace se nezdařila" : "Stravování se nepodařilo načíst"}
              shownFrom={data ? query.dataUpdatedAt : undefined}
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : null}

          {data ? (
            data.participants === 0 ? (
              <EmptyState
                icon={IconToolsKitchen2}
                title="V termínu zatím nejsou potvrzení účastníci"
                description="Počty se objeví po potvrzení první přihlášky."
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
            ) : (
              <div
                inert={isStale}
                className="space-y-4"
              >
                <MealDayList overview={data} />
                <div className="hidden space-y-3 md:block">
                  <Card>
                    <div className="-my-6">
                      <MealCountsTable
                        overview={data}
                        containerLabel="Tabulka stravování po dnech"
                      />
                    </div>
                  </Card>
                  <MealLegend overview={data} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {data.termLabel} · {formatCalendarRange(data.startDate, data.endDate)}
                  {isStale ? " – načítá se vybraný termín" : ""}
                </p>
              </div>
            )
          ) : query.isPending ? (
            <LoadingBlock
              label="Načítání stravování"
              className="space-y-2"
            >
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </LoadingBlock>
          ) : null}
        </PageSection>

        {data && data.participants > 0 && data.notes.length > 0 ? (
          <div
            inert={isStale}
            className="w-full @5xl/meals:w-96 @5xl/meals:shrink-0"
          >
            <MealNotes
              organizationId={organizationId}
              eventId={eventId}
              notes={data.notes}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
