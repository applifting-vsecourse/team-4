import { IconPencil, IconTrash } from "@tabler/icons-react"

import { Money } from "@/components/Money"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/date"

import { type Expense } from "@/features/economy/api/economySchemas"

type ExpensesTableProps = {
  expenses: Expense[]
  totalMinor: number
  onEdit: (expense: Expense) => void
  onDelete: (expense: Expense) => void
}

// Zaplacené výdaje, newest first, with their sum.
export function ExpensesTable({ expenses, totalMinor, onEdit, onDelete }: ExpensesTableProps) {
  return (
    <Table containerLabel="Tabulka zaplacených výdajů">
      <TableHeader>
        <TableRow>
          <TableHead>Datum</TableHead>
          <TableHead>Název</TableHead>
          <TableHead>Poznámka</TableHead>
          <TableHead className="text-right">Částka</TableHead>
          <TableHead>
            <span className="sr-only">Akce</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {expenses.map((expense) => (
          <TableRow key={expense.id}>
            <TableCell>{formatCalendarDate(expense.paidOn)}</TableCell>
            <TableCell className="whitespace-normal">
              <span className="font-medium">{expense.name}</span>
            </TableCell>
            <TableCell className="max-w-prose break-words whitespace-normal">
              <span className="text-muted-foreground">{expense.note ?? "—"}</span>
            </TableCell>
            <TableCell className="text-right">
              <Money minor={expense.amountMinor} />
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Upravit výdaj ${expense.name}`}
                  onClick={() => onEdit(expense)}
                >
                  <IconPencil />
                  Upravit
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Odstranit výdaj ${expense.name}`}
                  onClick={() => onDelete(expense)}
                >
                  <IconTrash />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={3}>Celkem zaplaceno</TableCell>
          <TableCell className="text-right">
            <Money
              minor={totalMinor}
              isEmphasised
            />
          </TableCell>
          <TableCell />
        </TableRow>
      </TableFooter>
    </Table>
  )
}
