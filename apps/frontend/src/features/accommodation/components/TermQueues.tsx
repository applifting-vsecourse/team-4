import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/**
 * One queue of the term: the unconfirmed people of one determining value of
 * the hard attribute (the "room type" of spec v4 §1), or everyone without a
 * hard attribute. People needing a manual determination are in no queue.
 */
export type TermQueue = {
  id: string
  /** E.g. "Žena"; "Všichni" without a hard attribute. */
  label: string
  pending: number
  waitlisted: number
  /** Missing without a valid proposal. */
  suitable?: number
  unsuitable?: number
}

export type TermQueuesProps = {
  queues: TermQueue[]
  /** Unconfirmed people without an effective value (reason R). */
  manualCount: number
  /** Show result counts only when the term has a result to display. */
  hasProposal: boolean
}

const count = (value: number | undefined) => value ?? "—"

// Správa akce → Přihlášky → Vyhodnocení → vybraný termín → Fronty (F16-1):
// totals per queue, no names; the people are in the order below. Design
// only: every value is passed in.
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
