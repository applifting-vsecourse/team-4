import { Money } from "@/components/Money"
import { SortableTableHead } from "@/components/SortableTableHead"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/date"
import { type SortDirection } from "@/lib/sort"

import type { BankTransaction } from "@/features/payments/api/paymentSchemas"
import { PairTransactionDialog } from "@/features/payments/components/PairTransactionDialog"

type BankTransactionsTableProps = {
  organizationId: string
  eventId: string
  transactions: BankTransaction[]
  sort: BankTransactionSort
  direction: SortDirection
  onSortChange: (sort: BankTransactionSort, direction: SortDirection) => void
  /** After a transaction was paired by hand. */
  onPaired?: () => void
}

export type BankTransactionSort =
  "bookedOn" | "variableSymbol" | "counterparty" | "message" | "amount"

const COLUMNS: { key: BankTransactionSort; label: string; isNumeric?: boolean }[] = [
  { key: "bookedOn", label: "Datum" },
  { key: "variableSymbol", label: "Variabilní symbol" },
  { key: "counterparty", label: "Odesílatel" },
  { key: "message", label: "Zpráva" },
  { key: "amount", label: "Částka", isNumeric: true },
]

function compare(a: BankTransaction, b: BankTransaction, sort: BankTransactionSort) {
  switch (sort) {
    case "bookedOn":
      return a.bookedOn.localeCompare(b.bookedOn)
    case "variableSymbol":
      return (a.variableSymbol ?? "").localeCompare(b.variableSymbol ?? "", "cs")
    case "counterparty":
      return (a.counterpartyName ?? a.counterpartyAccount ?? "").localeCompare(
        b.counterpartyName ?? b.counterpartyAccount ?? "",
        "cs",
      )
    case "message":
      return (a.message ?? "").localeCompare(b.message ?? "", "cs")
    case "amount":
      return a.amountMinor - b.amountMinor
  }
}

// The event's unpaired transactions as the statement lists them, newest first;
// each can be paired with a registration by hand.
export function BankTransactionsTable({
  organizationId,
  eventId,
  transactions,
  sort,
  direction,
  onSortChange,
  onPaired,
}: BankTransactionsTableProps) {
  const sign = direction === "asc" ? 1 : -1
  const sorted = [...transactions].sort((a, b) => sign * compare(a, b, sort))
  return (
    <Table containerLabel="Tabulka nespárovaných transakcí">
      <TableHeader>
        <TableRow>
          {COLUMNS.map(({ key, label, isNumeric }) => (
            <SortableTableHead
              key={key}
              label={label}
              isNumeric={isNumeric}
              direction={sort === key ? direction : null}
              onSort={() =>
                onSortChange(key, sort === key ? (direction === "asc" ? "desc" : "asc") : "asc")
              }
            />
          ))}
          <TableHead>
            <span className="sr-only">Akce</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((transaction) => (
          <TableRow key={transaction.id}>
            <TableCell>{formatCalendarDate(transaction.bookedOn)}</TableCell>
            <TableCell>
              <span className="font-mono tabular-nums">{transaction.variableSymbol ?? "—"}</span>
            </TableCell>
            <TableCell>
              {transaction.counterpartyName || transaction.counterpartyAccount ? (
                <>
                  {transaction.counterpartyName ? (
                    <p className="font-medium">{transaction.counterpartyName}</p>
                  ) : null}
                  {transaction.counterpartyAccount ? (
                    <p className="font-mono text-xs text-muted-foreground">
                      {transaction.counterpartyAccount}
                    </p>
                  ) : null}
                </>
              ) : (
                "—"
              )}
            </TableCell>
            <TableCell className="whitespace-normal">{transaction.message ?? "—"}</TableCell>
            <TableCell className="text-right">
              <Money minor={transaction.amountMinor} />
            </TableCell>
            <TableCell className="text-right">
              <PairTransactionDialog
                organizationId={organizationId}
                eventId={eventId}
                transaction={transaction}
                onPaired={onPaired}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
