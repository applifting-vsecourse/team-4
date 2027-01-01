import { useState } from "react"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { PremiumOffer } from "@/components/PremiumOffer"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Card, CardContent } from "@/components/ui/card"
import { WorkspacePage } from "@/components/WorkspacePage"
import { readApiError } from "@/lib/apiError"

import { useSession } from "@/features/auth/hooks/useSession"
import { type EventInput } from "@/features/events/api/eventSchemas"
import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import { EventForm } from "@/features/events/components/EventForm/EventForm"
import { useCreateEvent } from "@/features/events/hooks/useEventMutations"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"

export const Route = createFileRoute("/_ProtectedPages/organizations/$organizationId/events/new")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
  component: NewEventPage,
  errorComponent: Unavailable,
})

function NewEventPage() {
  const { organizationId } = Route.useParams()
  const navigate = useNavigate()
  const createEvent = useCreateEvent(organizationId)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isOverFreeLimit, setIsOverFreeLimit] = useState(false)
  const [submissionKey] = useState(() => crypto.randomUUID())

  const handleSubmit = async (values: EventInput) => {
    setErrorMessage(null)
    setIsOverFreeLimit(false)
    try {
      const event = await createEvent.mutateAsync({ ...values, submissionKey })
      await navigate({ to: ROUTES.event, params: { organizationId, eventId: event.id } })
    } catch (error) {
      const apiError = readApiError(error)
      // A value the server refuses, or the Free limit of events, says why.
      const isExplained = apiError.status === 400 || apiError.code === "free_event_limit"
      setIsOverFreeLimit(apiError.code === "free_event_limit")
      setErrorMessage(
        isExplained && apiError.message
          ? apiError.message
          : "Akci se nepodařilo vytvořit. Zkuste to prosím znovu.",
      )
    }
  }

  return (
    <WorkspacePage width="form">
      <Seo title="Nová akce" />
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            parent={
              <Link
                to={ROUTES.organization}
                params={{ organizationId }}
              >
                Akce a turnusy
              </Link>
            }
            current="Nová akce"
          />
        }
        title="Nová akce"
        description="Termíny přidáte po uložení akce."
      />
      <Card>
        <CardContent>
          <EventForm
            submitLabel="Vytvořit akci"
            isLoading={createEvent.isPending}
            errorMessage={errorMessage}
            errorAction={isOverFreeLimit ? <PremiumOffer limit="events" /> : undefined}
            onSubmit={handleSubmit}
            onCancel={() => navigate({ to: ROUTES.organization, params: { organizationId } })}
          />
        </CardContent>
      </Card>
    </WorkspacePage>
  )
}

function Unavailable() {
  const { organizationId } = Route.useParams()
  const { user } = useSession()
  return (
    <WorkspacePage>
      <PageHeader title="Nová akce" />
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
