import {
  IconBed,
  IconCalendar,
  IconClipboardList,
  IconCreditCard,
  IconLayoutDashboard,
  IconMail,
  IconSettings,
  IconToolsKitchen2,
} from "@tabler/icons-react"
import { Link, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { OrganizerBarItem } from "@/components/OrganizerBar"
import { Badge } from "@/components/ui/badge"

const sections = [
  { label: "Přehled", icon: IconLayoutDashboard, to: ROUTES.event },
  { label: "Přihlášky", icon: IconClipboardList, to: ROUTES.eventRegistrations },
  { label: "Platby", icon: IconCreditCard, to: ROUTES.eventPayments },
  { label: "Ubytování", icon: IconBed, to: ROUTES.eventRooms },
  { label: "Stravování", icon: IconToolsKitchen2, to: ROUTES.eventMeals },
  { label: "Program", icon: IconCalendar, to: ROUTES.eventProgramme },
  { label: "Komunikace", icon: IconMail },
  { label: "Nastavení", icon: IconSettings, to: ROUTES.eventSettings },
] as const

type Props = { organizationId: string; eventId: string }

/** The sections of one event, the second row of the organizer bar. */
export function EventNavigation({ organizationId, eventId }: Props) {
  const matchRoute = useMatchRoute()
  const params = { organizationId, eventId }

  return (
    <nav aria-label="Navigace organizace a akce">
      <HorizontalOverflowViewport>
        <ul className="flex gap-1">
          {sections.map((section) => {
            const to = "to" in section ? section.to : undefined
            // A section stays active on its sub-pages: Nastavení on editing the event,
            // Přihlášky on the detail of one registration.
            const isActive = to
              ? Boolean(matchRoute({ to, params, fuzzy: to === ROUTES.eventRegistrations })) ||
                (to === ROUTES.eventSettings &&
                  Boolean(matchRoute({ to: ROUTES.editEvent, params })))
              : false
            return (
              <li key={section.label}>
                {to ? (
                  <OrganizerBarItem
                    asChild
                    isActive={isActive}
                  >
                    {/* The router marks a link current by itself, by prefix; exact matching
                        leaves the sub-pages to `isActive`, so only one section is current. */}
                    <Link
                      to={to}
                      params={params}
                      activeOptions={{ exact: true, includeSearch: false }}
                    >
                      <section.icon aria-hidden />
                      {section.label}
                    </Link>
                  </OrganizerBarItem>
                ) : (
                  <OrganizerBarItem isDisabled>
                    <section.icon aria-hidden />
                    {section.label}
                    <Badge variant="secondary">Připravujeme</Badge>
                  </OrganizerBarItem>
                )}
              </li>
            )
          })}
        </ul>
      </HorizontalOverflowViewport>
    </nav>
  )
}
