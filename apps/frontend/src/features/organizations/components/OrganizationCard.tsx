import { IconChevronRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card } from "@/components/ui/card"

export function OrganizationCard({
  id,
  name,
  activitySummary,
}: {
  id: string
  name: string
  activitySummary?: string
}) {
  return (
    <Card
      padding="none"
      className="h-full"
    >
      <Link
        to={ROUTES.organization}
        params={{ organizationId: id }}
        className="flex flex-1 items-center gap-3 rounded-xl p-4 transition-colors duration-150 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
      >
        <Avatar
          aria-hidden="true"
          size="default"
          shape="rounded"
          className="size-9 shrink-0"
        >
          <AvatarFallback variant="organization">{organizationInitials(name)}</AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">{name}</span>
          {activitySummary ? (
            <span className="block text-sm text-muted-foreground">{activitySummary}</span>
          ) : null}
        </span>
        <IconChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </Link>
    </Card>
  )
}

function organizationInitials(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? []
  const initials =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
      : Array.from(words[0] ?? "")
          .slice(0, 2)
          .join("")

  return initials.toLocaleUpperCase("cs-CZ") || "?"
}
