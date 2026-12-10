import { useState } from "react"
import { type Control } from "react-hook-form"

import { RequiredMark } from "@/components/RequiredMark"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { splitConditions } from "@/lib/conditions"

import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"

type ParticipationConditionsFieldProps = {
  control: Control<RegistrationFormValues>
  /** The event's participation terms, possibly with cancellation information. */
  conditions: string
}

// The read-confirmation of the event's participation terms. Showing the text is
// optional and independent of the checkbox; nothing is recorded beyond the
// submit being accepted.
export function ParticipationConditionsField({
  control,
  conditions,
}: ParticipationConditionsFieldProps) {
  const [isOpen, setIsOpen] = useState(false)
  const conditionLines = splitConditions(conditions)

  return (
    <section
      aria-labelledby="registration-conditions-heading"
      className="space-y-4 pt-6"
    >
      {/* A part of the form's last step, under its h2. */}
      <h3
        id="registration-conditions-heading"
        className="text-h4"
      >
        Podmínky účasti
      </h3>

      <Collapsible
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <FormField
          control={control}
          name="conditionsConfirmed"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-start gap-3">
                <FormControl>
                  <Checkbox
                    className="mt-1"
                    aria-required="true"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                </FormControl>
                <FormLabel className="min-w-0 flex-1 break-words">
                  <span>
                    Potvrzuji, že jsem si přečetl/a{" "}
                    <span className="whitespace-nowrap">
                      <CollapsibleTrigger asChild>
                        <Button
                          type="button"
                          variant="link"
                          size="inline"
                        >
                          podmínky účasti
                        </Button>
                      </CollapsibleTrigger>
                      .{"\u00a0"}
                      <RequiredMark />
                    </span>
                  </span>
                </FormLabel>
              </div>
              <FormMessage className="min-h-0" />
            </FormItem>
          )}
        />
        <CollapsibleContent>
          <ul className="mt-3 max-w-prose list-disc space-y-1 rounded-md bg-muted p-3 pl-8 text-sm">
            {conditionLines.map((condition, index) => (
              <li
                key={index}
                className="wrap-break-word"
              >
                {condition}
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
