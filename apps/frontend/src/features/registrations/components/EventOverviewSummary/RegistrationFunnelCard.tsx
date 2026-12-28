import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"

import { OverviewStatisticsCard } from "@/features/registrations/components/EventOverviewSummary/OverviewStatisticsCard"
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

// Every bar compares registrations in one status with all active registrations; these are not steps.
export function RegistrationFunnelCard({
  organizationId,
  eventId,
  stages,
  isPlacedLoading,
  hasPlacedFailed,
}: RegistrationFunnelCardProps) {
  const registered = stages[0]?.count ?? 0

  return (
    <OverviewStatisticsCard
      title="Stav přihlášek"
      summary={registered > 0 ? <>Ukazatele vycházejí z {registered} aktivních přihlášek.</> : null}
    >
      {registered === 0 ? (
        <p className="my-auto text-sm text-muted-foreground">
          Zatím nejsou žádné aktivní přihlášky.
        </p>
      ) : (
        <ul className="flex flex-1 flex-col gap-2 text-sm">
          {stages.map((stage) => {
            const { to, search } = destination(stage.key)
            return (
              <li key={stage.key}>
                <Link
                  to={to}
                  params={{ organizationId, eventId }}
                  search={search}
                  className="-mx-2 block space-y-1 rounded-md px-2 py-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="flex justify-between gap-2">
                    <span className="min-w-0">{stage.label}</span>
                    <span className="shrink-0 font-mono font-medium tabular-nums">
                      {stage.count}
                    </span>
                  </span>
                  <Progress
                    value={Math.round((stage.count / registered) * 100)}
                    aria-label={`${stage.label}: ${stage.count} z ${registered} aktivních přihlášek`}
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
    </OverviewStatisticsCard>
  )
}
