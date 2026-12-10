import { cn } from "@/lib/utils"

import { ComparisonTable } from "@/features/registrations/components/ChangeSummary/ComparisonTable"
import { FirstCell } from "@/features/registrations/components/ChangeSummary/FirstCell"
import { type ChangedValue } from "@/features/registrations/components/ChangeSummary/lib/changeSummaryTypes"
import { SideCell } from "@/features/registrations/components/ChangeSummary/SideCell"
import { StackedRow } from "@/features/registrations/components/ChangeSummary/StackedRow"

type ChangedValuesTableProps = {
  values: ChangedValue[]
  headingLevel: 2 | 3 | 4
  /** Inside the history entry the table goes without its heading. */
  isCompact: boolean
}

export function ChangedValuesTable({ values, headingLevel, isCompact }: ChangedValuesTableProps) {
  return (
    <ComparisonTable
      headingLevel={headingLevel}
      heading={isCompact ? undefined : "Údaje"}
      firstColumn="Údaj"
    >
      {values.map((value) => (
        <StackedRow key={value.label}>
          <FirstCell>
            <span className="text-muted-foreground max-sm:font-medium max-sm:text-foreground">
              {value.label}
            </span>
          </FirstCell>
          <SideCell side="Původně">
            <span
              className={cn(
                "block wrap-break-word whitespace-pre-line max-sm:text-right",
                isCompact && "text-muted-foreground",
              )}
            >
              {value.original}
            </span>
          </SideCell>
          <SideCell side="Nově">
            <span
              className={cn(
                "block font-medium wrap-break-word whitespace-pre-line max-sm:text-right",
                isCompact && "text-foreground",
              )}
            >
              {value.proposed}
            </span>
          </SideCell>
        </StackedRow>
      ))}
    </ComparisonTable>
  )
}
