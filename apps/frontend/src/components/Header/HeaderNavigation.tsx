import { ACCESS_LINKS, PRIMARY_LINKS } from "@/components/Header/headerLinks"
import { NavigationLink } from "@/components/Header/NavigationLink"

export function HeaderNavigation({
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
