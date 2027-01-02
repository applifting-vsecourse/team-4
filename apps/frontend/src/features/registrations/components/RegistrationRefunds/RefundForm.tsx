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
  FormDescription,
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

import { refundLimitHint, type RefundSaveError } from "@/features/registrations/lib/refundErrors"

const schema = z.object({
  amount: z.string().superRefine((value, context) => {
    const parsed = parsePaymentAmount(value)
    if (parsed.error) context.addIssue({ code: "custom", message: parsed.error })
  }),
  refundedOn: z
    .string()
    .min(1, "Zadejte datum vrácení.")
    .refine((value) => value <= todayInPrague(), "Datum vrácení nesmí být v budoucnosti."),
  note: z.string().max(500, "Poznámka může mít nejvýše 500 znaků."),
})

type RefundFormValues = z.infer<typeof schema>

type RefundFormProps = {
  /** Set when a recorded refund is corrected. */
  initial?: { amountMinor: number; refundedOn: string; note: string | null }
  /** What the payments still hold for this refund, shown beside the amount. */
  limitMinor: number
  isLoading: boolean
  failure: RefundSaveError | null
  onSubmit: (values: { amountMinor: number; refundedOn: string; note: string | null }) => void
}

// Amount in CZK, the day the money went back and an optional note. Nothing is
// sent while a value is invalid, and the typed values stay after a failed save.
export function RefundForm({ initial, limitMinor, isLoading, failure, onSubmit }: RefundFormProps) {
  const form = useForm<RefundFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: initial ? minorToInput(initial.amountMinor) : "",
      refundedOn: initial?.refundedOn ?? todayInPrague(),
      note: initial?.note ?? "",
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
        aria-label={initial ? "Upravit vratku" : "Zaznamenat vratku"}
        onSubmit={form.handleSubmit((values) => {
          const amount = parsePaymentAmount(values.amount)
          if (amount.minor === undefined) return
          onSubmit({
            amountMinor: amount.minor,
            refundedOn: values.refundedOn,
            note: values.note.trim() || null,
          })
        })}
        className="space-y-4"
      >
        {failure && !failure.field ? <FormError message={failure.message} /> : null}

        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Vrácená částka (Kč)</FormLabel>
              <FormControl>
                <Input
                  inputMode="decimal"
                  placeholder="např. 500"
                  autoComplete="off"
                  {...field}
                />
              </FormControl>
              <FormDescription>{refundLimitHint(limitMinor)}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="refundedOn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Datum vrácení</FormLabel>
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
          submitLabel="Uložit vratku"
          isPending={isLoading}
          isCancelDisabled={isLoading}
        />
      </form>
    </Form>
  )
}
