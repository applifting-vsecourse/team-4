import type { ReactNode } from "react"

import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type ComparisonTableProps = {
  heading?: string
  headingLevel: 2 | 3 | 4
  firstColumn: string
  /** The compared columns hold amounts: header and values align to the right. */
  isNumeric?: boolean
  children: ReactNode
}

export function ComparisonTable({
  heading,
  headingLevel,
  firstColumn,
  isNumeric,
  children,
}: ComparisonTableProps) {
  const Heading = headingLevel === 2 ? "h2" : headingLevel === 3 ? "h3" : "h4"
  return (
    <section className="space-y-2">
      {heading ? <Heading className="text-sm font-medium">{heading}</Heading> : null}
      <Table>
        {/* Narrow screens label each value in its row instead (StackedRow). */}
        <TableHeader className="max-sm:hidden">
          <TableRow>
            <TableHead>{firstColumn}</TableHead>
            <TableHead className={isNumeric ? "text-right" : undefined}>Původně</TableHead>
            <TableHead className={isNumeric ? "text-right" : undefined}>Nově</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </section>
  )
}
