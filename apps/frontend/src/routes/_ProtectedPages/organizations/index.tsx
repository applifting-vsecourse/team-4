import { IconPlus } from "@tabler/icons-react"
import { useQueries } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PageHeader } from "@/components/PageHeader"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { WorkspacePage } from "@/components/WorkspacePage"
import { todayInPrague } from "@/lib/date"

import { eventsQueryOptions } from "@/features/events/api/eventQueryOptions"
import { type EventSummary } from "@/features/events/api/eventSchemas"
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
  const eventQueries = useQueries({
    queries: organizations.map(({ id }) => eventsQueryOptions(id)),
  })
  const today = todayInPrague()

  return (
    <WorkspacePage>
      <Seo title="Organizace" />
      {organizations.length === 0 ? (
        <NoOrganizations />
      ) : (
        <>
          <div className="mx-auto max-w-6xl space-y-6">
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
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
            >
              {organizations.map((organization, index) => {
                const events = eventQueries[index]?.data
                return (
                  <li key={organization.id}>
                    <OrganizationCard
                      id={organization.id}
                      name={organization.name}
                      activitySummary={
                        events ? summarizeOrganizationEvents(events, today) : undefined
                      }
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}
    </WorkspacePage>
  )
}

function summarizeOrganizationEvents(events: EventSummary[], today: string) {
  if (events.length === 0) return "Zatím žádné akce"

  let upcoming = 0
  let inProgress = 0
  let completed = 0

  for (const event of events) {
    if (!event.period) continue
    if (event.period.startDate > today) upcoming += 1
    else if (event.period.endDate < today) completed += 1
    else inProgress += 1
  }

  if (completed === events.length) return "Žádné nadcházející ani probíhající akce"

  const summary: string[] = []
  if (upcoming > 0) {
    const phrase = upcoming >= 5 ? "nadcházejících akcí" : "nadcházející akce"
    summary.push(`${upcoming} ${phrase}`)
  }
  if (inProgress > 0) summary.push(`${inProgress} ${inProgress === 1 ? "probíhá" : "probíhají"}`)

  return summary.join(" · ") || undefined
}
