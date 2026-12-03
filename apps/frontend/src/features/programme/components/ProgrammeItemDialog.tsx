import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type FieldErrors } from "react-hook-form"

import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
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

import { type ProgrammeItemInput } from "@/features/programme/api/programmeSchemas"
import {
  programmeItemSchema,
  readProgrammeForm,
  type ProgrammeItemErrors,
  type ProgrammeItemValues,
} from "@/features/programme/lib/programmeInput"

export type ProgrammeItemDialogProps = {
  isOpen: boolean
  /** The item being edited; a new item otherwise. */
  isEdit?: boolean
  /** Term the item belongs to, e.g. "Turnus 2 (20. 11. – 22. 11. 2026)". */
  termLabel: string
  /** Dates of the term; the item's day must lie within them. */
  termRange?: { startDate: string; endDate: string }
  values: ProgrammeItemValues
  /** Refused by the server, shown at the field next to the entered values. */
  errors?: ProgrammeItemErrors
  /** The save failed; the entered values stay in the form. */
  errorMessage?: string
  isSubmitting?: boolean
  onOpenChange?: (isOpen: boolean) => void
  /** Called with valid values only. */
  onSubmit?: (input: ProgrammeItemInput) => void
  /** Only for an existing item; opens the confirmation of its deletion. */
  onDelete?: () => void
}

// Add or edit one programme item of a term (F65), organizer. The form is
// mounted only while the dialog is open, so closing discards the changes;
// after a refused save the entered values stay for a correction or retry.
export function ProgrammeItemDialog({
  isOpen,
  isEdit = false,
  termLabel,
  termRange,
  values,
  errors,
  errorMessage,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
  onDelete,
}: ProgrammeItemDialogProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-11/12 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Upravit položku programu" : "Nová položka programu"}</DialogTitle>
          <DialogDescription>{termLabel}</DialogDescription>
        </DialogHeader>
        <ProgrammeItemForm
          initialValues={values}
          termRange={termRange}
          serverErrors={errors}
          errorMessage={errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={onSubmit}
          onDelete={isEdit ? onDelete : undefined}
        />
      </DialogContent>
    </Dialog>
  )
}

type ProgrammeItemFormProps = {
  initialValues: ProgrammeItemValues
  termRange?: { startDate: string; endDate: string }
  serverErrors?: ProgrammeItemErrors
  errorMessage?: string
  isSubmitting: boolean
  onSubmit?: (input: ProgrammeItemInput) => void
  onDelete?: () => void
}

function ProgrammeItemForm({
  initialValues,
  termRange,
  serverErrors,
  errorMessage,
  isSubmitting,
  onSubmit,
  onDelete,
}: ProgrammeItemFormProps) {
  const range = termRange ?? WHOLE_CALENDAR
  const schema = useMemo(
    () => programmeItemSchema({ startDate: range.startDate, endDate: range.endDate }),
    [range.startDate, range.endDate],
  )
  // The parent keeps the refusal in state, so the object only changes with a new refusal.
  const refused = useMemo<FieldErrors<ProgrammeItemValues> | undefined>(
    () =>
      serverErrors
        ? Object.fromEntries(
            Object.entries(serverErrors).map(([field, message]) => [
              field,
              { type: "server", message },
            ]),
          )
        : undefined,
    [serverErrors],
  )
  const form = useForm<ProgrammeItemValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
    errors: refused,
  })

  const submit = (values: ProgrammeItemValues) => {
    const result = readProgrammeForm(values, range)
    if ("input" in result) onSubmit?.(result.input)
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(submit)}
      >
        {errorMessage ? <FormError message={errorMessage} /> : null}
        <FieldGroup>
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Název</FormLabel>
                <FormControl>
                  <Input
                    placeholder="např. Ranní nástup"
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
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Datum</FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value}
                      onChange={(date) => {
                        field.onChange(date)
                        form.clearErrors(["date", "endTime"])
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      disabledBefore={termRange?.startDate}
                      disabledAfter={termRange?.endDate}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Začátek</FormLabel>
                    <FormControl>
                      <Input
                        type="time"
                        {...field}
                        onChange={(event) => {
                          field.onChange(event)
                          form.clearErrors("endTime")
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Konec</FormLabel>
                    <FormControl>
                      <Input
                        type="time"
                        {...field}
                        onChange={(event) => {
                          field.onChange(event)
                          form.clearErrors("endTime")
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
          <FormField
            control={form.control}
            name="place"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Místo (nepovinné)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="např. Hlavní louka"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Krátký popis (nepovinné)</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Co účastníky čeká?"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FieldGroup>
        <DialogActions
          submitLabel="Uložit položku"
          isPending={isSubmitting}
          leading={
            onDelete ? (
              <Button
                type="button"
                variant="destructive"
                onClick={onDelete}
              >
                Odstranit
              </Button>
            ) : undefined
          }
        />
      </form>
    </Form>
  )
}

// Without a term range (a preview) any real date passes the client check.
const WHOLE_CALENDAR = { startDate: "0000-01-01", endDate: "9999-12-31" }
