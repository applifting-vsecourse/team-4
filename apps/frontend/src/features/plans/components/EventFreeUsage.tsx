import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PremiumOffer } from "@/components/PremiumOffer"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { eventPlanQueryOptions, planKeys } from "@/features/plans/api/planQueryOptions"
import { UsageMeter } from "@/features/plans/components/UsageMeter"

type EventFreeUsageProps = {
  organizationId: string
  eventId: string
}

// The event's confirmed people against the Free limit, where they are
// confirmed. Nothing in Premium; a plan that is loading or failed to load is
// never shown as no use. A decision or confirmation on the page, saved or
// refused, reloads it, so the count follows what the organizer just did.
export function EventFreeUsage({ organizationId, eventId }: EventFreeUsageProps) {
  const queryClient = useQueryClient()
  const plan = useQuery(eventPlanQueryOptions(organizationId, eventId))
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type !== "updated") return
        if (event.action.type !== "success" && event.action.type !== "error") return
        void queryClient.invalidateQueries({ queryKey: planKeys.event(organizationId, eventId) })
      }),
    [queryClient, organizationId, eventId],
  )
  if (plan.isPending) {
    return (
      <LoadingBlock label="Načítám využití Free">
        <Skeleton className="h-20 w-full" />
      </LoadingBlock>
    )
  }
  if (plan.isError) {
    return (
      <LoadError
        title="Využití Free se nepodařilo načíst"
        onRetry={() => plan.refetch()}
        isRetrying={plan.isFetching}
      />
    )
  }
  const { limits, usage } = plan.data
  if (!limits) return null
  const used = usage.confirmedParticipants ?? 0
  const isReached = used >= limits.confirmedParticipantsPerEvent
  return (
    <Card padding="compact">
      <CardContent>
        <div className="space-y-3">
          <UsageMeter
            label="Potvrzení účastníci ve Free"
            used={used}
            limit={limits.confirmedParticipantsPerEvent}
          >
            {isReached
              ? "Limit je vyčerpaný. Přihlášky mohou přicházet dál, další potvrzení ale vyžaduje Premium."
              : "Každý člověk s potvrzenou účastí se počítá jednou, i ve více termínech."}
          </UsageMeter>
          {isReached ? (
            <div className="flex justify-end">
              <PremiumOffer limit="confirmed_participants" />
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
