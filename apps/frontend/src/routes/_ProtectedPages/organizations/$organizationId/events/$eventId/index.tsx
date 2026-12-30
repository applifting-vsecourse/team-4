import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { WorkspacePage } from "@/components/WorkspacePage"

import { evaluationModeQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { AccommodationOverviewCard } from "@/features/accommodation/components/AccommodationOverviewCard"
import { usePlacedRegistrations } from "@/features/accommodation/hooks/usePlacedRegistrations"
import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { EventLoadError } from "@/features/events/components/EventLoadError"
import { EventStatusBadges } from "@/features/events/components/EventStatusBadges"
import { EventTips, getEventTips } from "@/features/events/components/EventTips"
import { MissingTermNotice } from "@/features/events/components/MissingTermNotice"
import { OpeningReadiness } from "@/features/events/components/OpeningReadiness"
import { MealsOverviewCard } from "@/features/meals/components/MealsOverviewCard"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import { usePremiumAccess } from "@/features/plans/hooks/usePremiumAccess"
import { ProgrammeOverviewCard } from "@/features/programme/components/ProgrammeOverviewCard"
import { EventOverviewActions } from "@/features/registrations/components/EventOverviewActions/EventOverviewActions"
import {
  EventOverviewSummary,
  OVERVIEW_TABS,
  type OverviewTab,
} from "@/features/registrations/components/EventOverviewSummary/EventOverviewSummary"
import { EventToDo } from "@/features/registrations/components/EventToDo/EventToDo"
import { EventToDoTabLabel } from "@/features/registrations/components/EventToDoTabLabel/EventToDoTabLabel"

// The selected tab of the overview; an unknown value falls back to Souhrn.
const searchSchema = z.object({
  tab: z.enum(OVERVIEW_TABS).optional().catch(undefined),
})

// Management of one event: its details, terms, rooms and payments.
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/",
)({
  validateSearch: searchSchema,
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: EventPage,
  errorComponent: Unavailable,
})

function EventPage() {
  const { organizationId, eventId } = Route.useParams()
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  // Like the tabs of Platby: each switch is a history entry, so Back returns to the last tab.
  const selectTab = (tab: OverviewTab) => {
    void navigate({
      search: (previous) => ({ ...previous, tab }),
      resetScroll: false,
    })
  }
  const showTerms = () => {
    void navigate({
      to: ROUTES.eventSettings,
      params: { organizationId, eventId },
      hash: "terms-heading",
    })
  }
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const canUseAutomaticEvaluation =
    event.status === "open" && event.terms.some((term) => term.capacity > 0)
  const evaluationMode = useQuery({
    ...evaluationModeQueryOptions(organizationId, eventId),
    enabled: canUseAutomaticEvaluation,
  })

  const placed = usePlacedRegistrations(organizationId, eventId, event.terms)
  const meals = usePremiumAccess(organizationId, eventId, "meal_reports")
  const tips = getEventTips(event, canUseAutomaticEvaluation ? evaluationMode.data : undefined)
  const shouldShowToDo = event.status !== "draft"
  const toDo = shouldShowToDo ? (
    <EventToDo
      organizationId={organizationId}
      eventId={eventId}
    />
  ) : null
  const tipSection =
    tips.length > 0 ? (
      <EventTips
        organizationId={organizationId}
        event={event}
        tips={tips}
      />
    ) : null

  return (
    <WorkspacePage>
      <Seo title={event.name} />
      <PageHeader
        title={event.name}
        badgePlacement="trailing"
        badge={
          <EventStatusBadges
            status={event.status}
            isPublished={event.isPublished}
          />
        }
        description={event.location}
      />
      <div className="space-y-8">
        <MissingTermNotice event={event} />
        {event.status === "draft" ? (
          <OpeningReadiness
            organizationId={organizationId}
            event={event}
            onTermAdded={showTerms}
          />
        ) : null}
        {/* Without a term there is nothing to sum up or chart, so workflow sections remain. */}
        {event.terms.length > 0 ? (
          <EventOverviewSummary
            organizationId={organizationId}
            eventId={eventId}
            terms={event.terms}
            placed={placed}
            tab={search.tab ?? "summary"}
            onTabChange={selectTab}
            toDo={toDo}
            toDoLabel={
              shouldShowToDo ? (
                <EventToDoTabLabel
                  organizationId={organizationId}
                  eventId={eventId}
                />
              ) : undefined
            }
            tips={tipSection}
            accommodationCard={
              <AccommodationOverviewCard
                organizationId={organizationId}
                eventId={eventId}
                terms={event.terms}
              />
            }
            programmeCard={
              <ProgrammeOverviewCard
                organizationId={organizationId}
                eventId={eventId}
                terms={event.terms}
              />
            }
            mealsCard={
              <MealsOverviewCard
                organizationId={organizationId}
                eventId={eventId}
                terms={event.terms}
                access={meals.access}
              />
            }
          />
        ) : (
          <EventOverviewActions
            toDo={toDo}
            tips={tipSection}
          />
        )}
      </div>
    </WorkspacePage>
  )
}

function Unavailable({ error, reset }: ErrorComponentProps) {
  const { organizationId } = Route.useParams()
  const router = useRouter()
  const { user } = useSession()
  return (
    <EventLoadError
      error={error}
      onRetry={() => {
        reset()
        void router.invalidate()
      }}
      backAction={
        <BackToEventsButton
          organizationId={organizationId}
          userId={user?.id}
        />
      }
    />
  )
}
