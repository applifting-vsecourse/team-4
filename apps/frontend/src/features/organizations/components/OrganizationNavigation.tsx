import { IconBuilding, IconCalendarCog, IconChartBar } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OrganizerBarItem } from "@/components/OrganizerBarItem"
import { Badge } from "@/components/ui/badge"

/**
 * The organizer bar's navigation outside an event: the organization's events and its reports, or
 * the overview of organizations before one is picked.
 */
export function OrganizationNavigation({ organizationId }: { organizationId?: string }) {
  return (
    <nav aria-label="Navigace organizace a akce">
      <ul className="flex flex-wrap gap-0.5">
        {organizationId ? (
          <>
            <li>
              <OrganizerBarItem
                asChild
                isActive
              >
                <Link
                  to={ROUTES.organization}
                  params={{ organizationId }}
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
