import type { ReactNode } from "react"
import { IconMenu2 } from "@tabler/icons-react"
import { Link, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { HeaderLogo } from "@/components/Header/HeaderLogo"
import { ThemeSwitcher } from "@/components/Header/ThemeSwitcher"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

type HeaderProps = {
  /** Passed as a slot so the shared header does not import account features. */
  account?: ReactNode
  isAccountLoading?: boolean
  /** Published event details and forms belong to the catalog despite their separate URLs. */
  isCatalogActive?: boolean
}

const PRIMARY_LINKS = [
  { to: ROUTES.catalog, label: "Katalog akcí" },
  { to: ROUTES.forParticipants, label: "Pro účastníky" },
  { to: ROUTES.forOrganizers, label: "Pro organizátory" },
] as const

const ACCESS_LINKS = [
  { to: ROUTES.myRegistrations, label: "Moje přihlášky" },
  { to: ROUTES.organizations, label: "Správa akcí" },
] as const

type HeaderLink = (typeof PRIMARY_LINKS)[number] | (typeof ACCESS_LINKS)[number]

/** The same navigation on every public, participant and organizer sign-in page. */
export function Header({
  account,
  isAccountLoading = false,
  isCatalogActive = false,
}: HeaderProps) {
  return (
    <header
      data-slot="public-header"
      className="sticky top-0 z-40 border-b border-border bg-card text-card-foreground"
    >
      <div className="mx-auto flex w-full max-w-280 items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <HeaderLogo />
          <HeaderNavigation isCatalogActive={isCatalogActive} />
        </div>
        <div className="flex items-center gap-2">
          <HeaderNavigation isAccess />
          <div className="hidden lg:block">
            <ThemeSwitcher />
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center">
            {account ??
              (isAccountLoading ? (
                <span
                  role="status"
                  aria-label="Načítání účtu"
                />
              ) : null)}
          </div>
          <MobileMenu isCatalogActive={isCatalogActive} />
        </div>
      </div>
    </header>
  )
}

function HeaderNavigation({
  isAccess = false,
  isInMenu = false,
  isCatalogActive = false,
}: {
  isAccess?: boolean
  isInMenu?: boolean
  isCatalogActive?: boolean
}) {
  return (
    <nav
      aria-label={isAccess ? "Vstup do aplikace" : "Hlavní navigace"}
      className={isInMenu ? "flex flex-col gap-2 px-4" : "hidden items-center gap-2 lg:flex"}
    >
      {(isAccess ? ACCESS_LINKS : PRIMARY_LINKS).map((item) => (
        <NavigationLink
          key={item.to}
          item={item}
          isInMenu={isInMenu}
          isCatalogActive={isCatalogActive}
        />
      ))}
    </nav>
  )
}

function NavigationLink({
  item: { to, label },
  isInMenu,
  isCatalogActive,
}: {
  item: HeaderLink
  isInMenu: boolean
  isCatalogActive: boolean
}) {
  const matchRoute = useMatchRoute()
  const isActive =
    Boolean(matchRoute({ to, fuzzy: true, includeSearch: false })) ||
    (to === ROUTES.catalog && isCatalogActive) ||
    (to === ROUTES.organizations &&
      Boolean(matchRoute({ to: ROUTES.login }) || matchRoute({ to: ROUTES.signup })))
  const link = (
    <Link
      to={to}
      activeOptions={{ includeSearch: false }}
      aria-current={isActive ? "page" : undefined}
    >
      {label}
    </Link>
  )

  return (
    <Button
      asChild
      variant={
        isActive ? "secondary" : isInMenu || to === ROUTES.organizations ? "outline" : "ghost"
      }
      size={isInMenu ? "default" : "sm"}
    >
      {isInMenu ? <SheetClose asChild>{link}</SheetClose> : link}
    </Button>
  )
}

function MobileMenu({ isCatalogActive }: { isCatalogActive: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Otevřít menu"
          className="lg:hidden"
        >
          <IconMenu2 aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent
        lang="cs"
        aria-describedby={undefined}
      >
        <SheetHeader>
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <HeaderNavigation
          isInMenu
          isCatalogActive={isCatalogActive}
        />
        <HeaderNavigation
          isAccess
          isInMenu
        />
        <div className="flex items-center justify-between px-4">
          <span className="text-sm text-muted-foreground">Motiv</span>
          <ThemeSwitcher />
        </div>
      </SheetContent>
    </Sheet>
  )
}
