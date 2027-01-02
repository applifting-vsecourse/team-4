import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { todayInPrague } from "@/lib/date"
import { minorToInput } from "@/lib/money"
import { parsePaymentAmount } from "@/lib/paymentInput"

import { type Expense } from "@/features/economy/api/economySchemas"
import { type ExpenseFields } from "@/features/economy/hooks/useSaveExpense"
import { type ExpenseSaveError } from "@/features/economy/lib/expenseErrors"

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Zadejte název výdaje.")
    .max(200, "Název může mít nejvýše 200 znaků."),
  amount: z.string().superRefine((value, context) => {
    const parsed = parsePaymentAmount(value)
    if (parsed.error) context.addIssue({ code: "custom", message: parsed.error })
  }),
  paidOn: z
    .string()
    .min(1, "Zadejte datum zaplacení.")
    .refine((value) => value <= todayInPrague(), "Datum zaplacení nesmí být v budoucnosti."),
  note: z.string().max(500, "Poznámka může mít nejvýše 500 znaků."),
})

type ExpenseFormValues = z.infer<typeof schema>

type ExpenseFormProps = {
  /** Set when a recorded expense is changed. */
  expense?: Expense
  isLoading: boolean
  failure: ExpenseSaveError | null
  onSubmit: (values: ExpenseFields) => void
}

// Name, amount in CZK, the day it was paid and an optional note. Nothing is
// sent while a value is invalid, and the typed values stay after a failed save.
export function ExpenseForm({ expense, isLoading, failure, onSubmit }: ExpenseFormProps) {
  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: expense?.name ?? "",
      amount: expense ? minorToInput(expense.amountMinor) : "",
      paidOn: expense?.paidOn ?? todayInPrague(),
      note: expense?.note ?? "",
    },
  })
  const { setError } = form
  const fieldFailure = failure?.field ? failure : null

  useEffect(() => {
    if (fieldFailure?.field) {
      setError(fieldFailure.field, { type: "server", message: fieldFailure.message })
    }
  }, [fieldFailure, setError])

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label={expense ? "Upravit výdaj" : "Přidat výdaj"}
        onSubmit={form.handleSubmit((values) => {
          const amount = parsePaymentAmount(values.amount)
          if (amount.minor === undefined) return
          onSubmit({
            name: values.name.trim(),
            amountMinor: amount.minor,
            paidOn: values.paidOn,
            note: values.note.trim() || null,
          })
        })}
        className="space-y-4"
      >
        {failure && !failure.field ? <FormError message={failure.message} /> : null}

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Název</FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  placeholder="např. Pronájem chaty"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Částka (Kč)</FormLabel>
              <FormControl>
                <Input
                  inputMode="decimal"
                  placeholder="např. 2 000"
                  autoComplete="off"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="paidOn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Datum zaplacení</FormLabel>
              <FormControl>
                <DatePicker
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={field.disabled}
                  ref={field.ref}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Poznámka (nepovinná)</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogActions
          submitLabel="Uložit výdaj"
          isPending={isLoading}
          isCancelDisabled={isLoading}
        />
      </form>
    </Form>
  )
}
