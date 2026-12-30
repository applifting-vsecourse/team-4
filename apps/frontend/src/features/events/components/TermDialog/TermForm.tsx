import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type FieldErrors } from "react-hook-form"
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
import { calendarDays, MAX_TERM_DAYS } from "@/lib/date"
import { parseCzkToMinor } from "@/lib/money"

import { type TermInput } from "@/features/events/api/eventSchemas"

const schema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Vyplňte označení.")
      .max(100, "Označení může mít nejvýše 100 znaků."),
    startDate: z.string().min(1, "Vyberte datum začátku."),
    endDate: z.string().min(1, "Vyberte datum konce."),
    price: z.string(),
  })
  .superRefine((values, context) => {
    const price = parseCzkToMinor(values.price)
    if (price.error !== undefined) {
      context.addIssue({ code: "custom", path: ["price"], message: price.error })
    }
    // Both days belong to the term, so the same day is a valid one-day term.
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Konec nesmí být před začátkem.",
      })
    } else if (
      values.startDate &&
      values.endDate &&
      calendarDays(values.startDate, values.endDate) > MAX_TERM_DAYS
    ) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: `Termín může trvat nejvýše ${MAX_TERM_DAYS} dní.`,
      })
    }
  })

export type TermFormValues = z.infer<typeof schema>

export type TermFieldError = { field: "startDate" | "endDate"; message: string }

type TermFormProps = {
  initialValues: TermFormValues
  isLoading: boolean
  errorMessage?: string | null
  /** Server-side rejection (overlap, dates) shown at its field. */
  fieldError?: TermFieldError | null
  /** Days taken by the event's other terms, marked in the date pickers. */
  occupiedRanges?: { from: string; to: string }[]
  onSubmit: (input: TermInput) => void | Promise<void>
}

// Names every reason a day is marked, e.g. "Červeně: obsazené jiným termínem, před začátkem termínu".
const legend = (reasons: (string | null)[]) => `Červeně: ${reasons.filter(Boolean).join(", ")}`

// Adding and editing a term share this form. It has no capacity input: capacity
// comes from rooms and beds.
export function TermForm({
  initialValues,
  isLoading,
  errorMessage,
  fieldError,
  occupiedRanges,
  onSubmit,
}: TermFormProps) {
  // The dialog keeps the refusal in state, so the object only changes with a new
  // refusal; each new one is shown and focused at its field.
  const refused = useMemo<FieldErrors<TermFormValues> | undefined>(
    () =>
      fieldError
        ? { [fieldError.field]: { type: "server", message: fieldError.message } }
        : undefined,
    [fieldError],
  )
  const form = useForm<TermFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
    errors: refused,
  })
  const [startDate, endDate] = form.watch(["startDate", "endDate"])
  const hasOccupied = (occupiedRanges?.length ?? 0) > 0
  const taken = hasOccupied ? "obsazené jiným termínem" : null

  const submit = (values: TermFormValues) =>
    onSubmit({
      label: values.label,
      startDate: values.startDate,
      endDate: values.endDate,
      // Validated by the schema above.
      priceMinor: parseCzkToMinor(values.price).minor ?? 0,
    })

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(submit)}
        className="space-y-4"
      >
        {errorMessage ? <FormError message={errorMessage} /> : null}

        <FormField
          control={form.control}
          name="label"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Označení</FormLabel>
              <FormControl>
                <Input
                  placeholder="např. 2. turnus"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Začátek</FormLabel>
                <FormControl>
                  <DatePicker
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={field.disabled}
                    ref={field.ref}
                    markedRanges={occupiedRanges}
                    markedAfter={endDate || undefined}
                    markedLegend={legend([taken, endDate ? "po konci termínu" : null])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Konec</FormLabel>
                <FormControl>
                  <DatePicker
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={field.disabled}
                    ref={field.ref}
                    markedRanges={occupiedRanges}
                    markedBefore={startDate || undefined}
                    markedLegend={legend([taken, startDate ? "před začátkem termínu" : null])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="price"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cena (Kč)</FormLabel>
              <FormControl>
                <Input
                  inputMode="decimal"
                  placeholder="0"
                  {...field}
                />
              </FormControl>
              <FormDescription>Může být i 0 Kč.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogActions
          submitLabel="Uložit termín"
          isPending={isLoading}
          isDisabled={!form.formState.isDirty}
        />
      </form>
    </Form>
  )
}
