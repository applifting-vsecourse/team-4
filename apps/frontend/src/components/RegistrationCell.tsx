import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { TableCell } from "@/components/ui/table"
import { toRegistrationLink, type RegistrationLink } from "@/lib/registrationLink"
import { cn } from "@/lib/utils"

type RegistrationCellProps = {
  link: RegistrationLink
  /** Amounts are right-aligned. */
  isNumeric?: boolean
  /** Longer text such as term labels may wrap; values stay on one line. */
  canWrap?: boolean
  children: ReactNode
}

// A cell of a row that opens the registration's detail. Safari does not
// position content against a <tr>, so each cell carries its own overlay link;
// it stays out of the tab order and hidden from assistive technology, which
// reach the detail through `RegistrationNameCell`.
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
        {...toRegistrationLink(link)}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0"
      />
    </TableCell>
  )
}
