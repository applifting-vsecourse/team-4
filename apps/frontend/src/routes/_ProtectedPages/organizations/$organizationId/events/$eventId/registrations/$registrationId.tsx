import { useEffect } from "react"
import { IconMail, IconPencil } from "@tabler/icons-react"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import {
  createFileRoute,
  Link,
  useLocation,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"
import { HTTPError } from "@/lib/api-client"

import { RegistrationDeterminationPanel } from "@/features/accommodation/components/RegistrationDeterminationPanel"
import { RegistrationEvaluationHistory } from "@/features/accommodation/components/RegistrationEvaluationHistory"
import { RegistrationRoomPlacements } from "@/features/accommodation/components/RegistrationRoomPlacements"
import { RegistrationTermDecisions } from "@/features/accommodation/components/RegistrationTermDecisions/RegistrationTermDecisions"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import {
  eventRegistrationKeys,
  eventRegistrationQueryOptions,
} from "@/features/registrations/api/eventRegistrationQueryOptions"
import { OrganizerAccommodationCard } from "@/features/registrations/components/OrganizerAccommodationCard/OrganizerAccommodationCard"
import { OrganizerRoommateWishes } from "@/features/registrations/components/OrganizerRoommateWishes/OrganizerRoommateWishes"
import { RecordPaymentDialog } from "@/features/registrations/components/RecordPaymentDialog/RecordPaymentDialog"
import { RegistrationChangeDecision } from "@/features/registrations/components/RegistrationChangeDecision/RegistrationChangeDecision"
import { RegistrationChangeHistory } from "@/features/registrations/components/RegistrationChangeHistory/RegistrationChangeHistory"
import {
  ORGANIZER_REGISTRATION_TABS,
  RegistrationDetail,
} from "@/features/registrations/components/RegistrationDetail/RegistrationDetail"
import { RegistrationEmails } from "@/features/registrations/components/RegistrationEmails/RegistrationEmails"
import { RegistrationNeedsSummary } from "@/features/registrations/components/RegistrationNeedsSummary/RegistrationNeedsSummary"
import { RegistrationRefunds } from "@/features/registrations/components/RegistrationRefunds/RegistrationRefunds"

// The organizer's view of one registration, not the participant's account.
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/registrations/$registrationId",
)({
  // Opened from Vyhodnocení: the way back returns to the same term and queue.
  validateSearch: z.object({
    tab: z.enum(ORGANIZER_REGISTRATION_TABS).optional().catch(undefined),
    fromTerm: z.string().uuid().optional().catch(undefined),
    fromQueue: z.string().max(100).optional().catch(undefined),
    // The term the terms point at.
    term: z.string().uuid().optional().catch(undefined),
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
      context.queryClient.ensureQueryData(
        eventRegistrationQueryOptions(params.organizationId, params.eventId, params.registrationId),
      ),
    ]),
  component: RegistrationPage,
  errorComponent: RegistrationErrorPage,
})

