import { IconBus, IconPrinter } from "@tabler/icons-react"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarDate } from "@/lib/date"

import { eventTransportQueryOptions } from "@/features/transport/api/transportQueryOptions"
import {
  tripDirectionSchema,
  type Trip,
  type TripDirection,
} from "@/features/transport/api/transportSchemas"
import { TravellersTable } from "@/features/transport/components/TravellersTable"
import { DIRECTION_TITLES } from "@/features/transport/lib/directions"

type TransportSectionProps = {
  organizationId: string
  eventId: string
  termId: string
  direction: TripDirection
  onSelectDirection: (direction: TripDirection) => void
}

// Správa akce → Doprava (S5-03): for one term and direction, how many travel
// by themselves and by the shared transport, and who the shared ones are. A
// stay continuing into the next term is no journey. A failed first load is
// never shown as empty; a failed refresh keeps the last list and says so.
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
          isBusy={query.isFetching}
          actions={
            <>
              <RefreshButton
                isRefreshing={query.isFetching}
                onRefresh={() => query.refetch()}
              />
              {trip && trip.shared > 0 ? (
                <Button
                  variant="outline"
                  onClick={() => window.print()}
                >
                  <IconPrinter aria-hidden="true" />
                  Vytisknout seznam
                </Button>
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

function TripView({
  trip,
  direction,
  organizationId,
  eventId,
}: {
  trip: Trip
  direction: TripDirection
  organizationId: string
  eventId: string
}) {
  if (trip.own + trip.shared + trip.unanswered === 0) {
    return (
      <EmptyState
        icon={IconBus}
        title={
          direction === "there"
            ? "Na začátek termínu nikdo nepřijíždí"
            : "Na konci termínu nikdo neodjíždí"
        }
        description="Počítají se potvrzení účastníci. Kdo v termínu jen pokračuje z předchozího nebo do dalšího, necestuje."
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
    )
  }
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Count label="Společná doprava">{trip.shared}</Count>
        <Count label="Vlastní doprava">{trip.own}</Count>
        {trip.unanswered > 0 ? (
          <Count label="Bez volby (starší přihlášky)">{trip.unanswered}</Count>
        ) : null}
      </dl>
      {trip.shared > 0 ? (
        <Card padding="none">
          <TravellersTable
            travellers={trip.travellers}
            containerLabel="Cestující společnou dopravou"
          />
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">
          Společnou dopravou tento den nikdo necestuje.
        </p>
      )}
    </div>
  )
}

function Count({ label, children }: { label: string; children: number }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-mono text-h3 tabular-nums">{children}</dd>
    </div>
  )
}
