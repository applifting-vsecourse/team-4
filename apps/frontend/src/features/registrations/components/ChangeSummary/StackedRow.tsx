import type { ReactNode } from "react"

import { TableRow } from "@/components/ui/table"

/**
 * A row of the comparison: a table row from the small breakpoint up; on a
 * narrow screen the first cell is a heading and each value is a labelled line
 * below it, so nothing scrolls sideways. The cells keep their own padding; the
 * negative margins in the wrappers line every line up at the same edge.
 */
export function StackedRow({ children }: { children: ReactNode }) {
  return <TableRow className="max-sm:grid">{children}</TableRow>
}
