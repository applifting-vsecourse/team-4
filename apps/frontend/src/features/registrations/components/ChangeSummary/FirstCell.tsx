import type { ReactNode } from "react"

import { TableCell } from "@/components/ui/table"

/** The first cell of a stacked row: the term, the field or the amount's name. */
export function FirstCell({ children }: { children: ReactNode }) {
  return (
    <TableCell className="max-sm:whitespace-normal">
      <div className="max-sm:-ml-4">{children}</div>
    </TableCell>
  )
}
