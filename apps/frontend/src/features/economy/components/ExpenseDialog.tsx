import { useRef, useState } from "react"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useSubmissionKey } from "@/hooks/useSubmissionKey"
import { formatCzk } from "@/lib/money"

import { type Expense } from "@/features/economy/api/economySchemas"
import { ExpenseForm } from "@/features/economy/components/ExpenseForm"
import { useSaveExpense, type ExpenseFields } from "@/features/economy/hooks/useSaveExpense"
import { describeExpenseError, type ExpenseSaveError } from "@/features/economy/lib/expenseErrors"

type ExpenseDialogProps = {
  organizationId: string
  eventId: string
  /** The expense being changed; absent adds a new one. */
  expense?: Expense
  onClose: () => void
}

// Adds a paid expense or changes one. A failed save keeps the dialog and the
// typed values.
export function ExpenseDialog({ organizationId, eventId, expense, onClose }: ExpenseDialogProps) {
  const [failure, setFailure] = useState<ExpenseSaveError | null>(null)
  const save = useSaveExpense(organizationId, eventId)
  const submissionKey = useSubmissionKey()
  // Set synchronously: `isPending` only changes after a re-render, which a fast double click can outrun.
  const isSending = useRef(false)

  const handleSubmit = async (values: ExpenseFields) => {
    if (isSending.current) return
    isSending.current = true
    setFailure(null)
    try {
      await save.mutateAsync(
        expense
          ? { kind: "update", expenseId: expense.id, input: values }
          : { kind: "create", input: { ...values, submissionKey } },
      )
      onClose()
      toast.success(
        expense
          ? `Výdaj „${values.name}“ upraven`
          : `Výdaj „${values.name}“ ${formatCzk(values.amountMinor)} přidán`,
      )
    } catch (error) {
      setFailure(describeExpenseError(error))
    } finally {
      isSending.current = false
    }
  }

  return (
    <Dialog
      open
      // A save in progress is answered before the dialog can close.
      onOpenChange={(isOpen) => {
        if (!isOpen && !save.isPending) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{expense ? "Upravit výdaj" : "Přidat výdaj"}</DialogTitle>
          <DialogDescription className="sr-only">
            Název, částka v korunách a datum, kdy byl výdaj zaplacen.
          </DialogDescription>
        </DialogHeader>
        <ExpenseForm
          expense={expense}
          isLoading={save.isPending}
          failure={failure}
          onSubmit={(values) => void handleSubmit(values)}
        />
      </DialogContent>
    </Dialog>
  )
}
