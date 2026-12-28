import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { WorkspacePage } from "@/components/WorkspacePage"

import { evaluationKeys } from "@/features/accommodation/api/evaluationQueryOptions"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { eventRegistrationQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { OrganizerRegistrationEdit } from "@/features/registrations/components/OrganizerRegistrationEdit/OrganizerRegistrationEdit"
import { ORGANIZER_REGISTRATION_TABS } from "@/features/registrations/components/RegistrationDetail/RegistrationDetail"

export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/registrations/$registrationId_/edit",
)({
  validateSearch: z.object({
    tab: z.enum(ORGANIZER_REGISTRATION_TABS).optional().catch(undefined),
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
      context.queryClient.ensureQueryData(
        eventRegistrationQueryOptions(params.organizationId, params.eventId, params.registrationId),
      ),
    ]),
  component: EditRegistrationPage,
})

function EditRegistrationPage() {
  const { organizationId, eventId, registrationId } = Route.useParams()
  const navigate = Route.useNavigate()
  const { tab } = Route.useSearch()
  const queryClient = useQueryClient()
  const { data: registration } = useSuspenseQuery(
    eventRegistrationQueryOptions(organizationId, eventId, registrationId),
  )
  const name = `${registration.firstName} ${registration.lastName}`
  const detail = { organizationId, eventId, registrationId }

  return (
    <WorkspacePage width="form">
      <Seo title={`Upravit přihlášku – ${name}`} />
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            ancestor={
              <Link
                to={ROUTES.eventRegistrations}
                params={{ organizationId, eventId }}
              >
                Přihlášky
              </Link>
            }
            parent={
              <Link
                to={ROUTES.registration}
                params={detail}
                search={{ tab }}
              >
                {name}
              </Link>
            }
            current="Upravit přihlášku"
          />
        }
        title="Upravit přihlášku"
      />
      <OrganizerRegistrationEdit
        organizationId={organizationId}
        eventId={eventId}
        registrationId={registrationId}
        onLeave={() => {
          // The terms and answers are inputs of the evaluation: its proposals turn stale.
          void queryClient.invalidateQueries({
            queryKey: evaluationKeys.event(organizationId, eventId),
          })
          void navigate({ to: ROUTES.registration, params: detail, search: { tab } })
        }}
      />
    </WorkspacePage>
  )
}
