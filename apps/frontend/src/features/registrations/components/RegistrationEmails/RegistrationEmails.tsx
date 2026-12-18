import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { registrationEmailsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { EmailList } from "@/features/registrations/components/RegistrationEmails/EmailList"

type RegistrationEmailsProps = {
  organizationId: string
  eventId: string
  registrationId: string
}

// What was sent to the participant and what became of it. Never the content of
// a message; a load that failed is not an empty list.
export function RegistrationEmails({
  organizationId,
  eventId,
  registrationId,
}: RegistrationEmailsProps) {
  const query = useQuery(registrationEmailsQueryOptions(organizationId, eventId, registrationId))

  return (
    <Card>
      <CardHeader>
        <CardTitle>E-maily</CardTitle>
      </CardHeader>
      <CardContent>
        {query.data ? (
          <EmailList emails={query.data} />
        ) : query.isError ? (
          <LoadError
            title="E-maily se nepodařilo načíst"
            isRetrying={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <LoadingBlock label="Načítání e-mailů">
            <Skeleton className="h-20 w-full" />
          </LoadingBlock>
        )}
      </CardContent>
    </Card>
  )
}
