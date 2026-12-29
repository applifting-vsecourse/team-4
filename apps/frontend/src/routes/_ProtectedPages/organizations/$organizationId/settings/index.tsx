import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router"

import { BackLink } from "@/components/BackLink"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WorkspacePage } from "@/components/WorkspacePage"

import { useSession } from "@/features/auth/hooks/useSession"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import {
  organizationPlanQueryOptions,
  purchaseOptionsQueryOptions,
} from "@/features/plans/api/planQueryOptions"
import { PlanLoadError } from "@/features/plans/components/PlanLoadError"
import { PlanSettings } from "@/features/plans/components/PlanSettings/PlanSettings"
import { planReturnSearchSchema, returnTarget } from "@/features/plans/lib/planReturn"

// Nastavení organizace. Its one section so far is Tarif a platby, also in Free.
// A locked Premium feature of an event links here with `eventId` and `section`,
// which the page and the payment keep for the way back.
export const Route = createFileRoute("/_ProtectedPages/organizations/$organizationId/settings/")({
  validateSearch: planReturnSearchSchema,
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(organizationPlanQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(purchaseOptionsQueryOptions(params.organizationId)),
    ]),
  component: OrganizationSettingsPage,
  errorComponent: Unavailable,
})

function OrganizationSettingsPage() {
  const { organizationId } = Route.useParams()
  const { eventId, section } = Route.useSearch()
  const { data: organization } = useSuspenseQuery(organizationQueryOptions(organizationId))
  const from = { eventId, section }
  const target = returnTarget(organizationId, from)

  return (
    <WorkspacePage width="form">
      <Seo title={`Nastavení organizace · ${organization.name}`} />
      {target ? (
        <BackLink
          to={target.to}
          params={target.params}
          hash={target.hash}
          className="mb-2"
        >
          {target.label}
        </BackLink>
      ) : null}
      <PageHeader title="Nastavení organizace" />
      <Tabs
        variant="attached"
        value="plan"
        className="min-w-0"
      >
        <TabsList aria-label="Kategorie nastavení">
          <TabsTrigger value="plan">Tarif a platby</TabsTrigger>
        </TabsList>
        <TabsContent value="plan">
          <PlanSettings
            organizationId={organizationId}
            organizationName={organization.name}
            from={from}
          />
        </TabsContent>
      </Tabs>
    </WorkspacePage>
  )
}

function Unavailable({ error, reset }: ErrorComponentProps) {
  const { organizationId } = Route.useParams()
  const router = useRouter()
  const { user } = useSession()
  return (
    <PlanLoadError
      title="Nastavení organizace"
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
