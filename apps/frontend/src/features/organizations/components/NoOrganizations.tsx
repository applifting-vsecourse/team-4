import { IconBuilding } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"

export function NoOrganizations() {
  return (
    <EmptyState
      icon={IconBuilding}
      title="Zatím nemáte organizaci"
      description="Akce a přihlášky spravujete v rámci organizace. Založte první."
      action={
        <Button asChild>
          <Link to={ROUTES.newOrganization}>Založit organizaci</Link>
        </Button>
      }
    />
  )
}
