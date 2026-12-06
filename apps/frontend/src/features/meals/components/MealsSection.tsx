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
import { Skeleton } from "@/components/ui/skeleton"
import { formatCalendarRange } from "@/lib/date"

import { mealOverviewQueryOptions } from "@/features/meals/api/mealQueryOptions"
import { MealCountsTable } from "@/features/meals/components/MealCountsTable"
import { MealLegend } from "@/features/meals/components/MealLegend"
import { MealNotes } from "@/features/meals/components/MealNotes"
import { MealsCsvExportButton } from "@/features/meals/components/MealsCsvExportButton"
import { mealColumns } from "@/features/meals/lib/mealCategories"

type MealsSectionProps = {
  organizationId: string
  eventId: string
  termId: string
  /** Names the event in the exported CSV. */
  eventName: string
}

// Správa akce → Stravování (S5-04): the meal counts of one term for each day,
// by diet category, the printout for the kitchen and the CSV export. A failed
// first load is never shown as empty; a failed refresh keeps the last counts
// and says so.
export function MealsSection({ organizationId, eventId, termId, eventName }: MealsSectionProps) {
  const query = useQuery(mealOverviewQueryOptions(organizationId, eventId, termId))
  const { data } = query
  // While the other term loads, the previous counts stay but are not acted on.
  const isStale = Boolean(data) && data?.termId !== termId
  const columns = data ? mealColumns(data) : []

  return (
    <div className="w-full min-w-0 space-y-6">
      <PageSection
        title="Denní počty strávníků"
        description={data ? formatCalendarRange(data.startDate, data.endDate) : undefined}
        actions={
          <>
            <RefreshButton
              isRefreshing={query.isFetching}
              onRefresh={() => query.refetch()}
            />
            {data && data.participants > 0 ? (
              <>
                <MealsCsvExportButton
                  overview={data}
                  eventName={eventName}
                  isDisabled={isStale}
                />
                <Button
                  disabled={isStale}
                  onClick={() => window.print()}
                >
                  <IconPrinter aria-hidden="true" />
                  Vytisknout
                </Button>
              </>
            ) : null}
          </>
        }
        className="w-full min-w-0"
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
            <div inert={isStale}>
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
            </div>
          ) : (
            <div
              inert={isStale}
              className="space-y-3"
            >
              <MealCountsTable
                overview={data}
                containerLabel="Tabulka stravování po dnech"
              />
              {columns.length > 1 ? <MealLegend overview={data} /> : null}
              <p className="text-sm text-muted-foreground">
                Každý účastník je započítán v jedné variantě nebo kombinaci.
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

      {data && data.notes.length > 0 ? (
        <div inert={isStale}>
          <MealNotes
            organizationId={organizationId}
            eventId={eventId}
            notes={data.notes}
          />
        </div>
      ) : null}
    </div>
  )
}
