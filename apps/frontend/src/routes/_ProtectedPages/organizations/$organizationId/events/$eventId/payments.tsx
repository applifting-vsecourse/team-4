import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Seo } from "@/components/Seo"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WorkspacePage } from "@/components/WorkspacePage"

import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import { BankTransactionsSection } from "@/features/payments/components/BankTransactionsSection"
import { eventRegistrationKeys } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { PaymentsOverviewSection } from "@/features/registrations/components/PaymentsOverviewSection"

const paymentTabs = ["overview", "unmatched"] as const
type PaymentTab = (typeof paymentTabs)[number]

// Správa akce → Platby: received payments and balances (S4-09), the import of
// bank statements (F23) and the queue of unpaired transactions (F24).
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/payments",
)({
  validateSearch: z.object({ tab: z.enum(paymentTabs).optional().catch(undefined) }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: PaymentsPage,
  errorComponent: Unavailable,
})

function PaymentsPage() {
  const { organizationId, eventId } = Route.useParams()
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const queryClient = useQueryClient()
  const selectedTab = tab ?? "overview"
  const selectTab = (value: string) => {
    if (!paymentTabs.includes(value as PaymentTab)) return
    void navigate({
      search: (previous) => ({ ...previous, tab: value as PaymentTab }),
      resetScroll: false,
    })
  }

  return (
    <WorkspacePage>
      <Seo title={`Platby – ${event.name}`} />
      <PageHeader title="Platby" />
      <Tabs
        variant="attached"
        value={selectedTab}
        onValueChange={selectTab}
        className="min-w-0"
      >
        <TabsList aria-label="Platby">
          <TabsTrigger value="overview">Salda a platby</TabsTrigger>
          <TabsTrigger value="unmatched">Nespárované transakce</TabsTrigger>
        </TabsList>
        <TabsContent
          value="overview"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <PaymentsOverviewSection
            organizationId={organizationId}
            eventId={eventId}
          />
        </TabsContent>
        <TabsContent
          value="unmatched"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <BankTransactionsSection
            organizationId={organizationId}
            eventId={eventId}
            // A paired transaction is a received payment of a registration: the
            // overview, the registration list and the detail show it (F24).
            onPaymentsChanged={() =>
              void queryClient.invalidateQueries({
                queryKey: eventRegistrationKeys.event(organizationId, eventId),
              })
            }
          />
        </TabsContent>
      </Tabs>
    </WorkspacePage>
  )
}

// A foreign and a missing event look the same (S2-03).
function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Platby" />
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
