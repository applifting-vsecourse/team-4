import { IconPrinter } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { PendingButton } from "@/components/PendingButton"
import { RefreshButton } from "@/components/RefreshButton"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarDate, formatCalendarRange } from "@/lib/date"

import { eventTransportQueryOptions } from "@/features/transport/api/transportQueryOptions"
import { tripDirectionSchema, type TripDirection } from "@/features/transport/api/transportSchemas"
import { TripView } from "@/features/transport/components/TripView"
import { usePrintAfterReload } from "@/features/transport/hooks/usePrintAfterReload"
import { DIRECTION_TITLES } from "@/features/transport/lib/directions"

type TransportSectionProps = {
  organizationId: string
  eventId: string
  termId: string
  direction: TripDirection
  onSelectDirection: (direction: TripDirection) => void
}

// For one term and direction, how many travel by themselves and by the shared
// transport, and who the shared ones are. A stay continuing into the next term
// is no journey. A failed first load is never shown as empty; a failed refresh
// keeps the last list and says so.
export function TransportSection({
  organizationId,
  eventId,
  termId,
  direction,
  onSelectDirection,
}: TransportSectionProps) {
  const query = useQuery(eventTransportQueryOptions(organizationId, eventId))
  const term = query.data?.terms.find((item) => item.id === termId)
  const trip = term?.[direction]
  const printing = usePrintAfterReload(query)

  return (
    <Tabs
      value={direction}
      onValueChange={(next) => onSelectDirection(tripDirectionSchema.parse(next))}
    >
      <TabsList aria-label="Směr">
        {tripDirectionSchema.options.map((option) => (
          <TabsTrigger
            key={option}
            value={option}
          >
            {DIRECTION_TITLES[option]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent
        value={direction}
        className="mt-4"
      >
        <PageSection
          title={
            trip
              ? `${DIRECTION_TITLES[direction]} · ${formatCalendarDate(trip.date)}`
              : DIRECTION_TITLES[direction]
          }
          // The term the counts and people belong to, under the journey.
          description={
            term
              ? `${term.label} · ${formatCalendarRange(term.startDate, term.endDate)}`
              : undefined
          }
          isBusy={query.isFetching}
          actions={
            <>
              <RefreshButton
                isRefreshing={query.isFetching}
                onRefresh={() => query.refetch()}
              />
              {trip && trip.shared > 0 ? (
                <PendingButton
                  variant="default"
                  isPending={printing.isPreparing}
                  icon={<IconPrinter aria-hidden="true" />}
                  onClick={() => void printing.print()}
                >
                  Vytisknout seznam
                </PendingButton>
              ) : null}
            </>
          }
        >
          {query.isError ? (
            <LoadError
              title={query.data ? "Aktualizace se nezdařila" : "Dopravu se nepodařilo načíst"}
              shownFrom={query.data ? query.dataUpdatedAt : undefined}
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : null}
          {trip ? (
            <TripView
              trip={trip}
              termId={termId}
              direction={direction}
              organizationId={organizationId}
              eventId={eventId}
            />
          ) : query.isPending ? (
            <LoadingBlock
              label="Načítání dopravy"
              className="space-y-2"
            >
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-32 w-full" />
            </LoadingBlock>
          ) : null}
        </PageSection>
      </TabsContent>
    </Tabs>
  )
}
