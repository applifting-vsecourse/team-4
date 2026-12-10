import { useFormContext, useWatch } from "react-hook-form"

import { PhoneField } from "@/components/PhoneField"
import { RequiredMark } from "@/components/RequiredMark"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { GenderField } from "@/features/registrations/components/GenderField"
import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"

/** The participant's name and contact, and the gender where rooms are split by it. */
export function ContactStep({ isGenderRequired }: { isGenderRequired: boolean }) {
  const { control, setValue } = useFormContext<RegistrationFormValues>()
  const genderOther = useWatch({ control, name: "genderOther" })
  return (
    <>
      <FieldSet>
        <FieldLegend className="sr-only">Kontaktní údaje</FieldLegend>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            control={control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  <span>Jméno</span>
                  <RequiredMark spacing="compact" />
                </FormLabel>
                <FormControl>
                  <Input
                    autoComplete="given-name"
                    aria-required
                    placeholder="Zadejte své jméno"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="min-h-0" />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  <span>Příjmení</span>
                  <RequiredMark spacing="compact" />
                </FormLabel>
                <FormControl>
                  <Input
                    autoComplete="family-name"
                    aria-required
                    placeholder="Zadejte své příjmení"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="min-h-0" />
              </FormItem>
            )}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            control={control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  <span>E-mail</span>
                  <RequiredMark spacing="compact" />
                </FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    aria-required
                    autoComplete="email"
                    placeholder="jmeno@example.cz"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="min-h-0" />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  <span>Telefon</span>
                  <RequiredMark spacing="compact" />
                </FormLabel>
                <FormControl>
                  <PhoneField {...field} />
                </FormControl>
                <FormMessage className="min-h-0" />
              </FormItem>
            )}
          />
        </div>
      </FieldSet>
      {isGenderRequired ? (
        <FormField
          control={control}
          name="gender"
          render={({ field, fieldState }) => (
            <GenderField
              id="registration-gender"
              isRequired
              error={fieldState.error?.message}
              value={{ gender: field.value, genderOther: genderOther ?? null }}
              onChange={(answer) => {
                field.onChange(answer.gender)
                setValue("genderOther", answer.genderOther)
              }}
            />
          )}
        />
      ) : null}
    </>
  )
}