function RegistrationPage() {
  const { organizationId, eventId, registrationId } = Route.useParams()
  const { fromTerm, fromQueue, term, tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const registration = useSuspenseQuery(
    eventRegistrationQueryOptions(organizationId, eventId, registrationId),
  )
  const name = `${registration.data.firstName} ${registration.data.lastName}`
  const hash = useLocation({ select: (location) => location.hash })

  const activeTab = tab ?? (hash === "strava" ? "details" : hash === "platby" ? "payments" : "stay")

  // The router's own hash scroll may run before the sections below the loaded
  // data exist, so scroll again after the selected tab renders.
  useEffect(() => {
    if (!hash) return
    let firstFrame = 0
    let secondFrame = 0
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const target = document.getElementById(hash)
        if (!target || target.closest("[hidden]")) return
        target.scrollIntoView({
          block: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        })
      })
    })
    return () => {
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
    }
  }, [hash, activeTab])

  return (
    <WorkspacePage>
      <Seo title={`${name} – ${event.name}`} />
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            parent={
              <Link
                to={ROUTES.eventRegistrations}
                params={{ organizationId, eventId }}
                search={
                  fromTerm ? { view: "evaluation", evaluationTerm: fromTerm, queue: fromQueue } : {}
                }
              >
                Přihlášky
              </Link>
            }
            current={name}
          />
        }
        title={name}
        actions={
          <>
            <Button
              variant="outline"
              asChild
            >
              <a href={`mailto:${registration.data.email}`}>
                <IconMail aria-hidden />
                Napsat e-mail
              </a>
            </Button>
            {/* The one way to change the registration for the participant. */}
            <Button asChild>
              <Link
                to={ROUTES.registrationEdit}
                params={{ organizationId, eventId, registrationId }}
                search={{ tab: activeTab }}
              >
                <IconPencil aria-hidden />
                Upravit přihlášku
              </Link>
            </Button>
          </>
        }
      />
      <RegistrationDetail
        registration={registration.data}
        activeTab={activeTab}
        onTabChange={(nextTab) => {
          void navigate({
            search: (previous) => ({ ...previous, tab: nextTab }),
            hash: "",
            resetScroll: false,
          })
        }}
        notice={
          <RegistrationChangeDecision
            organizationId={organizationId}
            eventId={eventId}
            registrationId={registrationId}
            shouldShowHistory={false}
          />
        }
        paymentAction={
          <RecordPaymentDialog
            organizationId={organizationId}
            eventId={eventId}
            registrationId={registrationId}
          />
        }
        refunds={
          <RegistrationRefunds
            organizationId={organizationId}
            eventId={eventId}
            registration={registration.data}
          />
        }
        updatedAt={registration.dataUpdatedAt}
        isRefreshing={registration.isFetching}
        hasRefreshFailed={registration.isRefetchError}
        // Also reloads what hangs under the detail, e.g. the roommate wishes.
        onRefresh={() =>
          queryClient.invalidateQueries({
            queryKey: eventRegistrationKeys.detail(organizationId, eventId, registrationId),
          })
        }
        accommodation={
          <OrganizerAccommodationCard
            registration={registration.data}
            determination={
              <RegistrationDeterminationPanel
                organizationId={organizationId}
                eventId={eventId}
                registrationId={registrationId}
                person={name}
                // The accommodation notice follows the determination.
                invalidate={eventRegistrationKeys.detail(organizationId, eventId, registrationId)}
              />
            }
            wishes={
              <OrganizerRoommateWishes
                organizationId={organizationId}
                eventId={eventId}
                registrationId={registrationId}
              />
            }
            placements={
              <RegistrationRoomPlacements
                organizationId={organizationId}
                eventId={eventId}
                registrationId={registrationId}
                confirmedTerms={registration.data.terms.filter(
                  (candidate) => candidate.status === "confirmed",
                )}
              />
            }
          />
        }
        terms={
          <RegistrationTermDecisions
            organizationId={organizationId}
            eventId={eventId}
            registrationId={registrationId}
            person={name}
            terms={registration.data.terms}
            selectedTermId={registration.data.terms.find((t) => t.termId === term)?.termId}
            invalidate={eventRegistrationKeys.detail(organizationId, eventId, registrationId)}
          />
        }
        history={
          <>
            <RegistrationEvaluationHistory
              organizationId={organizationId}
              eventId={eventId}
              registrationId={registrationId}
              person={name}
            />
            <RegistrationChangeHistory
              organizationId={organizationId}
              eventId={eventId}
              registrationId={registrationId}
            />
          </>
        }
        emails={
          <RegistrationEmails
            organizationId={organizationId}
            eventId={eventId}
            registrationId={registrationId}
          />
        }
        needs={
          <RegistrationNeedsSummary
            values={registration.data.needs}
            layout="grid"
          />
        }
      />
    </WorkspacePage>
  )
}

// A registration of another event or organization looks like a missing one; any
// other failure can be retried and is never shown as data.
function RegistrationErrorPage({ error, reset }: ErrorComponentProps) {
  const { organizationId, eventId } = Route.useParams()
  const router = useRouter()
  const isGone = error instanceof HTTPError && [403, 404].includes(error.response.status)

  return (
    <WorkspacePage>
      <PageHeader
        breadcrumb={
          <EventBreadcrumb
            parent={
              <Link
                to={ROUTES.eventRegistrations}
                params={{ organizationId, eventId }}
              >
                Přihlášky
              </Link>
            }
            current="Přihláška"
          />
        }
        title="Přihláška"
      />
      {isGone ? (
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
      ) : (
        <LoadError
          variant="page"
          onRetry={() => {
            reset()
            void router.invalidate()
          }}
          action={
            <Button
              asChild
              variant="ghost"
            >
              <Link
                to={ROUTES.eventRegistrations}
                params={{ organizationId, eventId }}
              >
                Zpět na přihlášky
              </Link>
            </Button>
          }
        />
      )}
    </WorkspacePage>
  )
}
