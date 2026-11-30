import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Bus } from "lucide-react"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"

import { AccommodationTermTabs } from "@/features/accommodation/components/AccommodationTermTabs"
import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import { tripDirectionSchema } from "@/features/transport/api/transportSchemas"
import { TransportPrintList } from "@/features/transport/components/TransportPrintList"
import { TransportSection } from "@/features/transport/components/TransportSection"

// Správa akce → Doprava (S5-03): one page with the term and direction in the URL.
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/transport",
)({
  // The selected term; the first one otherwise.
  validateSearch: z.object({
    term: z.string().uuid().optional().catch(undefined),
    direction: tripDirectionSchema.optional().catch(undefined),
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: TransportPage,
  errorComponent: Unavailable,
})

function TransportPage() {
  const { organizationId, eventId } = Route.useParams()
  const { data: organization } = useSuspenseQuery(organizationQueryOptions(organizationId))
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const { term, direction = "there" } = Route.useSearch()
  const navigate = Route.useNavigate()
  const termId = event.terms.find((t) => t.id === term)?.id ?? event.terms[0]?.id

  return (
    <WorkspacePage>
      <div className="print:hidden">
        <Seo title={`Doprava – ${event.name}`} />
        <PageHeader
          breadcrumb={
            <EventBreadcrumb
              organizationId={organizationId}
              organizationName={organization.name}
              event={event}
              current="Doprava"
            />
          }
          title={event.name}
          badge={<EventStatusBadge status={event.status} />}
          description={event.location}
        />
        {termId ? (
          <AccommodationTermTabs
            terms={event.terms}
            selectedTermId={termId}
            onSelectTerm={(next) =>
              void navigate({
                search: (previous) => ({ ...previous, term: next }),
                resetScroll: false,
              })
            }
          >
            <div className="mt-6">
              <TransportSection
                organizationId={organizationId}
                eventId={eventId}
                termId={termId}
                direction={direction}
                onSelectDirection={(next) =>
                  void navigate({
                    search: (previous) => ({ ...previous, direction: next }),
                    resetScroll: false,
                  })
                }
              />
            </div>
          </AccommodationTermTabs>
        ) : (
          <EmptyState
            icon={Bus}
            title="Akce zatím nemá žádné termíny"
            description="Cesty se odvozují od termínů akce."
            action={
              <Button
                asChild
                variant="outline"
              >
                <Link
                  to={ROUTES.eventSettings}
                  hash="terms-heading"
                  params={{ organizationId, eventId }}
                >
                  Přidat termín
                </Link>
              </Button>
            }
          />
        )}
      </div>
      {termId ? (
        <TransportPrintList
          organizationId={organizationId}
          eventId={eventId}
          termId={termId}
          direction={direction}
          eventName={event.name}
        />
      ) : null}
    </WorkspacePage>
  )
}

// A foreign and a missing event look the same (S2-03).
function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  const { data: organization } = useQuery(organizationQueryOptions(organizationId))
  return (
    <WorkspacePage>
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            organizationId={organizationId}
            organizationName={organization?.name}
          />
        }
        title="Doprava"
      />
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
