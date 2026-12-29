import { IconToolsKitchen2 } from "@tabler/icons-react"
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
import { MealsPrintSummary } from "@/features/meals/components/MealsPrintSummary"
import { MealsSection } from "@/features/meals/components/MealsSection"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import { usePremiumAccess } from "@/features/plans/hooks/usePremiumAccess"

// One page with the term in the URL.
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/meals",
)({
  // The selected term; the first one otherwise.
  validateSearch: z.object({
    term: z.string().uuid().optional().catch(undefined),
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: MealsPage,
  errorComponent: Unavailable,
})

function MealsPage() {
  const { organizationId, eventId } = Route.useParams()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const { term } = Route.useSearch()
  const navigate = Route.useNavigate()
  const termId = event.terms.find((t) => t.id === term)?.id ?? event.terms[0]?.id
  const { access, retry } = usePremiumAccess(organizationId, eventId, "meal_reports")

  return (
    <WorkspacePage>
      <div className="print:hidden">
        <Seo title={`Stravování – ${event.name}`} />
        <PageHeader title="Stravování" />
        {termId ? (
          <div className="min-w-0">
            <AccommodationTermTabs
              variant="attached"
              terms={event.terms}
              selectedTermId={termId}
              contentClassName="w-full min-w-0"
              onSelectTerm={(next) => void navigate({ search: { term: next }, resetScroll: false })}
            >
              <PremiumGate
                access={access}
                onRetry={retry}
                feature="meal_reports"
                section="meals"
              >
                <MealsSection
                  organizationId={organizationId}
                  eventId={eventId}
                  termId={termId}
                  eventName={event.name}
                />
              </PremiumGate>
            </AccommodationTermTabs>
          </div>
        ) : (
          <EmptyState
            icon={IconToolsKitchen2}
            title="Akce zatím nemá žádné termíny"
            description="Počty strávníků se odvozují od termínů akce."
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
        <MealsPrintSummary
          organizationId={organizationId}
          eventId={eventId}
          termId={termId}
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
      <PageHeader title="Stravování" />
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
