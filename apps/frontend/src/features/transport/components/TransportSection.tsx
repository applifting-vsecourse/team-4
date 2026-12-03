import { IconBus, IconPrinter } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarDate, formatCalendarRange } from "@/lib/date"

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
          // The term the counts and people belong to, under the journey (S5-T07-4).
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
  // As in Platby: the counts in one compact row above the people, who get the
  // full width. The counts only inform; nothing filters the list.
  return (
    <div className="space-y-4">
      <section aria-label="Souhrn dopravy">
        <Card padding="none">
          <dl className="grid gap-2 p-3 md:grid-cols-3">
            <TripCount
              label="Společná doprava"
              value={trip.shared}
            />
            <TripCount
              label="Vlastní doprava"
              value={trip.own}
            />
            <TripCount
              label="Doprava neuvedena"
              value={trip.unanswered}
            />
          </dl>
        </Card>
      </section>
      {trip.shared > 0 ? (
        <TravellersTable
          travellers={trip.travellers}
          containerLabel="Cestující společnou dopravou"
          registrationOf={{ organizationId, eventId }}
        />
      ) : (
        // People travel, only none by the shared transport: unlike an
        // empty journey, the counts above stay.
        <Notice
          tone="info"
          title="Společnou dopravou zatím nikdo nezvolil."
        />
      )}
    </div>
  )
}

function TripCount({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-md border p-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-mono text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
