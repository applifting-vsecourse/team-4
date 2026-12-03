import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
  type UseFormReturn,
} from "react-hook-form"

import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

import { type RoomInput } from "@/features/rooms/api/roomSchemas"
import {
  CapacityConflictAlert,
  type CapacityConflict,
} from "@/features/rooms/components/CapacityConflictAlert"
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

type RoomCapacityDialogProps = {
  isOpen: boolean
  /** Without it the dialog adds a new room. */
  isEdit?: boolean
  label: string
  terms: RoomTermSetting[]
  /** Terms the change would drop below their confirmed participants. */
  conflicts?: CapacityConflict[]
  errorMessage?: string
  /** Refused by the server, e.g. a label already used in the event. */
  labelError?: string
  isSaving?: boolean
  onOpenChange?: (isOpen: boolean) => void
  /** Called with valid values only. */
  onSubmit?: (input: RoomInput) => void
}

// Adding and editing a room (F11-1): availability, base beds and extra beds
// set separately for each term. The form is mounted only while the dialog is
// open, so closing discards the changes; after a refused save the entered
// values stay for a correction or retry.
export function RoomCapacityDialog({
  isOpen,
  isEdit = false,
  label,
  terms,
  conflicts,
  errorMessage,
  labelError,
  isSaving = false,
  onOpenChange,
  onSubmit,
}: RoomCapacityDialogProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-11/12 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Upravit pokoj ${label}` : "Nový pokoj"}</DialogTitle>
          <DialogDescription className="sr-only">
            Označení pokoje a jeho dostupnost, základní lůžka a přistýlky v jednotlivých termínech.
          </DialogDescription>
        </DialogHeader>
        <RoomCapacityForm
          isEdit={isEdit}
          initialLabel={label}
          initialTerms={terms}
          conflicts={conflicts}
          errorMessage={errorMessage}
          serverLabelError={labelError}
          isSaving={isSaving}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  )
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

function RoomCapacityForm({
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

// Switching a term off disables its bed fields; the entered values stay.
function TermSettingFields({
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
