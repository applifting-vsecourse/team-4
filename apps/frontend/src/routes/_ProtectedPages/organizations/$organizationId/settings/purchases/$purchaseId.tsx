import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"

import { EventBreadcrumb } from "@/features/events/components/EventBreadcrumb"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { purchaseQueryOptions } from "@/features/plans/api/planQueryOptions"
import { PlanLoadError } from "@/features/plans/components/PlanLoadError"
import { PurchasePayment } from "@/features/plans/components/PurchasePayment/PurchasePayment"
import { planReturnSearchSchema, returnSearch } from "@/features/plans/lib/planReturn"

// The test payment of one purchase of Tarif a platby. Its URL names the
// purchase, so a refresh or Back shows the stored result and never pays again.
export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/settings/purchases/$purchaseId",
)({
  validateSearch: planReturnSearchSchema,
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(
        purchaseQueryOptions(params.organizationId, params.purchaseId),
      ),
    ]),
  component: PurchasePage,
  errorComponent: Unavailable,
})

const TITLE = "Testovací platba"

function PlanBreadcrumb() {
  const { organizationId } = Route.useParams()
  const search = Route.useSearch()
  return (
    <EventBreadcrumb
      parent={
        <Link
          to={ROUTES.organizationSettings}
          params={{ organizationId }}
          search={returnSearch(search)}
        >
          Tarif a platby
        </Link>
      }
      current={TITLE}
    />
  )
}

function PurchasePage() {
  const { organizationId, purchaseId } = Route.useParams()
  const search = Route.useSearch()
  const { data: organization } = useSuspenseQuery(organizationQueryOptions(organizationId))

  return (
    <WorkspacePage width="form">
      <Seo title={`${TITLE} · ${organization.name}`} />
      <PageHeader
        breadcrumb={<PlanBreadcrumb />}
        title={TITLE}
      />
      <PurchasePayment
        organizationId={organizationId}
        organizationName={organization.name}
        purchaseId={purchaseId}
        from={returnSearch(search)}
      />
    </WorkspacePage>
  )
}

function Unavailable({ error, reset }: ErrorComponentProps) {
  const { organizationId } = Route.useParams()
  const search = Route.useSearch()
  const router = useRouter()
  return (
    <PlanLoadError
      title={TITLE}
      error={error}
      onRetry={() => {
        reset()
        void router.invalidate()
      }}
      backAction={
        <Button
          asChild
          variant="outline"
        >
          <Link
            to={ROUTES.organizationSettings}
            params={{ organizationId }}
            search={returnSearch(search)}
          >
            Zpět na Tarif a platby
          </Link>
        </Button>
      }
    />
  )
}
