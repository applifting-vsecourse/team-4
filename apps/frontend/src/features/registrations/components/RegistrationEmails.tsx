import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPragueDateTime } from "@/lib/date"

import { registrationEmailsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import type { RegistrationEmail } from "@/features/registrations/api/eventRegistrationSchemas"
import {
  EMAIL_TYPE_LABELS,
  emailProblemText,
  emailStatusView,
} from "@/features/registrations/lib/emailDelivery"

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

function EmailList({ emails }: { emails: RegistrationEmail[] }) {
  if (emails.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Účastníkovi zatím nebyl poslán žádný e-mail.</p>
    )
  }
  return (
    <ul className="divide-y divide-border text-sm">
      {emails.map((email) => {
        const status = emailStatusView(email)
        const problem = emailProblemText(email)
        return (
          <li
            key={email.id}
            className="space-y-1 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{EMAIL_TYPE_LABELS[email.type]}</p>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <p className="text-muted-foreground">
              <span className="break-all">{email.recipientEmail}</span> ·{" "}
              {formatPragueDateTime(email.updatedAt)}
            </p>
            {problem ? <p>{problem}</p> : null}
          </li>
        )
      })}
    </ul>
  )
}
