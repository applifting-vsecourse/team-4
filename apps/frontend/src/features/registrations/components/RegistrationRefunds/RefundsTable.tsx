import { IconPencil, IconTrash } from "@tabler/icons-react"

import { Money } from "@/components/Money"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/date"

import { type RecordedRefund } from "@/features/registrations/api/registrationSchemas"

type RefundsTableProps = {
  /** By the day refunded, newest first. */
  refunds: RecordedRefund[]
  onEdit: (refund: RecordedRefund) => void
  onDelete: (refund: RecordedRefund) => void
}

// Provedené vratky of one registration; each can be corrected or removed.
export function RefundsTable({ refunds, onEdit, onDelete }: RefundsTableProps) {
  return (
    <Table containerLabel="Tabulka vratek">
      <TableHeader>
        <TableRow>
          <TableHead>Datum</TableHead>
          <TableHead className="text-right">Částka</TableHead>
          <TableHead>Poznámka</TableHead>
          <TableHead>
            <span className="sr-only">Akce</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {refunds.map((refund) => (
          <TableRow key={refund.id}>
            <TableCell>{formatCalendarDate(refund.refundedOn)}</TableCell>
            <TableCell className="text-right">
              <Money minor={refund.amountMinor} />
            </TableCell>
            <TableCell className="max-w-prose break-words whitespace-normal">
              <span className="text-muted-foreground">{refund.note ?? "—"}</span>
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(refund)}
                >
                  <IconPencil />
                  Upravit
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Odstranit vratku ${formatCalendarDate(refund.refundedOn)}`}
                  onClick={() => onDelete(refund)}
                >
                  <IconTrash />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
