import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { type TermQueue } from "@/features/accommodation/lib/evaluationTypes"

export type TermQueuesProps = {
  queues: TermQueue[]
  /** Unconfirmed people without an effective value (reason R). */
  manualCount: number
  /** Show result counts only when the term has a result to display. */
  hasProposal: boolean
}

const count = (value: number | undefined) => value ?? "—"

// Správa akce → Přihlášky → Vyhodnocení → vybraný termín → Fronty (F16-1):
// totals per queue, no names; the people are in the order below. Design only.
export function TermQueues({ queues, manualCount, hasProposal }: TermQueuesProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fronta</TableHead>
          <TableHead className="text-right whitespace-normal">Čekají na rozhodnutí</TableHead>
          <TableHead className="text-right">Náhradníci</TableHead>
          {hasProposal ? (
            <>
              <TableHead className="text-right whitespace-normal">Navržení k přijetí</TableHead>
              <TableHead className="text-right">Neubytovatelní</TableHead>
            </>
          ) : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {queues.map((queue) => (
          <TableRow key={queue.id}>
            <TableCell>{queue.label}</TableCell>
            <TableCell className="text-right">
              <span className="font-mono tabular-nums">{queue.pending}</span>
            </TableCell>
            <TableCell className="text-right">
              <span className="font-mono tabular-nums">{queue.waitlisted}</span>
            </TableCell>
            {hasProposal ? (
              <>
                <TableCell className="text-right">
                  <span className="font-mono tabular-nums">{count(queue.suitable)}</span>
                </TableCell>
                <TableCell className="text-right">
                  <span className="font-mono tabular-nums">{count(queue.unsuitable)}</span>
                </TableCell>
              </>
            ) : null}
          </TableRow>
        ))}
        {manualCount > 0 ? (
          <TableRow>
            <TableCell>Ruční určení</TableCell>
            <TableCell
              className="text-right"
              colSpan={hasProposal ? 4 : 2}
            >
              <span className="font-mono tabular-nums">{manualCount}</span>
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  )
}
