import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { TableCell } from "@/components/ui/table"
import { toRegistrationLink, type RegistrationLink } from "@/lib/registrationLink"

type RegistrationNameCellProps = {
  link: RegistrationLink
  firstName: string
  lastName: string
  /** A long name may wrap, so a narrow table keeps its other columns in view. */
  canWrap?: boolean
  children?: ReactNode
}

// The whole row opens the registration's detail, as in the registration list.
// Safari does not position content against a <tr>, so every cell carries its
// own overlay (`RegistrationCell`); only the participant's name is exposed to
// assistive technology.
export function RegistrationNameCell({
  link,
  firstName,
  lastName,
  canWrap = false,
  children,
}: RegistrationNameCellProps) {
  return (
    <TableCell className={canWrap ? "relative min-w-40 whitespace-normal" : "relative"}>
      <Link
        to={ROUTES.registration}
        {...toRegistrationLink(link)}
        aria-label={`Přihláška ${firstName} ${lastName}`}
        className="block font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {firstName} {lastName}
      </Link>
      {children}
    </TableCell>
  )
}
