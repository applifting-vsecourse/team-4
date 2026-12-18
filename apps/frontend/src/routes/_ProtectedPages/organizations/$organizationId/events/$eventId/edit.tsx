import { useState } from "react"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { WorkspacePage } from "@/components/WorkspacePage"
import { readApiError } from "@/lib/apiError"

import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { type EventInput } from "@/features/events/api/eventSchemas"
import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import { EventForm } from "@/features/events/components/EventForm/EventForm"
import { EventLockedAlert } from "@/features/events/components/EventLockedAlert"
import { useRefreshEvent, useUpdateEvent } from "@/features/events/hooks/useEventMutations"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"

export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/edit",
)({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
  component: EditEventPage,
  errorComponent: Unavailable,
})

function EditEventPage() {
  const { organizationId, eventId } = Route.useParams()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const navigate = useNavigate()
  const updateEvent = useUpdateEvent(organizationId, eventId)
  const refreshEvent = useRefreshEvent(organizationId, eventId)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // Captured once: a refetch must not overwrite what the organizer is typing.
  const [initialValues] = useState<EventInput>(() => ({
    name: event.name,
    location: event.location,
    description: event.description,
  }))

  const backToSettings = () =>
    navigate({ to: ROUTES.eventSettings, params: { organizationId, eventId } })

  const handleSubmit = async (values: EventInput) => {
    setErrorMessage(null)
    try {
      await updateEvent.mutateAsync(values)
      toast.success("Změny akce byly uloženy.")
      await backToSettings()
    } catch (error) {
      const apiError = readApiError(error)
      if (apiError.code === "event_locked") await refreshEvent()
      setErrorMessage(
        (apiError.status === 400 || apiError.code === "event_locked") && apiError.message
          ? apiError.message
          : "Změny se nepodařilo uložit. Zkuste to prosím znovu.",
      )
    }
  }

  return (
    <WorkspacePage width="form">
      <Seo title={`Upravit akci ${event.name}`} />
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            parent={
              <Link
                to={ROUTES.eventSettings}
                params={{ organizationId, eventId }}
              >
                Nastavení
              </Link>
            }
            current="Upravit akci"
          />
        }
        title="Upravit akci"
      />
      {event.isLocked ? (
        <div className="space-y-4">
          <EventLockedAlert status={event.status} />
          <Button
            asChild
            variant="outline"
          >
            <Link
              to={ROUTES.eventSettings}
              params={{ organizationId, eventId }}
            >
              Zpět na nastavení
            </Link>
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent>
            <EventForm
              initialValues={initialValues}
              submitLabel="Uložit změny"
              isLoading={updateEvent.isPending}
              errorMessage={errorMessage}
              onSubmit={handleSubmit}
              onCancel={backToSettings}
            />
          </CardContent>
        </Card>
      )}
    </WorkspacePage>
  )
}

// A foreign and a missing event look the same.
function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Upravit akci" />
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
