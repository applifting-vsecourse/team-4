import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"

import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import { FieldDescription } from "@/components/ui/field"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { type RoomInput } from "@/features/rooms/api/roomSchemas"
import {
  CapacityConflictAlert,
  type CapacityConflict,
} from "@/features/rooms/components/CapacityConflictAlert"
import { TermSettingFields } from "@/features/rooms/components/TermSettingFields"
import {
  readRoomForm,
  roomFormSchema,
  type RoomFormValues,
} from "@/features/rooms/lib/roomSettings"

/** The settings of a room in one term, as entered. */
export type RoomTermSetting = {
  termId: string
  termLabel: string
  /** Already formatted, e.g. "4.–17. 7. 2027". */
  dates: string
  isAvailable: boolean
  beds: string
  extraBeds: string
  bedsError?: string
  extraBedsError?: string
  /** Base beds were typed for this term itself, so the default no longer fills them. */
  isBedsCustom?: boolean
}

type RoomCapacityFormProps = {
  isEdit: boolean
  initialLabel: string
  initialTerms: RoomTermSetting[]
  conflicts?: CapacityConflict[]
  errorMessage?: string
  serverLabelError?: string
  isSaving: boolean
  onSubmit?: (input: RoomInput) => void
}

export function RoomCapacityForm({
  isEdit,
  initialLabel,
  initialTerms,
  conflicts,
  errorMessage,
  serverLabelError,
  isSaving,
  onSubmit,
}: RoomCapacityFormProps) {
  // The default is offered when adding a room to more than one term.
  const hasDefault = !isEdit && initialTerms.length > 1
  // Refused by the server; it is cleared by correcting the label or by the next attempt.
  const refused = useMemo<FieldErrors<RoomFormValues> | undefined>(
    () => (serverLabelError ? { label: { type: "server", message: serverLabelError } } : undefined),
    [serverLabelError],
  )
  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: { label: initialLabel, defaultBeds: "", terms: initialTerms },
    errors: refused,
  })
  const { setValue, clearErrors } = form
  const terms = useWatch({ control: form.control, name: "terms" })

  // The default fills every term whose base beds were not typed separately.
  const changeDefault = (value: string) => {
    terms.forEach((term, index) => {
      if (term.isBedsCustom) return
      setValue(`terms.${index}.beds`, value)
      clearErrors(`terms.${index}.beds`)
    })
  }

  const submit = (values: RoomFormValues) => {
    const result = readRoomForm(values.label, values.terms)
    if ("input" in result) onSubmit?.(result.input)
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(submit)}
      >
        {conflicts?.length ? <CapacityConflictAlert conflicts={conflicts} /> : null}
        {errorMessage ? <FormError message={errorMessage} /> : null}

        <FormField
          control={form.control}
          name="label"
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Označení</FormLabel>
              <FormControl>
                <Input
                  placeholder="např. Chatka 1"
                  {...field}
                  onChange={(event) => {
                    field.onChange(event)
                    // A server refusal belongs to the label it was given for, also before a resend.
                    clearErrors("label")
                  }}
                />
              </FormControl>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />

        {hasDefault ? (
          <FormField
            control={form.control}
            name="defaultBeds"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Výchozí základní lůžka</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    placeholder="0"
                    onFocus={(event) => event.target.select()}
                    {...field}
                    onChange={(event) => {
                      field.onChange(event)
                      changeDefault(event.target.value)
                    }}
                  />
                </FormControl>
                <FieldDescription>
                  Předvyplní se ve všech termínech, upravit ji můžete jen u termínu, který se liší.
                </FieldDescription>
              </FormItem>
            )}
          />
        ) : null}

        {terms.map((term, index) => (
          <TermSettingFields
            key={term.termId}
            form={form}
            index={index}
            term={term}
          />
        ))}

        <DialogActions
          submitLabel="Uložit"
          isPending={isSaving}
        />
      </form>
    </Form>
  )
}
