import { IconBuilding, IconChevronRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Card } from "@/components/ui/card"

export function OrganizationCard({ id, name }: { id: string; name: string }) {
  return (
    <Card
      padding="none"
      className="h-full"
    >
      <Link
        to={ROUTES.organization}
        params={{ organizationId: id }}
        className="flex flex-1 items-center gap-4 rounded-xl p-4 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <IconBuilding
            aria-hidden
            className="size-5"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">{name}</span>
          <span className="block text-sm text-muted-foreground">Otevřít seznam akcí</span>
        </span>
        <IconChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </Link>
    </Card>
  )
}
