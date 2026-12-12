import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"

export function BackToCatalog() {
  return (
    <BackLink
      to={ROUTES.catalog}
      className="mb-4"
    >
      Zpět do katalogu akcí
    </BackLink>
  )
}
