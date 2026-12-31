import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WorkspacePage } from "@/components/WorkspacePage"

import { ACCOMMODATION_RULES_HEADING } from "@/features/accommodation/components/HardAttributeSection/HardAttributeSection"
import { TermEvaluationSection } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluationSection"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { EventSettingsButton } from "@/features/events/components/EventSettingsButton"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { EventFreeUsage } from "@/features/plans/components/EventFreeUsage"
import { pendingChangesQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import {
  registrationFilterSchema,
  type RegistrationFilter,
} from "@/features/registrations/api/eventRegistrationSchemas"
import { ChangeRequestsSection } from "@/features/registrations/components/ChangeRequestsSection/ChangeRequestsSection"
import { RegistrationsSection } from "@/features/registrations/components/RegistrationsSection/RegistrationsSection"

export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/registrations/",
)({
  validateSearch: registrationFilterSchema.extend({
    view: z.enum(["list", "approvals", "evaluation"]).optional().catch(undefined),
    // The evaluated term and queue tab; the first term otherwise.
    evaluationTerm: z.string().uuid().optional().catch(undefined),
    queue: z.string().max(100).optional().catch(undefined),
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: RegistrationsPage,
  errorComponent: Unavailable,
})

function RegistrationsPage() {
  const { organizationId, eventId } = Route.useParams()
  const { view = "list", evaluationTerm, queue, ...filter } = Route.useSearch()
  const navigate = Route.useNavigate()
  const pending = useQuery(pendingChangesQueryOptions(organizationId, eventId))
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))

  const termId =
    event.terms.find((term) => term.id === evaluationTerm)?.id ?? event.terms[0]?.id ?? ""
  // Switching a view, filter, term or queue stays on the page: the organizer
  // keeps the place they were working at instead of jumping to the top, and
  // Back/Forward return to the previous selection.
  const inPage = { resetScroll: false } as const
  const setFilter = (next: RegistrationFilter) =>
    void navigate({
      search: { ...next, view: view === "list" ? undefined : view },
      replace: next.q !== filter.q,
      ...inPage,
    })
  const setView = (next: string) =>
    void navigate({
      search: {
        ...filter,
        view: next === "approvals" || next === "evaluation" ? next : undefined,
      },
      ...inPage,
    })
  const setEvaluation = (selection: { termId: string; queue: string }) =>
    void navigate({
      search: {
        ...filter,
        view: "evaluation",
        evaluationTerm: selection.termId,
        queue: selection.queue === "all" ? undefined : selection.queue,
      },
      ...inPage,
    })

  return (
    <WorkspacePage>
      <Seo title={`Přihlášky – ${event.name}`} />
      <PageHeader
        title="Přihlášky"
        actions={
          <EventSettingsButton
            organizationId={organizationId}
            eventId={eventId}
            section={ACCOMMODATION_RULES_HEADING}
          />
        }
      />
      <Tabs
        variant="attached"
        value={view}
        onValueChange={setView}
      >
        <TabsList aria-label="Sekce přihlášek">
          <TabsTrigger value="list">Seznam přihlášek</TabsTrigger>
          <TabsTrigger value="approvals">
            Ke schválení
            {pending.data && pending.data.length > 0 ? (
              <Badge variant="secondary">{pending.data.length}</Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="evaluation">Vyhodnocení</TabsTrigger>
        </TabsList>
        <TabsContent value="list">
          <RegistrationsSection
            organizationId={organizationId}
            eventId={eventId}
            terms={event.terms}
            filter={filter}
            onFilterChange={setFilter}
          />
        </TabsContent>
        <TabsContent value="approvals">
          <ChangeRequestsSection
            organizationId={organizationId}
            eventId={eventId}
          />
        </TabsContent>
        <TabsContent value="evaluation">
          {view === "evaluation" ? (
            <div className="space-y-4">
              <EventFreeUsage
                organizationId={organizationId}
                eventId={eventId}
              />
              <TermEvaluationSection
                // Another term starts without the previous term's request state.
                key={termId}
                organizationId={organizationId}
                eventId={eventId}
                terms={event.terms}
                termId={termId}
                queue={queue ?? "all"}
                onSelect={setEvaluation}
                renderName={(person) => (
                  <Link
                    to={ROUTES.registration}
                    params={{ organizationId, eventId, registrationId: person.id }}
                    search={{ term: termId, fromTerm: termId, fromQueue: queue }}
                    className="text-foreground underline"
                  >
                    {person.name}
                  </Link>
                )}
              />
            </div>
          ) : null}
        </TabsContent>
      </Tabs>
    </WorkspacePage>
  )
}

// A foreign and a missing event look the same.
function Unavailable() {
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Přihlášky" />
      <RecordUnavailable
        action={
          <Button asChild>
            <Link
              to={ROUTES.organization}
              params={{ organizationId }}
            >
              Zpět na přehled akcí
            </Link>
          </Button>
        }
      />
    </WorkspacePage>
  )
}
