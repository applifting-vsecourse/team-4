import { IconBuilding, IconCalendarCog, IconChartBar, IconSettings } from "@tabler/icons-react"
import { Link, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OrganizerBarItem } from "@/components/OrganizerBarItem"
import { Badge } from "@/components/ui/badge"

/**
 * The organizer bar's navigation outside an event: the organization's events, its reports and
 * its settings, or the overview of organizations before one is picked.
 */
export function OrganizationNavigation({ organizationId }: { organizationId?: string }) {
  const matchRoute = useMatchRoute()
  // The settings stay current on their sub-pages, such as a test payment.
  const isInSettings = Boolean(
    organizationId &&
    matchRoute({ to: ROUTES.organizationSettings, params: { organizationId }, fuzzy: true }),
  )

  return (
    <nav aria-label="Navigace organizace a akce">
      <ul className="flex flex-wrap gap-0.5">
        {organizationId ? (
          <>
            <li>
              <OrganizerBarItem
                asChild
                isActive={!isInSettings}
              >
                <Link
                  to={ROUTES.organization}
                  params={{ organizationId }}
                  activeOptions={{ exact: true, includeSearch: false }}
                >
                  <IconCalendarCog aria-hidden />
                  Akce a turnusy
                </Link>
              </OrganizerBarItem>
            </li>
            <li>
              <OrganizerBarItem isDisabled>
                <IconChartBar aria-hidden />
                Reporty
                <Badge variant="secondary">Připravujeme</Badge>
              </OrganizerBarItem>
            </li>
            <li>
              <OrganizerBarItem
                asChild
                isActive={isInSettings}
              >
                <Link
                  to={ROUTES.organizationSettings}
                  params={{ organizationId }}
                  activeOptions={{ exact: true, includeSearch: false }}
                >
                  <IconSettings aria-hidden />
                  Nastavení
                </Link>
              </OrganizerBarItem>
            </li>
          </>
        ) : (
          <li>
            <OrganizerBarItem
              asChild
              isActive
            >
              <Link to={ROUTES.organizations}>
                <IconBuilding aria-hidden />
                Přehled organizací
              </Link>
            </OrganizerBarItem>
          </li>
        )}
      </ul>
    </nav>
  )
}
