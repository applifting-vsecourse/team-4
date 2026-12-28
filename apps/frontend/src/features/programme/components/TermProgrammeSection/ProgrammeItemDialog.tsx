import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { type ProgrammeItemInput } from "@/features/programme/api/programmeSchemas"
import { ProgrammeItemForm } from "@/features/programme/components/TermProgrammeSection/ProgrammeItemForm"
import {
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

// Add or edit one programme item of a term, organizer. The form is mounted only
// while the dialog is open, so closing discards the changes; after a refused
// save the entered values stay for a correction or retry.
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
