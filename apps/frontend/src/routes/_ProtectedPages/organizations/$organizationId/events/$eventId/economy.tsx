import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { RefreshButton } from "@/components/RefreshButton"
import { Seo } from "@/components/Seo"
import { Skeleton } from "@/components/ui/skeleton"
import { WorkspacePage } from "@/components/WorkspacePage"

import { useSession } from "@/features/auth/hooks/useSession"
import { economyQueryOptions } from "@/features/economy/api/economyQueryOptions"
import { EconomySummary } from "@/features/economy/components/EconomySummary"
import { ExpensesSection } from "@/features/economy/components/ExpensesSection"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"

export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/economy",
)({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: EconomyPage,
  errorComponent: Unavailable,
})

function EconomyPage() {
  const { organizationId, eventId } = Route.useParams()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const economy = useQuery(economyQueryOptions(organizationId, eventId))

  return (
    <WorkspacePage>
      <Seo title={`Ekonomika – ${event.name}`} />
      <PageHeader
        title="Ekonomika"
        actions={
          <RefreshButton
            isRefreshing={economy.isFetching}
            onRefresh={() => economy.refetch()}
          />
        }
      />
      {economy.isPending ? (
        <LoadingBlock
          label="Načítání ekonomiky akce"
          className="space-y-4"
        >
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-48 w-full" />
        </LoadingBlock>
      ) : economy.isError && !economy.data ? (
        <LoadError
          variant="page"
          title="Ekonomiku akce se nepodařilo načíst"
          onRetry={() => economy.refetch()}
          isRetrying={economy.isFetching}
        />
      ) : economy.data ? (
        <div className="space-y-6">
          {economy.isRefetchError ? (
            <LoadError
              shownFrom={economy.dataUpdatedAt}
              onRetry={() => economy.refetch()}
              isRetrying={economy.isFetching}
            />
          ) : null}
          <EconomySummary summary={economy.data.summary} />
          <ExpensesSection
            organizationId={organizationId}
            eventId={eventId}
            expenses={economy.data.expenses}
            totalMinor={economy.data.summary.expensesMinor}
          />
        </div>
      ) : null}
    </WorkspacePage>
  )
}

function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Ekonomika" />
      <RecordUnavailable
        action={
          <BackToEventsButton
            organizationId={organizationId}
            userId={user?.id}
          />
        }
      />
    </WorkspacePage>
  )
}
