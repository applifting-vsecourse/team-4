import { IconBus } from "@tabler/icons-react"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { PageHeader } from "@/components/PageHeader"
import { PremiumGate } from "@/components/PremiumGate"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"

import { AccommodationTermTabs } from "@/features/accommodation/components/AccommodationTermTabs"
import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import { usePremiumAccess } from "@/features/plans/hooks/usePremiumAccess"
import { tripDirectionSchema } from "@/features/transport/api/transportSchemas"
import { TransportPrintList } from "@/features/transport/components/TransportPrintList"
import { TransportSection } from "@/features/transport/components/TransportSection"

// One page with the term and direction in the URL.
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
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const { term, direction = "there" } = Route.useSearch()
  const navigate = Route.useNavigate()
  const termId = event.terms.find((t) => t.id === term)?.id ?? event.terms[0]?.id
  const { access, retry } = usePremiumAccess(organizationId, eventId, "transport_lists")

  return (
    <WorkspacePage>
      <div className="print:hidden">
        <Seo title={`Doprava – ${event.name}`} />
        <PageHeader title="Doprava" />
        {termId ? (
          <AccommodationTermTabs
            variant="attached"
            terms={event.terms}
            selectedTermId={termId}
            onSelectTerm={(next) =>
              void navigate({
                search: (previous) => ({ ...previous, term: next }),
                resetScroll: false,
              })
            }
          >
            <PremiumGate
              access={access}
              onRetry={retry}
              feature="transport_lists"
              section="transport"
            >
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
            </PremiumGate>
          </AccommodationTermTabs>
        ) : (
          <EmptyState
            icon={IconBus}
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
      {termId && access === "allowed" ? (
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

// A foreign and a missing event look the same.
function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Doprava" />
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
