import { useState } from "react"
import { IconPlus, IconReceipt } from "@tabler/icons-react"
import { toast } from "sonner"

import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog"
import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCalendarDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type Expense } from "@/features/economy/api/economySchemas"
import { ExpenseDialog } from "@/features/economy/components/ExpenseDialog"
import { ExpensesTable } from "@/features/economy/components/ExpensesTable"
import { useSaveExpense } from "@/features/economy/hooks/useSaveExpense"
import { describeExpenseError } from "@/features/economy/lib/expenseErrors"

type ExpensesSectionProps = {
  organizationId: string
  eventId: string
  expenses: Expense[]
  totalMinor: number
}

// Zaplacené výdaje of the event: add, change and remove, with the sum.
export function ExpensesSection({
  organizationId,
  eventId,
  expenses,
  totalMinor,
}: ExpensesSectionProps) {
  const [dialog, setDialog] = useState<{ expense?: Expense } | null>(null)
  const [removing, setRemoving] = useState<Expense | null>(null)
  const [removalError, setRemovalError] = useState<string | null>(null)
  const remove = useSaveExpense(organizationId, eventId)

  const confirmRemoval = async () => {
    if (!removing) return
    setRemovalError(null)
    try {
      await remove.mutateAsync({ kind: "delete", expenseId: removing.id })
      setRemoving(null)
      toast.success(`Výdaj „${removing.name}“ odstraněn`)
    } catch (error) {
      setRemovalError(describeExpenseError(error).message)
    }
  }

  const add = (
    <Button onClick={() => setDialog({})}>
      <IconPlus />
      Přidat výdaj
    </Button>
  )

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Zaplacené výdaje</CardTitle>
          {expenses.length > 0 ? add : null}
        </div>
      </CardHeader>
      <CardContent>
        {expenses.length === 0 ? (
          <EmptyState
            icon={IconReceipt}
            title="Zatím žádné zaplacené výdaje"
            description="Příjmy výše zůstávají započítané. Výdaje je sníží až po zadání."
            action={
              <Button onClick={() => setDialog({})}>
                <IconPlus />
                Přidat první výdaj
              </Button>
            }
          />
        ) : (
          <ExpensesTable
            expenses={expenses}
            totalMinor={totalMinor}
            onEdit={(expense) => setDialog({ expense })}
            onDelete={(expense) => {
              setRemovalError(null)
              setRemoving(expense)
            }}
          />
        )}
      </CardContent>
      {dialog ? (
        <ExpenseDialog
          organizationId={organizationId}
          eventId={eventId}
          expense={dialog.expense}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDeleteDialog
        isOpen={removing !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setRemoving(null)
        }}
        title={
          removing
            ? `Odstranit výdaj „${removing.name}“ (${formatCzk(removing.amountMinor)}, ${formatCalendarDate(removing.paidOn)})?`
            : "Odstranit výdaj?"
        }
        consequence="Výdaj zmizí ze seznamu a součty se přepočítají."
        errorMessage={removalError}
        isDeleting={remove.isPending}
        onConfirm={confirmRemoval}
      />
    </Card>
  )
}
