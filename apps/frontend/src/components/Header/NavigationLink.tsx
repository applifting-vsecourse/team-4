import { Link, useLocation, useMatchRoute } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { type HeaderLink } from "@/components/Header/headerLinks"
import { Button } from "@/components/ui/button"
import { SheetClose } from "@/components/ui/sheet"

export function NavigationLink({
  item,
  isInMenu,
  isCatalogActive,
}: {
  item: HeaderLink
  isInMenu: boolean
  isCatalogActive: boolean
}) {
  const { to, label } = item
  const hash = "hash" in item ? item.hash : undefined
  const location = useLocation()
  const matchRoute = useMatchRoute()
  // A link to a section of the landing page is current only while that section is the target.
  const isActive = hash
    ? location.pathname === to && location.hash === hash
    : Boolean(matchRoute({ to, fuzzy: true, includeSearch: false })) ||
      (to === ROUTES.catalog && isCatalogActive) ||
      (to === ROUTES.organizations &&
        Boolean(matchRoute({ to: ROUTES.login }) || matchRoute({ to: ROUTES.signup })))
  const link = (
    <Link
      to={to}
      hash={hash}
      activeOptions={{ includeSearch: false, includeHash: Boolean(hash) }}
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
