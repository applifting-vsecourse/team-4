import type { ReactNode } from "react"
import { IconArrowRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import type { ROUTES } from "@/app/routes"

type AudienceLinkProps = {
  to: typeof ROUTES.forOrganizers | typeof ROUTES.forParticipants
  children: ReactNode
}

/** A text link, set apart from the entry buttons; it takes the panel's text colour. */
export function AudienceLink({ to, children }: AudienceLinkProps) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 self-start rounded-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      {children}
      <IconArrowRight
        aria-hidden
        className="size-4"
      />
    </Link>
  )
}
