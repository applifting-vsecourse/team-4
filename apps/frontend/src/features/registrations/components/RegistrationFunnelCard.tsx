import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"

import { type FunnelStage } from "@/features/registrations/lib/overviewCharts"

type RegistrationFunnelCardProps = {
  organizationId: string
  eventId: string
  stages: FunnelStage[]
  /** The room placements are still loading; their row is shown once they are. */
  isPlacedLoading: boolean
  /** The room placements could not be loaded, so the last stage is missing. */
  hasPlacedFailed: boolean
}

// Where a stage leads: the registrations it counts, or the rooms.
const destination = (key: FunnelStage["key"]) => {
  switch (key) {
    case "registered":
      return { to: ROUTES.eventRegistrations, search: {} }
    case "confirmed":
      return { to: ROUTES.eventRegistrations, search: { status: "confirmed" as const } }
    case "paid":
      return {
        to: ROUTES.eventRegistrations,
        search: { status: "confirmed" as const, payment: "paid" as const },
      }
    case "placed":
      return { to: ROUTES.eventRooms, search: {} }
  }
}

// Cesta přihlášky: how far the registrations got, each stage against everyone
// registered; a stage opens the people in it.
export function RegistrationFunnelCard({
  organizationId,
  eventId,
  stages,
  isPlacedLoading,
  hasPlacedFailed,
}: RegistrationFunnelCardProps) {
  const registered = stages[0]?.count ?? 0

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cesta přihlášky</CardTitle>
      </CardHeader>
      <CardContent>
        {registered === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zatím nejsou žádné přihlášky, cesta se zobrazí po první z nich.
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {stages.map((stage) => {
              const { to, search } = destination(stage.key)
              return (
                <li key={stage.key}>
                  <Link
                    to={to}
                    params={{ organizationId, eventId }}
                    search={search}
                    className="-mx-2 block space-y-1 rounded-md px-2 py-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="flex justify-between gap-2">
                      <span>{stage.label}</span>
                      <span className="font-medium">{stage.count}</span>
                    </span>
                    <Progress
                      value={Math.round((stage.count / registered) * 100)}
                      aria-label={`${stage.label}: ${stage.count} z ${registered}`}
                    />
                  </Link>
                </li>
              )
            })}
            {isPlacedLoading ? (
              <li aria-hidden>
                <Skeleton className="h-10 w-full" />
              </li>
            ) : null}
          </ul>
        )}
        {hasPlacedFailed && registered > 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Ubytování se nepodařilo načíst.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
