// Brand → Směr G (S5-T03-1, POC): the top bar of the organizer screens. Design only.
// The brand, then the organization and the event as two switchers, like a path: each opens a menu
// of the other organizations or events the organizer manages. Below them the event navigation.
import {
  IconBed,
  IconCalendarEvent,
  IconClipboardList,
  IconCreditCard,
  IconLayoutDashboard,
  IconPlus,
  IconSelector,
  IconSettings,
  type Icon,
} from "@tabler/icons-react"

import { BrandMark } from "@/components/BrandMark"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { EVENT, EVENT_NAV, type NavKey } from "@/features/brand/data"

const NAV_ICONS: Record<NavKey, Icon> = {
  overview: IconLayoutDashboard,
  registrations: IconClipboardList,
  payments: IconCreditCard,
  rooms: IconBed,
  programme: IconCalendarEvent,
  settings: IconSettings,
}

const ORGANIZATIONS = [
  EVENT.organization,
  "Junák – středisko Javor Hlinsko",
  "TJ Sokol Horní Lhota",
]

const EVENTS = [
  { group: "Připravované", names: [EVENT.name, "Podzimní víkend na Modré Hoře 2027"] },
  { group: "Proběhlé", names: ["Letní tábor Modrá Hora 2026"] },
]

export type Switcher = "organization" | "event"

// The switchers are navigation, not a dialog: non-modal, so the page behind stays reachable and is
// not hidden from assistive technology while a menu is open.
function OrganizationSwitcher({ isOpen }: { isOpen: boolean }) {
  return (
    <DropdownMenu
      defaultOpen={isOpen}
      modal={false}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
        >
          <span className="sr-only">Organizace: </span>
          {EVENT.organization}
          <IconSelector aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-72"
      >
        <DropdownMenuLabel>Organizace</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={EVENT.organization}>
          {ORGANIZATIONS.map((name) => (
            <DropdownMenuRadioItem
              key={name}
              value={name}
            >
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EventSwitcher({ isOpen }: { isOpen: boolean }) {
  return (
    <DropdownMenu
      defaultOpen={isOpen}
      modal={false}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
        >
          <span className="sr-only">Akce: </span>
          <span className="font-semibold">{EVENT.name}</span>
          <IconSelector aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-80"
      >
        <DropdownMenuRadioGroup value={EVENT.name}>
          {EVENTS.map(({ group, names }) => (
            <div key={group}>
              <DropdownMenuLabel>{group}</DropdownMenuLabel>
              {names.map((name) => (
                <DropdownMenuRadioItem
                  key={name}
                  value={name}
                >
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </div>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <IconPlus aria-hidden />
          Nová akce
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function OrganizerTopBarG({ openSwitcher }: { openSwitcher?: Switcher }) {
  return (
    <header className="bg-sidebar text-sidebar-foreground">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
        <BrandMark mark="monogram" />
        <nav aria-label="Organizace a akce">
          <ol className="flex min-w-0 items-center gap-1">
            <li className="min-w-0">
              <OrganizationSwitcher isOpen={openSwitcher === "organization"} />
            </li>
            <li
              aria-hidden
              className="text-sidebar-foreground/60"
            >
              /
            </li>
            <li className="min-w-0">
              <EventSwitcher isOpen={openSwitcher === "event"} />
            </li>
          </ol>
        </nav>
      </div>
      <nav
        aria-label="Správa akce"
        className="px-6 pb-3"
      >
        <ul className="flex flex-wrap gap-1">
          {EVENT_NAV.map((item) => {
            const NavIcon = NAV_ICONS[item.key]
            return (
              <li key={item.key}>
                <a
                  href={item.href}
                  aria-current={item.isActive ? "page" : undefined}
                  className={
                    item.isActive
                      ? "flex items-center gap-2 rounded-full bg-sidebar-primary px-3 py-1.5 text-sm font-semibold text-sidebar-primary-foreground"
                      : "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm hover:bg-sidebar-accent"
                  }
                >
                  <NavIcon
                    aria-hidden
                    className="size-5 shrink-0"
                    stroke={1.75}
                  />
                  {item.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}
