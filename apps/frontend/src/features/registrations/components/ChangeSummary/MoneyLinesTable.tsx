import { ComparisonTable } from "@/features/registrations/components/ChangeSummary/ComparisonTable"
import { FirstCell } from "@/features/registrations/components/ChangeSummary/FirstCell"
import { type MoneyLine } from "@/features/registrations/components/ChangeSummary/lib/changeSummaryTypes"
import { SideCell } from "@/features/registrations/components/ChangeSummary/SideCell"
import { StackedRow } from "@/features/registrations/components/ChangeSummary/StackedRow"

type MoneyLinesTableProps = {
  money: MoneyLine[]
  headingLevel: 2 | 3 | 4
}

export function MoneyLinesTable({ money, headingLevel }: MoneyLinesTableProps) {
  return (
    <ComparisonTable
      headingLevel={headingLevel}
      heading="Cena a saldo"
      firstColumn="Položka"
      isNumeric
    >
      {money.map((line) => (
        <StackedRow key={line.label}>
          <FirstCell>
            <span className="text-muted-foreground max-sm:font-medium max-sm:text-foreground">
              {line.label}
            </span>
          </FirstCell>
          <SideCell
            side="Původně"
            className="text-right"
          >
            <span className="font-mono">{line.original}</span>
          </SideCell>
          <SideCell
            side="Nově"
            className="text-right"
          >
            <span className="font-mono font-medium">{line.proposed}</span>
          </SideCell>
        </StackedRow>
      ))}
    </ComparisonTable>
  )
}
