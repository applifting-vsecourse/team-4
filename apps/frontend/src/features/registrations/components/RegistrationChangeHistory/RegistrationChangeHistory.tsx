import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { registrationChangesQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { RegistrationChangeHistoryCard } from "@/features/registrations/components/RegistrationChangeHistoryCard/RegistrationChangeHistoryCard"

type RegistrationChangeHistoryProps = {
  organizationId: string
  eventId: string
  registrationId: string
}

/** The registration's past requests, rendered separately so the current request can stay prominent. */
export function RegistrationChangeHistory({
  organizationId,
  eventId,
  registrationId,
}: RegistrationChangeHistoryProps) {
  const query = useQuery(registrationChangesQueryOptions(organizationId, eventId, registrationId))
  // A failed load is never shown as an empty history.
  if (!query.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Historie změn</CardTitle>
        </CardHeader>
        <CardContent>
          {query.isError ? (
            <LoadError
              title="Historii změn se nepodařilo načíst"
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <LoadingBlock label="Načítání historie změn">
              <Skeleton className="h-20 w-full" />
            </LoadingBlock>
          )}
        </CardContent>
      </Card>
    )
  }
  return (
    <RegistrationChangeHistoryCard
      changes={query.data}
      shouldShowEmpty
    />
  )
}
