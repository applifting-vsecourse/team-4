import { type ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { TableCell } from "@/components/ui/table"

export type EventLink = { organizationId: string; eventId: string }

// The whole row opens the event. Safari does not position content against a <tr>, so a
// single link stretched over the row would cover the whole table; every cell carries its
// own overlay instead. Only the event name is exposed to assistive technology.
export function EventCell({ link, children }: { link: EventLink; children: ReactNode }) {
  return (
    <TableCell className="relative">
      {children}
      <Link
        to={ROUTES.event}
        params={link}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0"
      />
    </TableCell>
  )
}
