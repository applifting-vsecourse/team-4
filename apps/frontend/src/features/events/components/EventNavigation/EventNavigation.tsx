import {
  IconBed,
  IconBus,
  IconCalendar,
  IconClipboardList,
  IconCoin,
  IconCreditCard,
  IconLayoutDashboard,
  IconSettings,
  IconToolsKitchen2,
} from "@tabler/icons-react"
import { Link, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { OrganizerBarItem } from "@/components/OrganizerBarItem"

const sections = [
  { label: "Přehled", icon: IconLayoutDashboard, to: ROUTES.event },
  { label: "Přihlášky", icon: IconClipboardList, to: ROUTES.eventRegistrations },
  { label: "Platby", icon: IconCreditCard, to: ROUTES.eventPayments },
  { label: "Ekonomika", icon: IconCoin, to: ROUTES.eventEconomy },
  { label: "Ubytování", icon: IconBed, to: ROUTES.eventRooms },
  { label: "Stravování", icon: IconToolsKitchen2, to: ROUTES.eventMeals },
  { label: "Doprava", icon: IconBus, to: ROUTES.eventTransport },
  { label: "Program", icon: IconCalendar, to: ROUTES.eventProgramme },
  { label: "Nastavení", icon: IconSettings, to: ROUTES.eventSettings },
] as const

type Props = { organizationId: string; eventId: string }

/** The sections of one event, the second row of the organizer bar. */
export function EventNavigation({ organizationId, eventId }: Props) {
  const matchRoute = useMatchRoute()
  const params = { organizationId, eventId }

  return (
    <nav aria-label="Navigace organizace a akce">
      {/* The bar insets the row by px-3, and the row's own -m-1 reaches 4px further. */}
      <HorizontalOverflowViewport className="-mr-2">
        <ul className="flex gap-0.5">
          {sections.map(({ label, icon: Icon, to }) => {
            // A section stays active on its sub-pages: Nastavení on editing the event,
            // Přihlášky on the detail of one registration.
            const isActive =
              Boolean(matchRoute({ to, params, fuzzy: to === ROUTES.eventRegistrations })) ||
              (to === ROUTES.eventSettings && Boolean(matchRoute({ to: ROUTES.editEvent, params })))
            return (
              <li key={label}>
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
                    <Icon aria-hidden />
                    {label}
                  </Link>
                </OrganizerBarItem>
              </li>
            )
          })}
        </ul>
      </HorizontalOverflowViewport>
    </nav>
  )
}
