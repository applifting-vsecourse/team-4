import { Controller, type UseFormReturn } from "react-hook-form"

import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

import { type RoomFormValues } from "@/features/rooms/lib/roomSettings"

// Switching a term off disables its bed fields; the entered values stay.
export function TermSettingFields({
  form,
  index,
  term,
}: {
  form: UseFormReturn<RoomFormValues>
  index: number
  term: RoomFormValues["terms"][number]
}) {
  const isOff = !term.isAvailable
  return (
    <FieldSet>
      <FieldLegend variant="label">
        {term.termLabel}
        <span className="ml-2 font-normal text-muted-foreground">{term.dates}</span>
      </FieldLegend>
      <FieldGroup>
        <Controller
          control={form.control}
          name={`terms.${index}.isAvailable`}
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch
                id={`${term.termId}-available`}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
              <FieldLabel htmlFor={`${term.termId}-available`}>Dostupný v termínu</FieldLabel>
            </Field>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name={`terms.${index}.beds`}
            render={({ field, fieldState }) => (
              <FormItem data-disabled={isOff ? true : undefined}>
                <FormLabel>Základní lůžka</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    placeholder="0"
                    disabled={isOff}
                    onFocus={(event) => event.target.select()}
                    {...field}
                    onChange={(event) => {
                      field.onChange(event)
                      form.setValue(`terms.${index}.isBedsCustom`, event.target.value.trim() !== "")
                    }}
                  />
                </FormControl>
                {fieldState.error ? <FormMessage /> : null}
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`terms.${index}.extraBeds`}
            render={({ field, fieldState }) => (
              <FormItem data-disabled={isOff ? true : undefined}>
                <FormLabel>Přistýlky</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    placeholder="0"
                    disabled={isOff}
                    onFocus={(event) => event.target.select()}
                    {...field}
                  />
                </FormControl>
                {fieldState.error ? <FormMessage /> : null}
              </FormItem>
            )}
          />
        </div>
      </FieldGroup>
    </FieldSet>
  )
}
