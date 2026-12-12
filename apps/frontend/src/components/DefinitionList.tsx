import type { ReactNode } from "react"

import {
  DefinitionListLayoutContext,
  type DefinitionListLayout,
} from "@/hooks/useDefinitionListLayout"
import { cn } from "@/lib/utils"

type DefinitionListProps = {
  /**
   * `inline`: label left, value right (amounts, dates). `stacked`: label above a longer value.
   * `grid`: stacked pairs side by side in as many columns as the list's width allows, for
   * several short values of one record.
   */
  layout?: DefinitionListLayout
  children: ReactNode
  /** Layout only, e.g. a separator above the list. */
  className?: string
}

// Label and value pairs of a record, e.g. contact details or a payment overview.
export function DefinitionList({ layout = "inline", children, className }: DefinitionListProps) {
  if (layout === "grid") {
    return (
      <DefinitionListLayoutContext value={layout}>
        <div className="@container">
          <dl
            className={cn(
              "grid gap-x-8 gap-y-4 text-sm @lg:grid-cols-2 @4xl:grid-cols-3",
              className,
            )}
          >
            {children}
          </dl>
        </div>
      </DefinitionListLayoutContext>
    )
  }

  return (
    <DefinitionListLayoutContext value={layout}>
      <dl className={cn("text-sm", layout === "inline" ? "space-y-2" : "space-y-3", className)}>
        {children}
      </dl>
    </DefinitionListLayoutContext>
  )
}
