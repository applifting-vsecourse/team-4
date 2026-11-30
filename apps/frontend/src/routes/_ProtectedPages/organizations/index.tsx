import { IconPlus } from "@tabler/icons-react"
import { createFileRoute, Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"

import { organizationsQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { NoOrganizations } from "@/features/organizations/components/NoOrganizations"
import { OrganizationCard } from "@/features/organizations/components/OrganizationCard"

export const Route = createFileRoute("/_ProtectedPages/organizations/")({
  loader: async ({ context }) => {
    const organizations = await context.queryClient.fetchQuery({
      ...organizationsQueryOptions(),
      staleTime: 0,
    })
    return organizations
  },
  component: OrganizationsPage,
})

function OrganizationsPage() {
  const organizations = Route.useLoaderData()
  return (
    <WorkspacePage>
      <Seo title="Organizace" />
      {organizations.length === 0 ? (
        <NoOrganizations />
      ) : (
        <>
          <PageHeader
            title="Vyberte organizaci"
            actions={
              <Button asChild>
                <Link to={ROUTES.newOrganization}>
                  <IconPlus aria-hidden="true" />
                  Založit organizaci
                </Link>
              </Button>
            }
          />
          <ul
            aria-label="Vaše organizace"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          >
            {organizations.map((organization) => (
              <li key={organization.id}>
                <OrganizationCard
                  id={organization.id}
                  name={organization.name}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </WorkspacePage>
  )
}
