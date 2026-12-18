import { ComparisonTable } from "@/features/registrations/components/ChangeSummary/ComparisonTable"
import { FirstCell } from "@/features/registrations/components/ChangeSummary/FirstCell"
import { SideCell } from "@/features/registrations/components/ChangeSummary/SideCell"
import { StackedRow } from "@/features/registrations/components/ChangeSummary/StackedRow"
import { TermStateBadge } from "@/features/registrations/components/ChangeSummary/TermStateBadge"
import { type AffectedTerm } from "@/features/registrations/lib/changeSummaryTypes"

type AffectedTermsTableProps = {
  terms: AffectedTerm[]
  headingLevel: 2 | 3 | 4
}

export function AffectedTermsTable({ terms, headingLevel }: AffectedTermsTableProps) {
  return (
    <ComparisonTable
      headingLevel={headingLevel}
      heading="Termíny"
      firstColumn="Termín"
    >
      {terms.map((term) => (
        <StackedRow key={term.id}>
          <FirstCell>
            <p className="font-medium">{term.label}</p>
            <p className="text-muted-foreground">
              {term.dates} · <span className="font-mono">{term.price}</span>
            </p>
          </FirstCell>
          <SideCell side="Původně">
            <TermStateBadge state={term.original} />
          </SideCell>
          <SideCell side="Nově">
            <TermStateBadge state={term.proposed} />
          </SideCell>
        </StackedRow>
      ))}
    </ComparisonTable>
  )
}
