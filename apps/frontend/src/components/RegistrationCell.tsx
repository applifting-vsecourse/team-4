import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { TableCell } from "@/components/ui/table"
import { toRegistrationLink as toLink, type RegistrationLink } from "@/lib/registrationLink"
import { cn } from "@/lib/utils"

type RegistrationCellProps = {
  link: RegistrationLink
  /** Amounts are right-aligned. */
  isNumeric?: boolean
  /** Longer text such as term labels may wrap; values stay on one line. */
  canWrap?: boolean
  children: ReactNode
}

export function RegistrationCell({
  link,
  isNumeric = false,
  canWrap = false,
  children,
}: RegistrationCellProps) {
  return (
    <TableCell
      className={cn("relative", !canWrap && "whitespace-nowrap", isNumeric && "text-right")}
    >
      {children}
      <Link
        to={ROUTES.registration}
        {...toLink(link)}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0"
      />
    </TableCell>
  )
}
