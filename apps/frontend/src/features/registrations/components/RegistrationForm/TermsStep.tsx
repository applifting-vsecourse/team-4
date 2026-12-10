import { useFormContext } from "react-hook-form"

import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { FormField, FormItem, FormMessage } from "@/components/ui/form"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type SelectableTerm } from "@/features/registrations/api/registrationSchemas"
import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"
import { PaymentNote } from "@/features/registrations/components/RegistrationForm/PaymentNote"

// Free beds, occupancy and waitlisting are deliberately absent: the server decides each term
// when saving, and a full term can be selected like any other.
export function TermsStep({ terms }: { terms: SelectableTerm[] }) {
  const { control } = useFormContext<RegistrationFormValues>()
  return (
    <>
      <FormField
        control={control}
        name="termIds"
        render={({ field, fieldState }) => (
          <FormItem>
            <FieldSet>
              <FieldLegend className="sr-only">Termíny</FieldLegend>
              <div className="space-y-3">
                {terms.map((term) => {
                  const id = `registration-term-${term.id}`
                  return (
                    <div
                      key={term.id}
                      className="relative rounded-xl bg-muted px-4 py-3 has-data-[state=checked]:bg-accent"
                    >
                      <Field
                        orientation="horizontal"
                        data-invalid={fieldState.error ? true : undefined}
                      >
                        <Checkbox
                          id={id}
                          className="relative z-10"
                          aria-invalid={fieldState.error ? true : undefined}
                          checked={field.value.includes(term.id)}
                          onCheckedChange={(checked) =>
                            field.onChange(
                              checked === true
                                ? [...field.value, term.id]
                                : field.value.filter((termId) => termId !== term.id),
                            )
                          }
                        />
                        <FieldLabel
                          htmlFor={id}
                          className="min-w-0 flex-1 after:absolute after:inset-0"
                        >
                          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="min-w-0 break-words">
                              {term.label}
                              <span className="mt-1 block font-normal text-muted-foreground">
                                {formatCalendarRange(term.startDate, term.endDate)}
                              </span>
                            </span>
                            <span className="font-mono">{formatCzk(term.priceMinor)}</span>
                          </span>
                        </FieldLabel>
                      </Field>
                    </div>
                  )
                })}
              </div>
            </FieldSet>
            <FormMessage className="min-h-0" />
          </FormItem>
        )}
      />
      <PaymentNote />
    </>
  )
}
