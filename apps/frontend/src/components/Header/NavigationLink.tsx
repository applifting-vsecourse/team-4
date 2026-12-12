import { Link, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { type HeaderLink } from "@/components/Header/headerLinks"
import { Button } from "@/components/ui/button"
import { SheetClose } from "@/components/ui/sheet"

export function NavigationLink({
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
      variant="navigation"
      size={isInMenu ? "default" : "sm"}
    >
      {isInMenu ? <SheetClose asChild>{link}</SheetClose> : link}
    </Button>
  )
}
