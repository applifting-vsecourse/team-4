import type { ReactNode } from "react"

import { TableCell } from "@/components/ui/table"
import { cn } from "@/lib/utils"

type SideCellProps = {
  side: "Původně" | "Nově"
  className?: string
  children: ReactNode
}

/** One side ("Původně" or "Nově") of a row; the side's name shows only where the header is hidden. */
export function SideCell({ side, className, children }: SideCellProps) {
  return (
    <TableCell className={cn("max-sm:whitespace-normal", className)}>
      <div
        className={cn(
          "max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:gap-x-3 max-sm:gap-y-1 max-sm:py-1",
          side === "Původně" ? "max-sm:-mx-2" : "max-sm:-mr-4 max-sm:-ml-2",
        )}
      >
        <span className="text-muted-foreground sm:hidden">{side}</span>
        {children}
      </div>
    </TableCell>
  )
}
